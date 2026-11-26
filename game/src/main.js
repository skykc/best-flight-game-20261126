// MERIDIAN SKIES — main.js
// Game loop + state machine: title → flying → complete / crash /
// game over → restart. Kamera chase (halus, tidak pernah melawan
// pilot) + kokpit (tombol C). Ring misi, fuel ring, partikel ledakan,
// arah panah ke target, dan jembatan ke shots.js (?shot=).

import { WORLD, PLANE, heightAt, clamp } from './config.js';
import { createInput } from './input.js';
import { createWorld } from './world.js';
import { createAircraft } from './aircraft.js';
import { createFlightState, stepFlight, knots, feet } from './physics.js';
import { createMissionManager } from './missions.js';
import { createHud } from './hud.js';
import { createAudio } from './audio.js';
import { applyShot } from './shots.js';

const params = new URLSearchParams(location.search);
const shotName = params.get('shot');

// ---------- Renderer / scene ----------
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
document.getElementById('app').appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(68, innerWidth / innerHeight, 0.1, 6000);
camera.position.set(0, 40, 560);

const world = createWorld(scene);
const plane = createAircraft();
scene.add(plane.group);

// Lampu sorot kecil mengikuti pesawat (kokpit & senja).
const planeLight = new THREE.PointLight(0xffd27a, 0.9, 60);
scene.add(planeLight);

// ---------- State ----------
const flight = createFlightState();
const mission = createMissionManager();
const input = createInput();
const hud = createHud();
const audio = createAudio();
let state = 'title';           // title | flying | complete | crashed | gameover
let cameraMode = 'chase';      // chase | cockpit
let crashTime = 0;
let stallAlarmAt = 0;

// ---------- Ring misi & fuel ring (mesh dunia) ----------
const ringGroup = new THREE.Group();
scene.add(ringGroup);
const ringMeshes = [];
const fuelMeshes = [];
const RING_GEO = new THREE.TorusGeometry(20, 2.2, 10, 28);
const RING_MAT = new THREE.MeshBasicMaterial({ color: 0xffc93c });
const RING_DIM = new THREE.MeshBasicMaterial({ color: 0x8a6a2a, transparent: true, opacity: 0.55 });
const FUEL_GEO = new THREE.TorusGeometry(16, 1.8, 10, 28);
const FUEL_MAT = new THREE.MeshBasicMaterial({ color: 0x39d353 });

function buildMissionMeshes() {
  while (ringGroup.children.length) {
    const c = ringGroup.children.pop();
    c.geometry?.dispose?.();
  }
  ringMeshes.length = 0; fuelMeshes.length = 0;
  for (const t of mission.targets()) {
    const m = new THREE.Mesh(RING_GEO, RING_MAT.clone());
    m.position.set(t.x, t.y, t.z);
    m.rotation.y = Math.PI / 2;
    ringGroup.add(m); ringMeshes.push(m);
  }
  for (const f of mission.fuelRingSpots) {
    const m = new THREE.Mesh(FUEL_GEO, FUEL_MAT.clone());
    m.position.set(f.x, f.y, f.z);
    m.rotation.y = Math.PI / 2;
    ringGroup.add(m); fuelMeshes.push(m);
  }
}
buildMissionMeshes();

// Panah penunjuk target di atas pesawat (selalu terlihat).
const arrow = new THREE.Mesh(
  new THREE.ConeGeometry(2.2, 7, 6),
  new THREE.MeshBasicMaterial({ color: 0xffc93c }),
);
scene.add(arrow);

// Partikel ledakan.
const PARTICLES = 220;
const pGeo = new THREE.BufferGeometry();
const pPos = new Float32Array(PARTICLES * 3);
const pVel = [];
pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
const pMat = new THREE.PointsMaterial({ color: 0xff7a1a, size: 4, transparent: true, opacity: 0 });
const particles = new THREE.Points(pGeo, pMat);
scene.add(particles);
let particleLife = 0;
let shake = 0; // guncangan kamera saat crash / hard landing

// Jejak asap tipis di ujung sayap saat kecepatan tinggi (contrail).
const TRAIL_N = 90;
const trailGeo = new THREE.BufferGeometry();
const trailPos = new Float32Array(TRAIL_N * 3);
trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPos, 3));
const trail = new THREE.Line(trailGeo,
  new THREE.LineBasicMaterial({ color: 0xffe9c9, transparent: true, opacity: 0.55 }));
trail.frustumCulled = false;
scene.add(trail);
let trailHead = 0, trailTick = 0;

function pushTrailPoint() {
  trailTick++;
  if (trailTick % 2 !== 0) return; // separuh laju — jejak lebih panjang
  const i = trailHead % TRAIL_N;
  trailPos[i * 3] = flight.pos.x; trailPos[i * 3 + 1] = flight.pos.y; trailPos[i * 3 + 2] = flight.pos.z;
  trailHead++;
  trailGeo.setDrawRange(0, Math.min(trailHead, TRAIL_N));
  trailGeo.attributes.position.needsUpdate = true;
}

function explode() {
  for (let i = 0; i < PARTICLES; i++) {
    pPos[i * 3] = flight.pos.x; pPos[i * 3 + 1] = flight.pos.y; pPos[i * 3 + 2] = flight.pos.z;
    const a = Math.random() * Math.PI * 2, b = Math.random() * Math.PI - Math.PI / 2;
    const sp = 12 + Math.random() * 42;
    pVel[i] = [Math.cos(a) * Math.cos(b) * sp, Math.sin(b) * sp + 14, Math.sin(a) * Math.cos(b) * sp];
  }
  pGeo.attributes.position.needsUpdate = true;
  pMat.opacity = 1;
  particleLife = 1.6;
  plane.group.visible = false;
}

// ---------- API untuk shots.js ----------
const game = {
  flight, mission, camera,
  setState(s) { state = s; document.getElementById('title').classList.toggle('hidden', s !== 'title'); hud.setTitleMode(s === 'title'); },
  setCameraMode(m) { cameraMode = m; },
  setFlight(x, y, z) { flight.pos.set(x, y, z); flight.onGround = false; flight.crashed = false; },
  refreshMissionMeshes() { buildMissionMeshes(); syncRingVisibility(); },
  showBanner(t, s, sec) { hud.showBanner(t, s, sec); },
};

// ---------- Sinkronisasi visual misi ----------
function syncRingVisibility() {
  const targets = mission.targets();
  ringMeshes.forEach((m, i) => {
    const passed = mission.current !== 2 && i < mission.stage;
    m.visible = !passed && !mission.done;
    const isNext = i === mission.stage && mission.current !== 2;
    m.material.color.setHex(isNext ? 0xffc93c : 0x8a6a2a);
    m.material.opacity = isNext ? 1 : 0.55;
    m.scale.setScalar(isNext ? 1 + Math.sin(performance.now() / 300) * 0.06 : 1);
  });
  fuelMeshes.forEach((m, i) => { m.visible = true; m.rotation.z += 0.005; });
  // Panah target — disembunyikan di kokpit (ia tepat di depan kamera
  // dan menutupi pandangan), terlihat di chase view.
  const t = mission.nextTarget();
  if (t && !mission.done && state === 'flying' && cameraMode !== 'cockpit') {
    arrow.visible = true;
    const dx = t.x - flight.pos.x, dy = t.y - flight.pos.y, dz = t.z - flight.pos.z;
    const d = Math.hypot(dx, dy, dz) || 1;
    arrow.position.copy(flight.pos).add(new THREE.Vector3(dx / d * 30, dy / d * 30 + 4, dz / d * 30));
    arrow.lookAt(t.x, t.y, t.z);
    arrow.rotateX(Math.PI / 2);
  } else arrow.visible = false;
}

// ---------- Restart / ganti misi ----------
function restart() {
  const keep = mission.current;
  Object.assign(flight, createFlightState());
  flight.pos.set(0, WORLD.runwayY + 1.5, 500);
  mission.select(keep);
  plane.group.visible = true;
  pMat.opacity = 0; particleLife = 0;
  state = 'flying';
  document.getElementById('title').classList.add('hidden');
  document.getElementById('end').classList.add('hidden');
  buildMissionMeshes();
  hud.showBanner(mission.def().name, 'TEKAN 1/2/3 UNTUK GANTI MISI  •  C = KAMERA', 3);
}

input.on('restart', () => { if (state !== 'title') restart(); });
input.on('camera', () => { cameraMode = cameraMode === 'chase' ? 'cockpit' : 'chase'; });
input.on('mission', () => { mission.select((mission.current + 1) % 3); buildMissionMeshes(); });
input.on('selectMission', (i) => {
  mission.select(i); buildMissionMeshes();
  if (state === 'title') startGame();
  else hud.showBanner(mission.def().name, mission.def().desc, 3);
});
input.on('confirm', () => { if (state === 'title') startGame(); });

function startGame() {
  state = 'flying';
  document.getElementById('title').classList.add('hidden');
  hud.showBanner(mission.def().name, mission.def().desc, 3.2);
  audio.resume();
}

// ---------- End screen ----------
function showEnd(title, lines) {
  document.getElementById('end-title').textContent = title;
  document.getElementById('end-lines').innerHTML = lines.map((l) => '<div>' + l + '</div>').join('');
  document.getElementById('end').classList.remove('hidden');
}

// ---------- Loop ----------
const clock = new THREE.Clock();
let elapsed = 0;
let shotReadySent = false;

function animate() {
  requestAnimationFrame(animate);
  // Fixed-timestep substeps: di headless (SwiftShader ~2 fps) satu frame
  // bisa 0,5 detik — tanpa substep, waktu game hanya berjalan 1/10
  // kecepatan nyata dan pesawat nyaris tidak bergerak. Dengan substep
  // 1/60 (maks 30/frame), waktu game mengikuti waktu nyata di fps berapa
  // pun; di 60 fps nyata perilakunya identik (1 substep/frame).
  const rawDt = Math.min(clock.getDelta(), 0.6);
  const dt = Math.min(rawDt, 0.1); // dt visual (kamera/HUD/dunia)
  elapsed += rawDt;
  world.update(dt, elapsed);

  if (state === 'flying' && !shotName) {
    // Mode ?shot= membekukan simulasi: adegan screenshot harus
    // deterministik — tanpanya pesawat melaju ~100 m sebelum
    // __shotReady dan cover kehilangan momen ring-nya.
    const steps = Math.min(30, Math.max(1, Math.round(rawDt / (1 / 60))));
    let ev = null;
    for (let k = 0; k < steps && !flight.crashed && !mission.done; k++) {
      stepFlight(flight, input.state, 1 / 60);
      const e = mission.update(flight.pos, flight);
      if (e && !ev) ev = e;
    }
    if (ev) {
      if (ev.type === 'ring') { audio.ring(); hud.showBanner('RING ' + ev.stage + ' ✓', '+' + 250 + ' PTS', 1.4); }
      if (ev.type === 'checkpoint') { audio.checkpoint(); hud.showBanner('CHECKPOINT ✓', '+' + 400 + ' PTS', 1.4); }
      if (ev.type === 'fuel') { audio.checkpoint(); hud.showBanner('+25 FUEL', 'FUEL RING HIJAU!', 1.4); }
      if (ev.type === 'complete') { audio.landing(); }
      if (ev.type === 'landed') { audio.landing(); }
    }
    if (flight.stalled && elapsed - stallAlarmAt > 1.2) { audio.alarm(); stallAlarmAt = elapsed; }
    audio.update(flight.throttle, flight.speed, flight.stalled);
    if (flight.crashed) {
      state = 'crashed'; crashTime = elapsed; shake = 1;
      explode(); audio.crash();
      showEnd('💥 CRASHED', ['Damage 100% — pesawat hancur di ' + (flight.pos.y <= 2 ? 'laut' : 'terrain') + '.', 'Skor: ' + mission.score + ' pts  •  Waktu: ' + hud.fmtTime(mission.time), 'Tekan R untuk terbang lagi.']);
    } else if (mission.done) {
      state = 'complete';
      const r = mission.result;
      showEnd('★ MISSION COMPLETE ★', ['Peringkat: ' + r.rank + '  •  Skor: ' + r.total + ' pts', 'Waktu: ' + hud.fmtTime(mission.time) + '  •  Bonus waktu: +' + r.timeBonus, 'Tekan R untuk misi berikutnya, M untuk ganti misi.']);
      hud.showBanner('★ MISSION COMPLETE ★', 'RANK ' + r.rank + '  •  ' + r.total + ' PTS', 4);
    }
    if (flight.fuel <= 0 && state === 'flying' && flight.onGround && flight.speed < 2) {
      state = 'gameover';
      showEnd('⛽ OUT OF FUEL', ['Bahan bakar habis di darat.', 'Skor: ' + mission.score + ' pts', 'Tekan R untuk isi ulang & terbang lagi.']);
    }
  }

  // Partikel ledakan.
  if (particleLife > 0) {
    particleLife -= dt;
    for (let i = 0; i < PARTICLES; i++) {
      pPos[i * 3] += pVel[i][0] * dt; pPos[i * 3 + 1] += pVel[i][1] * dt; pPos[i * 3 + 2] += pVel[i][2] * dt;
      pVel[i][1] -= 22 * dt;
    }
    pGeo.attributes.position.needsUpdate = true;
    pMat.opacity = Math.max(0, particleLife / 1.6);
  }

  // ---------- Pesawat ----------
  plane.group.position.copy(flight.pos);
  plane.group.rotation.set(0, 0, 0);
  plane.group.rotateY(flight.heading);
  plane.group.rotateX(-flight.pitch);
  plane.group.rotateZ(flight.roll);
  plane.prop.rotation.z += (2 + flight.throttle * 40) * dt;
  planeLight.position.copy(flight.pos).add(new THREE.Vector3(0, 3, 0));
  // Lampu nav berkedip.
  const blink = Math.sin(elapsed * 6) > 0;
  plane.navL.visible = blink; plane.navR.visible = blink;

  // Jejak contrail hanya saat terbang cepat & tidak di darat.
  if (state === 'flying' && flight.speed > 70 && !flight.onGround) pushTrailPoint();
  else trailGeo.setDrawRange(0, 0);

  // ---------- Kamera: chase halus / kokpit ----------
  const fwd = new THREE.Vector3(-Math.sin(flight.heading), 0, -Math.cos(flight.heading));
  if (cameraMode === 'cockpit') {
    // Kamera tepat di depan baling-baling (di luar pesawat): pandangan
    // bersih ke depan seperti dari kaca kokpit — hidung & baling-baling
    // tidak lagi menutupi layar, runway & horizon leluasa.
    const head = new THREE.Vector3(
      -Math.sin(flight.heading) * Math.cos(flight.pitch),
      Math.sin(flight.pitch),
      -Math.cos(flight.heading) * Math.cos(flight.pitch),
    );
    const target = flight.pos.clone().add(head.clone().multiplyScalar(10.5)).add(new THREE.Vector3(0, 3.0, 0));
    // Kokpit menempel di pesawat (tanpa lag): lerp akan membuat kamera
    // tertinggal di dalam baling-baling saat pesawat melaju.
    camera.position.copy(target);
    const look = flight.pos.clone().add(head.clone().multiplyScalar(60)).add(new THREE.Vector3(0, 1.5, 0));
    camera.lookAt(look);
    camera.up.set(0, 1, 0);
  } else {
    const ideal = flight.pos.clone()
      .add(fwd.clone().multiplyScalar(-16))
      .add(new THREE.Vector3(0, 6.5, 0));
    // Kamera tidak pernah melawan pilot: lerp halus, tanpa snap.
    camera.position.lerp(ideal, 1 - Math.pow(0.001, dt));
    const look = flight.pos.clone().add(fwd.clone().multiplyScalar(30)).add(new THREE.Vector3(0, 1, 0));
    camera.lookAt(look);
  }

  syncRingVisibility();
  hud.update(flight, mission, dt);
  // Guncangan kamera mereda setelah crash.
  if (shake > 0) {
    shake = Math.max(0, shake - dt * 0.8);
    camera.position.x += (Math.random() - 0.5) * shake * 2.4;
    camera.position.y += (Math.random() - 0.5) * shake * 2.4;
  }
  renderer.render(scene, camera);

  // Screenshot siap setelah beberapa frame stabil.
  if (shotName && !shotReadySent && elapsed > 0.6) {
    window.__shotReady = true;
    shotReadySent = true;
  }
}

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

// Debug/otomasi: state pesawat & status game bisa dibaca dari konsol
// (dipakai playtest headless; tidak memengaruhi gameplay).
window.__flight = flight;
window.__gameState = () => state;
window.__mission = mission;
if (shotName) {
  applyShot(game, shotName);
  hud.setTitleMode(false);
  document.getElementById('title').classList.add('hidden');
} else {
  hud.setTitleMode(true);
}
animate();
