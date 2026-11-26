// MERIDIAN SKIES — entrypoint: renderer, cameras, input, game states and
// the deterministic screenshot setups (?shot=cover|cockpit|play|end&seed=1).
// The plane is flown from the chase camera or the cockpit camera; the menu
// shows the plane circling the lagoon on autopilot behind it.

import { CONFIG, RINGS, RUNWAY, START } from './config.js';
import { createWorld } from './world.js';
import { createAircraft, createGuideRibbon } from './aircraft.js';
import { createFlight } from './physics.js';
import { MISSION_DEFS, createMission, defOf } from './missions.js';
import { createHud } from './hud.js';
import { createAudio } from './audio.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') || 1) || 1;

// ---------- Renderer / scene ----------
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
if ('outputColorSpace' in renderer && THREE.SRGBColorSpace) {
  renderer.outputColorSpace = THREE.SRGBColorSpace;
} else if ('outputEncoding' in renderer && THREE.sRGBEncoding) {
  renderer.outputEncoding = THREE.sRGBEncoding;
}
document.getElementById('app').appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.5, 9000);

const world = createWorld(scene, seed);
const aircraft = createAircraft();
aircraft.group.rotation.order = 'YXZ';
scene.add(aircraft.group);
const ribbon = createGuideRibbon(scene);
const flight = createFlight();
const audio = createAudio();

let mission = null;
let selectedMission = 'ring';
let state = 'menu'; // menu | playing | paused | complete | failed
let cameraMode = 'chase'; // chase | cockpit
let frozen = false; // shot mode: the plane holds still for the photo
let shotLookAt = null;
let shotCamSide = 0;
let shotCamDist = 24; // chase distance; the cover shot pulls in closer so the plane reads big
let frameCount = 0;
let menuAngle = 0;

const input = { roll: 0, pitch: 0, throttleUp: false, throttleDown: false };
const keys = new Set();

// ---------- HUD ----------
const hud = createHud({
  onSelectMission(id) {
    selectedMission = id;
    audio.unlock();
    audio.click();
  },
  onStart() {
    audio.unlock();
    audio.click();
    startMission(selectedMission);
  },
  onAgain() {
    audio.click();
    startMission(mission ? mission.id : selectedMission);
  },
  onMenu() {
    audio.click();
    toMenu();
  },
  onRetry() {
    audio.click();
    startMission(mission ? mission.id : selectedMission);
  },
  onCamera() {
    toggleCamera();
  },
  onMute() {
    audio.setMuted(!audio.isMuted());
    hud.setMute(audio.isMuted());
  },
  onPause() {
    togglePause();
  },
});
hud.selectMission('ring');

// ---------- State changes ----------
function startMission(id) {
  if (mission) mission.dispose();
  mission = createMission(id, scene);
  flight.reset();
  ribbon.hide();
  cameraMode = 'chase';
  hud.setCameraLabel('COCKPIT CAM');
  hud.hideOverlays();
  hud.hideMenu();
  hud.setCockpit(false);
  state = 'playing';
  audio.unlock();
}

function toMenu() {
  if (mission) {
    mission.dispose();
    mission = null;
  }
  flight.reset();
  ribbon.hide();
  hud.showMenu();
  hud.setCockpit(false);
  state = 'menu';
}

function toggleCamera() {
  if (state !== 'playing') return;
  cameraMode = cameraMode === 'chase' ? 'cockpit' : 'chase';
  hud.setCameraLabel(cameraMode === 'chase' ? 'COCKPIT CAM' : 'CHASE CAM');
  hud.setCockpit(cameraMode === 'cockpit');
  audio.click();
}

function togglePause() {
  if (state === 'playing') {
    state = 'paused';
    hud.showPaused(true);
  } else if (state === 'paused') {
    state = 'playing';
    hud.showPaused(false);
  }
}

function crash(reason) {
  state = 'failed';
  audio.crash();
  audio.updateEngine(0, 0);
  hud.showFailed(reason);
}

// ---------- Input ----------
const KEYMAP = {
  ArrowUp: 'pitchUp', KeyW: 'pitchUp',
  ArrowDown: 'pitchDown', KeyS: 'pitchDown',
  ArrowLeft: 'rollLeft', KeyA: 'rollLeft',
  ArrowRight: 'rollRight', KeyD: 'rollRight',
  ShiftLeft: 'thrUp', ShiftRight: 'thrUp', Equal: 'thrUp',
  ControlLeft: 'thrDown', ControlRight: 'thrDown', Minus: 'thrDown',
};

window.addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  keys.add(e.code);
  if (e.code === 'KeyC') toggleCamera();
  if (e.code === 'KeyP' || e.code === 'Escape') togglePause();
  if (e.code === 'KeyM') {
    audio.setMuted(!audio.isMuted());
    hud.setMute(audio.isMuted());
  }
  if (e.code === 'KeyR' && (state === 'playing' || state === 'failed' || state === 'complete')) {
    startMission(mission ? mission.id : selectedMission);
  }
  if (state === 'menu') {
    if (e.code === 'Digit1') { selectedMission = 'ring'; hud.selectMission('ring'); }
    if (e.code === 'Digit2') { selectedMission = 'tour'; hud.selectMission('tour'); }
    if (e.code === 'Digit3') { selectedMission = 'land'; hud.selectMission('land'); }
    if (e.code === 'Enter') startMission(selectedMission);
  }
  if (state === 'complete' || state === 'failed') {
    if (e.code === 'Enter') startMission(mission ? mission.id : selectedMission);
  }
  audio.unlock();
});
window.addEventListener('keyup', (e) => keys.delete(e.code));
window.addEventListener('pointerdown', () => audio.unlock(), { once: false });

function readInput() {
  const has = (...codes) => codes.some((c) => keys.has(c));
  input.roll = (has('ArrowRight', 'KeyD') ? 1 : 0) - (has('ArrowLeft', 'KeyA') ? 1 : 0);
  input.pitch = (has('ArrowUp', 'KeyW') ? 1 : 0) - (has('ArrowDown', 'KeyS') ? 1 : 0);
  input.throttleUp = has('ShiftLeft', 'ShiftRight', 'Equal');
  input.throttleDown = has('ControlLeft', 'ControlRight', 'Minus');
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ---------- Camera ----------
function updateCamera(dt) {
  const fwd = flight.forward();
  const right = flight.right();
  if (cameraMode === 'cockpit') {
    aircraft.group.visible = false;
    ribbon.hide(); // the guide ribbon would fill the windshield from inside
    const pos = flight.pos.clone().addScaledVector(fwd, 2.4);
    pos.y += 1.35;
    camera.position.copy(pos);
    const look = flight.pos.clone().addScaledVector(fwd, 60);
    look.y -= 1.0;
    camera.lookAt(look);
    return;
  }
  aircraft.group.visible = true;
  const pos = flight.pos.clone().addScaledVector(fwd, -shotCamDist).addScaledVector(right, shotCamSide);
  pos.y += 7;
  if (frozen) {
    camera.position.copy(pos);
  } else {
    camera.position.lerp(pos, 1 - Math.pow(0.002, dt));
  }
  const look = shotLookAt
    ? shotLookAt.clone()
    : flight.pos.clone().addScaledVector(fwd, 26).add(new THREE.Vector3(0, 1, 0));
  camera.lookAt(look);
}

// ---------- Deterministic screenshot setups ----------
function placeFlight(pos, heading, pitch, bank, speed, throttle) {
  flight.pos.set(pos.x, pos.y, pos.z);
  flight.heading = heading;
  flight.pitch = pitch;
  flight.bank = bank;
  flight.speed = speed;
  flight.throttle = throttle;
  flight.fuel = 100;
  flight.damage = 0;
  flight.stalled = false;
  flight.status = 'ok';
}

function setupShot(kind) {
  frozen = true;
  hud.hideMenu();
  hud.hideOverlays();
  state = 'playing';
  const def = defOf('ring');

  if (kind === 'cover') {
    // Banking ~30 deg toward the big gold ring 4, guide ribbon glowing,
    // banner reading RING 4 OF 8, timer 01:08.
    mission = createMission('ring', scene);
    mission.passed = 3;
    mission.score = 3000;
    const r3 = RINGS[2];
    const r4 = RINGS[3];
    const d = new THREE.Vector3(r4.x - r3.x, r4.y - r3.y, r4.z - r3.z).normalize();
    const pos = new THREE.Vector3(r4.x, r4.y, r4.z).addScaledVector(d, -95);
    placeFlight(pos, Math.atan2(d.x, d.z), Math.asin(d.y), 0.52, 72, 0.85);
    mission.update(flight, 0);
    mission.time = 68;
    mission.targetPos = new THREE.Vector3(r4.x, r4.y, r4.z);
    shotCamSide = 9;
    shotCamDist = 18; // pull the chase camera in: the plane must read at ~300 px wide, fully in frame
    shotLookAt = new THREE.Vector3(r4.x, r4.y + 2, r4.z);
    cameraMode = 'chase';
  } else if (kind === 'cockpit') {
    mission = createMission('ring', scene);
    // 80 m SOUTH of ring 1 (z -220 is south of ring 1 at z -300), nose on it.
    placeFlight(new THREE.Vector3(0, 135, -220), Math.PI, 0.02, 0, 65, 0.8);
    mission.update(flight, 0);
    mission.time = 32;
    cameraMode = 'cockpit';
    hud.setCockpit(true);
  } else if (kind === 'play') {
    // Mid-flight on the lagoon, 5 rings down, chasing ring 6.
    mission = createMission('ring', scene);
    mission.passed = 5;
    mission.score = 5000;
    const r5 = RINGS[4];
    const r6 = RINGS[5];
    const d = new THREE.Vector3(r6.x - r5.x, r6.y - r5.y, r6.z - r5.z).normalize();
    const pos = new THREE.Vector3(r6.x, r6.y, r6.z).addScaledVector(d, -110);
    placeFlight(pos, Math.atan2(d.x, d.z), Math.asin(d.y), 0.35, 68, 0.8);
    mission.update(flight, 0);
    mission.time = 107;
    mission.targetPos = new THREE.Vector3(r6.x, r6.y, r6.z);
    shotCamSide = 0;
    cameraMode = 'chase';
  } else if (kind === 'end') {
    // Mission complete: rank S, big score, plane flying on over the islands.
    mission = createMission('ring', scene);
    mission.passed = 8;
    mission.score = 10200;
    mission.time = 134;
    flight.fuel = 61;
    mission.update(flight, 0); // marks every ring done (green, no label)
    mission.finish(flight);
    placeFlight(new THREE.Vector3(0, 170, -1050), Math.PI, 0.03, 0.18, 60, 0.7);
    shotCamSide = 0;
    cameraMode = 'chase';
    hud.showComplete(mission);
    state = 'complete';
  }

  // Build the guide ribbon once for the frozen frame (not in cockpit view).
  if (mission && mission.targetPos && cameraMode !== 'cockpit') {
    const nose = flight.pos.clone().addScaledVector(flight.forward(), 12);
    ribbon.update(1, nose, mission.targetPos.clone());
  }
  // Sync the HUD immediately so the first frame is already correct.
  if (mission) hud.update(1, { mission, flight, camera: cameraMode });
}

// ---------- Main loop ----------
const clock = new THREE.Clock();
let elapsed = 0;

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  elapsed += dt;
  frameCount++;

  if (state === 'menu') {
    // Autopilot: gentle right bank, circling the lagoon for the menu backdrop.
    flight.update(dt, { roll: 0.55, pitch: 0, throttleUp: false, throttleDown: false }, {
      groundHeightAt: world.groundHeightAt,
      runway: null,
      landing: false,
    });
    flight.throttle = 0.55;
    menuAngle += dt;
  } else if (state === 'playing' && !frozen) {
    readInput();
    const status = flight.update(dt, input, {
      groundHeightAt: world.groundHeightAt,
      runway: RUNWAY,
      landing: mission && mission.id === 'land',
    });
    if (status === 'crashed-water') {
      crash('DITCHED IN THE SEA — WATCH YOUR ALTITUDE');
    } else if (status === 'crashed-terrain') {
      crash('CRASHED INTO TERRAIN — EASE OFF THE THROTTLE ON APPROACH');
    }
    if (mission && state === 'playing') {
      const events = mission.update(flight, dt);
      for (const ev of events) {
        hud.toast(ev.text);
        if (ev.kind === 'ring') audio.ring();
        else if (ev.kind === 'landmark') audio.landmark();
        else if (ev.kind === 'landed') audio.touchdown();
        else audio.click();
      }
      if (mission.done) {
        state = 'complete';
        audio.fanfare();
        audio.updateEngine(0, 0);
        hud.showComplete(mission);
      }
    }
    if (mission && mission.targetPos && state === 'playing') {
      const nose = flight.pos.clone().addScaledVector(flight.forward(), 12);
      ribbon.update(dt, nose, mission.targetPos.clone());
    }
    if (flight.stalled) audio.stall(dt);
    audio.updateEngine(flight.throttle, flight.speed / CONFIG.maxSpeed);
  }

  // Plane pose follows the flight state.
  aircraft.group.position.copy(flight.pos);
  aircraft.group.rotation.y = flight.heading;
  aircraft.group.rotation.x = -flight.pitch;
  aircraft.group.rotation.z = -flight.bank;
  aircraft.prop.rotation.z += dt * (4 + flight.throttle * 34);

  world.update(dt, elapsed);
  updateCamera(dt);
  if (mission && (state === 'playing' || state === 'complete')) {
    hud.update(dt, { mission, flight, camera: cameraMode });
  }
  renderer.render(scene, camera);

  if (shot && frameCount === 5) {
    window.__shotReady = true;
  }
}

// Debug handle for automated verification (scene graph + flight state).
window.__meridian = { scene, flight, camera, get mission() { return mission; } };

if (shot) {
  setupShot(shot);
} else {
  hud.showMenu();
}
animate();
