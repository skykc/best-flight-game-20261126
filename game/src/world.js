// MERIDIAN SKIES — the living world: bright golden-hour sky, turquoise sea,
// a glowing lagoon that guides the eye along the ring path, green islands
// with palms, drifting clouds, circling birds, boats with white wakes, far
// mountains, and the island runway. All geometry is built from code.

import { ISLANDS, RINGS, RUNWAY, SUN } from './config.js';
import { mulberry32, range } from './rng.js';

function gradientTexture(stops, w = 16, h = 256) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, h);
  for (const [at, color] of stops) grad.addColorStop(at, color);
  g.fillStyle = grad;
  g.fillRect(0, 0, w, h);
  const tex = new THREE.CanvasTexture(c);
  return tex;
}

function glowTexture(inner, outer) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 4, 64, 64, 64);
  grad.addColorStop(0, inner);
  grad.addColorStop(0.35, outer);
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

// A flat ribbon strip following a curve, for the lagoon guide.
function ribbonGeometry(points, width, y) {
  const positions = [];
  const indices = [];
  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    const q = points[Math.min(i + 1, points.length - 1)];
    const r = points[Math.max(i - 1, 0)];
    const dx = q.x - r.x;
    const dz = q.z - r.z;
    const len = Math.hypot(dx, dz) || 1;
    const nx = (-dz / len) * width;
    const nz = (dx / len) * width;
    positions.push(p.x - nx, y, p.z - nz, p.x + nx, y, p.z + nz);
    if (i > 0) {
      const a = (i - 1) * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function makePalm(rng) {
  const group = new THREE.Group();
  const trunkMat = new THREE.MeshLambertMaterial({ color: 0x8a5a33 });
  const leafMat = new THREE.MeshLambertMaterial({ color: 0x1f8f3a });
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.6, 7, 6), trunkMat);
  trunk.position.y = 3.5;
  trunk.rotation.z = range(rng, -0.12, 0.12);
  group.add(trunk);
  for (let i = 0; i < 6; i++) {
    const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.9, 4.5, 4), leafMat);
    const a = (i / 6) * Math.PI * 2;
    leaf.position.set(Math.cos(a) * 1.8, 7.2, Math.sin(a) * 1.8);
    leaf.rotation.set(Math.sin(a) * 1.1, 0, -Math.cos(a) * 1.1);
    leaf.scale.set(1, 1, 0.35);
    group.add(leaf);
  }
  const nut = new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 6), new THREE.MeshLambertMaterial({ color: 0x6b4423 }));
  nut.position.y = 6.9;
  group.add(nut);
  return group;
}

function makeIsland(def, rng) {
  const group = new THREE.Group();
  const sandMat = new THREE.MeshLambertMaterial({ color: 0xe2b45c });
  const greenMat = new THREE.MeshLambertMaterial({ color: 0x28a03e });
  const darkGreenMat = new THREE.MeshLambertMaterial({ color: 0x1e7d31 });
  const rockMat = new THREE.MeshLambertMaterial({ color: 0x9aa5a8 });

  // Sandy base disc rising out of the sea.
  const base = new THREE.Mesh(new THREE.CylinderGeometry(def.r * 0.92, def.r, def.h * 0.55, 24), sandMat);
  base.position.y = def.h * 0.22;
  group.add(base);
  // Green dome on top.
  const top = new THREE.Mesh(new THREE.SphereGeometry(def.r * 0.86, 20, 12), greenMat);
  top.scale.y = def.h / (def.r * 0.86) * 0.9;
  top.position.y = def.h * 0.42;
  group.add(top);
  // A darker green hill bump or two.
  for (let i = 0; i < 3; i++) {
    const bump = new THREE.Mesh(new THREE.SphereGeometry(range(rng, def.r * 0.18, def.r * 0.3), 10, 8), darkGreenMat);
    const a = rng() * Math.PI * 2;
    const d = rng() * def.r * 0.45;
    bump.position.set(Math.cos(a) * d, def.h * 0.72, Math.sin(a) * d);
    bump.scale.y = 0.55;
    group.add(bump);
  }
  // Grey rocks at the shore.
  for (let i = 0; i < 4; i++) {
    const rock = new THREE.Mesh(new THREE.SphereGeometry(range(rng, 3, 7), 7, 5), rockMat);
    const a = rng() * Math.PI * 2;
    rock.position.set(Math.cos(a) * def.r * 0.95, 1.5, Math.sin(a) * def.r * 0.95);
    rock.scale.y = 0.6;
    group.add(rock);
  }
  // Palm trees scattered on the green.
  const palms = Math.floor(range(rng, 5, 10));
  for (let i = 0; i < palms; i++) {
    const palm = makePalm(rng);
    const a = rng() * Math.PI * 2;
    const d = rng() * def.r * 0.62;
    palm.position.set(Math.cos(a) * d, def.h * 0.78, Math.sin(a) * d);
    palm.rotation.y = rng() * Math.PI * 2;
    const s = range(rng, 0.8, 1.4);
    palm.scale.set(s, s, s);
    group.add(palm);
  }
  group.position.set(def.x, 0, def.z);
  return group;
}

function makeCloud(rng) {
  const group = new THREE.Group();
  const mat = new THREE.MeshLambertMaterial({ color: 0xfff1d6, transparent: true, opacity: 0.92 });
  const puffs = Math.floor(range(rng, 4, 7));
  for (let i = 0; i < puffs; i++) {
    const s = new THREE.Mesh(new THREE.SphereGeometry(range(rng, 9, 20), 10, 8), mat);
    s.position.set(range(rng, -22, 22), range(rng, -3, 4), range(rng, -10, 10));
    s.scale.y = 0.55;
    group.add(s);
  }
  return group;
}

function makeBird() {
  const group = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color: 0x2b2b2b });
  const left = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.12, 0.7), mat);
  left.position.x = -1.2;
  const right = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.12, 0.7), mat);
  right.position.x = 1.2;
  group.add(left, right);
  group.userData = { left, right };
  return group;
}

function makeBoat(rng) {
  const group = new THREE.Group();
  const hullMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
  const trimMat = new THREE.MeshLambertMaterial({ color: 0xe8533f });
  const hull = new THREE.Mesh(new THREE.BoxGeometry(4, 1.6, 10), hullMat);
  hull.position.y = 0.8;
  group.add(hull);
  const trim = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.5, 10.2), trimMat);
  trim.position.y = 1.7;
  group.add(trim);
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.6, 3.2), new THREE.MeshLambertMaterial({ color: 0x2f7fc9 }));
  cabin.position.set(0, 2.6, -1);
  group.add(cabin);
  // White wake: a flat fading triangle behind the boat.
  const wake = new THREE.Mesh(
    new THREE.PlaneGeometry(7, 16),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, side: THREE.DoubleSide })
  );
  wake.rotation.x = -Math.PI / 2;
  wake.position.set(0, 0.35, -13);
  group.add(wake);
  group.userData.speed = range(rng, 3, 6);
  group.userData.heading = rng() * Math.PI * 2;
  return group;
}

export function createWorld(scene, seed = 1) {
  const rng = mulberry32(seed);

  // ---- Deep golden-hour sky dome: saturated blue above, warm gold at the horizon ----
  const skyTex = gradientTexture([
    [0, '#125fb8'],
    [0.38, '#2f8fd6'],
    [0.58, '#ffd27a'],
    [0.76, '#ffab45'],
    [1, '#ff8a3d'],
  ]);
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(4200, 24, 16),
    new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false })
  );
  scene.add(sky);

  // ---- Sun glow sprite + lights ----
  const sunTex = glowTexture('rgba(255,232,150,1)', 'rgba(255,158,40,0.62)');
  const sun = new THREE.Sprite(new THREE.SpriteMaterial({ map: sunTex, transparent: true, depthWrite: false, fog: false }));
  sun.position.set(SUN.x, SUN.y, SUN.z);
  sun.scale.set(950, 950, 1);
  scene.add(sun);

  const hemi = new THREE.HemisphereLight(0xcfe8ff, 0xffd9a0, 0.7);
  scene.add(hemi);
  const sunLight = new THREE.DirectionalLight(0xffd9a8, 1.15);
  sunLight.position.set(SUN.x, SUN.y, SUN.z);
  scene.add(sunLight);
  scene.add(new THREE.AmbientLight(0xfff2dd, 0.2));
  scene.fog = new THREE.Fog(0xffc98a, 1400, 4200);

  // ---- Sea: deep teal-blue, gentle sun glint (no white blow-out) ----
  const sea = new THREE.Mesh(
    new THREE.PlaneGeometry(9000, 9000, 1, 1),
    new THREE.MeshPhongMaterial({ color: 0x0b7fae, shininess: 42, specular: 0x77aabb })
  );
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = 0;
  scene.add(sea);

  // ---- Lagoon guide: a bright teal ribbon along the ring path ----
  const lagoonPts = RINGS.map((r) => ({ x: r.x, y: 0, z: r.z }));
  lagoonPts.unshift({ x: 0, y: 0, z: -120 });
  const lagoon = new THREE.Mesh(
    ribbonGeometry(lagoonPts, 32, 0.6),
    new THREE.MeshBasicMaterial({ color: 0x0fbfa0, transparent: true, opacity: 0.8 })
  );
  scene.add(lagoon);
  // A second, wider, fainter ribbon underneath for a soft glow.
  const lagoonGlow = new THREE.Mesh(
    ribbonGeometry(lagoonPts, 64, 0.4),
    new THREE.MeshBasicMaterial({ color: 0x3fd8b4, transparent: true, opacity: 0.3 })
  );
  scene.add(lagoonGlow);

  // ---- Islands ----
  const islandGroups = [];
  for (const def of ISLANDS) {
    const g = makeIsland(def, rng);
    scene.add(g);
    islandGroups.push(g);
  }

  // ---- Runway on Airfield Isle ----
  const runwayGroup = new THREE.Group();
  const strip = new THREE.Mesh(
    new THREE.BoxGeometry(RUNWAY.length, 2, RUNWAY.width),
    new THREE.MeshLambertMaterial({ color: 0x3a3f45 })
  );
  strip.position.set(RUNWAY.x, RUNWAY.y + 0.5, RUNWAY.z);
  runwayGroup.add(strip);
  const lineMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  for (let i = -6; i <= 6; i++) {
    const dash = new THREE.Mesh(new THREE.BoxGeometry(14, 0.4, 1.6), lineMat);
    dash.position.set(RUNWAY.x + i * 24, RUNWAY.y + 1.7, RUNWAY.z);
    runwayGroup.add(dash);
  }
  // Threshold bars at both ends.
  for (const sx of [-1, 1]) {
    for (let j = -2; j <= 2; j++) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(18, 0.4, 2.4), lineMat);
      bar.position.set(RUNWAY.x + sx * (RUNWAY.length / 2 - 14), RUNWAY.y + 1.7, RUNWAY.z + j * 5);
      runwayGroup.add(bar);
    }
  }
  // Edge lights: small glowing amber posts along both edges.
  const edgeMat = new THREE.MeshBasicMaterial({ color: 0xffb52e });
  for (let i = -7; i <= 7; i++) {
    for (const sz of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.SphereGeometry(1.1, 6, 5), edgeMat);
      post.position.set(RUNWAY.x + i * 22, RUNWAY.y + 2.2, RUNWAY.z + sz * (RUNWAY.width / 2 + 2));
      runwayGroup.add(post);
    }
  }
  scene.add(runwayGroup);

  // ---- Far mountains, hazy blue on the horizon ----
  const mountainMat = new THREE.MeshLambertMaterial({ color: 0x5f83b8 });
  const mountains = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.4;
    const m = new THREE.Mesh(new THREE.ConeGeometry(range(rng, 260, 420), range(rng, 320, 520), 7), mountainMat);
    m.position.set(Math.cos(a) * 2900, 0, Math.sin(a) * 2900);
    scene.add(m);
    mountains.push(m);
  }

  // ---- Clouds ----
  const clouds = [];
  for (let i = 0; i < 15; i++) {
    const c = makeCloud(rng);
    c.position.set(range(rng, -1400, 1400), range(rng, 260, 420), range(rng, -2100, 300));
    scene.add(c);
    clouds.push({ group: c, speed: range(rng, 1.5, 4) });
  }

  // ---- Birds circling the islands ----
  const birds = [];
  for (let i = 0; i < 14; i++) {
    const b = makeBird();
    const island = ISLANDS[Math.floor(rng() * ISLANDS.length)];
    const entry = {
      group: b,
      cx: island.x,
      cz: island.z,
      cy: island.h + range(rng, 40, 90),
      radius: range(rng, 30, 80),
      angle: rng() * Math.PI * 2,
      speed: range(rng, 0.15, 0.35) * (rng() > 0.5 ? 1 : -1),
    };
    scene.add(b);
    birds.push(entry);
  }

  // ---- Boats with wakes ----
  const boats = [];
  for (let i = 0; i < 6; i++) {
    const b = makeBoat(rng);
    b.position.set(range(rng, -500, 700), 0, range(rng, -1700, 200));
    scene.add(b);
    boats.push(b);
  }

  // Ground height: smooth island profile, else sea level 0.
  function groundHeightAt(x, z) {
    let h = 0;
    for (const def of ISLANDS) {
      const d = Math.hypot(x - def.x, z - def.z);
      if (d < def.r) {
        const prof = Math.cos((d / def.r) * (Math.PI / 2));
        h = Math.max(h, def.h * prof);
      }
    }
    return h;
  }

  function update(dt, t) {
    for (const c of clouds) {
      c.group.position.x += c.speed * dt;
      if (c.group.position.x > 1600) c.group.position.x = -1600;
    }
    for (const b of birds) {
      b.angle += b.speed * dt;
      b.group.position.set(
        b.cx + Math.cos(b.angle) * b.radius,
        b.cy + Math.sin(t * 0.9 + b.angle * 3) * 3,
        b.cz + Math.sin(b.angle) * b.radius
      );
      b.group.rotation.y = -b.angle + (b.speed > 0 ? 0 : Math.PI);
      const flap = Math.sin(t * 7 + b.angle * 5) * 0.55;
      b.group.userData.left.rotation.z = flap;
      b.group.userData.right.rotation.z = -flap;
    }
    for (const boat of boats) {
      const u = boat.userData;
      boat.position.x += Math.sin(u.heading) * u.speed * dt;
      boat.position.z += Math.cos(u.heading) * u.speed * dt;
      boat.rotation.y = u.heading;
      if (Math.abs(boat.position.x) > 1200 || Math.abs(boat.position.z) > 2200) {
        u.heading += Math.PI * (0.7 + Math.random() * 0.6);
      }
    }
  }

  return { update, groundHeightAt, islandGroups };
}
