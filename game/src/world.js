// MERIDIAN SKIES — world.js
// Pulau prosedural golden-hour: laut, pantai, pegunungan, kota kecil,
// runway, awan yang bergerak, kapal di laut, matahari terbenam, kabut.
// Semua geometri low-poly flat-shaded, satu palet oranye-ungu.

import { WORLD, heightAt, mulberry32 } from './config.js';

export function createWorld(scene) {
  const rng = mulberry32(20261126);
  const group = new THREE.Group();
  scene.add(group);
  const animated = { clouds: [], ships: [], beacon: null, sun: null };

  // --- Langit & cahaya golden-hour ---
  scene.background = new THREE.Color(0x2a1a4e);
  scene.fog = new THREE.Fog(0xd97a4e, 500, 2600);
  const sunLight = new THREE.DirectionalLight(0xffb066, 1.5);
  sunLight.position.set(-900, 260, -700);
  scene.add(sunLight);
  scene.add(new THREE.AmbientLight(0x8a5a9e, 0.85));
  const hemi = new THREE.HemisphereLight(0xff9a5c, 0x2a3a6e, 0.55);
  scene.add(hemi);

  // Matahari rendah di barat — bola besar yang bersinar.
  const sun = new THREE.Mesh(
    new THREE.SphereGeometry(70, 20, 20),
    new THREE.MeshBasicMaterial({ color: 0xffd27a, fog: false }),
  );
  sun.position.set(-1050, 210, -850);
  group.add(sun);
  animated.sun = sun;
  const glow = new THREE.Mesh(
    new THREE.SphereGeometry(120, 20, 20),
    new THREE.MeshBasicMaterial({ color: 0xff8a3c, transparent: true, opacity: 0.28, fog: false }),
  );
  glow.position.copy(sun.position);
  group.add(glow);

  // --- Laut ---
  const sea = new THREE.Mesh(
    new THREE.PlaneGeometry(6000, 6000, 1, 1),
    new THREE.MeshPhongMaterial({ color: 0x1d4a6e, shininess: 90, specular: 0xff9a5c }),
  );
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = WORLD.seaLevel;
  group.add(sea);

  // --- Terrain pulau (vertex colours: pasir / hijau / batu / salju) ---
  const SEG = 150, SIZE = WORLD.size;
  const geo = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const sand = new THREE.Color(0xe8c47a), grass = new THREE.Color(0x4d8a4a),
    forest = new THREE.Color(0x2f6b33), rock = new THREE.Color(0x8a6a58),
    snow = new THREE.Color(0xf2e8e0), tmp = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const h = heightAt(x, z);
    pos.setY(i, h);
    if (h < 2) tmp.copy(sand);
    else if (h < 22) tmp.copy(grass).lerp(forest, Math.min(1, (h - 8) / 14));
    else if (h < 80) tmp.copy(forest).lerp(rock, Math.min(1, (h - 40) / 40));
    else if (h < 140) tmp.copy(rock);
    else tmp.copy(rock).lerp(snow, Math.min(1, (h - 140) / 60));
    // Sedikit variasi acak supaya tidak datar.
    const v = 0.92 + rng() * 0.16;
    colors[i * 3] = tmp.r * v; colors[i * 3 + 1] = tmp.g * v; colors[i * 3 + 2] = tmp.b * v;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const terrain = new THREE.Mesh(
    geo,
    new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }),
  );
  group.add(terrain);

  // --- Runway + taxiway + lampu landas ---
  const runway = new THREE.Mesh(
    new THREE.PlaneGeometry(WORLD.runwayWidth, WORLD.runwayZ1 - WORLD.runwayZ0),
    new THREE.MeshLambertMaterial({ color: 0x2e2e38 }),
  );
  runway.rotation.x = -Math.PI / 2;
  runway.position.set(WORLD.runwayX, WORLD.runwayY + 0.15, (WORLD.runwayZ0 + WORLD.runwayZ1) / 2);
  group.add(runway);
  // Garis tengah runway.
  for (let z = WORLD.runwayZ0 + 30; z < WORLD.runwayZ1 - 10; z += 40) {
    const dash = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 18),
      new THREE.MeshBasicMaterial({ color: 0xf5f0dc }),
    );
    dash.rotation.x = -Math.PI / 2;
    dash.position.set(0, WORLD.runwayY + 0.3, z);
    group.add(dash);
  }
  // Lampu tepi runway (emissive — terlihat dari jauh saat senja).
  const lampGeo = new THREE.SphereGeometry(1.4, 6, 6);
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xffd27a });
  for (let z = WORLD.runwayZ0; z <= WORLD.runwayZ1; z += 35) {
    for (const sx of [-WORLD.runwayWidth / 2 - 2, WORLD.runwayWidth / 2 + 2]) {
      const lamp = new THREE.Mesh(lampGeo, lampMat);
      lamp.position.set(sx, WORLD.runwayY + 1, z);
      group.add(lamp);
    }
  }

  // --- Kota kecil di sisi runway: blok bangunan + jendela menyala ---
  const city = new THREE.Group();
  const boxGeo = new THREE.BoxGeometry(1, 1, 1);
  const winMat = new THREE.MeshBasicMaterial({ color: 0xffd27a });
  for (let i = 0; i < 46; i++) {
    const w = 10 + rng() * 18, d = 10 + rng() * 18, hgt = 8 + rng() * 26;
    const bx = 60 + rng() * 260, bz = 120 + rng() * 420;
    const mat = new THREE.MeshLambertMaterial({
      color: new THREE.Color().setHSL(0.08 + rng() * 0.06, 0.35, 0.35 + rng() * 0.25),
    });
    const b = new THREE.Mesh(boxGeo, mat);
    b.scale.set(w, hgt, d);
    b.position.set(bx, WORLD.runwayY + hgt / 2, bz);
    city.add(b);
    if (rng() < 0.6) { // jendela menyala di beberapa bangunan
      const win = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.5, 2), winMat);
      win.position.set(bx, WORLD.runwayY + hgt * 0.6, bz - d / 2 - 0.1);
      win.rotation.y = Math.PI;
      city.add(win);
    }
  }
  // Menara kontrol + mercusuar di ujung pulau.
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(5, 7, 46, 8),
    new THREE.MeshLambertMaterial({ color: 0xd8d2c4 }));
  tower.position.set(52, WORLD.runwayY + 23, 180);
  city.add(tower);
  const towerTop = new THREE.Mesh(new THREE.BoxGeometry(16, 8, 16),
    new THREE.MeshLambertMaterial({ color: 0x3a5a8a }));
  towerTop.position.set(52, WORLD.runwayY + 48, 180);
  city.add(towerTop);
  const lightHouse = new THREE.Group();
  const lhBody = new THREE.Mesh(new THREE.CylinderGeometry(5, 7, 42, 10),
    new THREE.MeshLambertMaterial({ color: 0xf2ead8 }));
  lhBody.position.y = 21;
  const lhTop = new THREE.Mesh(new THREE.SphereGeometry(5, 10, 10),
    new THREE.MeshBasicMaterial({ color: 0xffe9a8 }));
  lhTop.position.y = 44;
  lightHouse.add(lhBody, lhTop);
  lightHouse.position.set(-820, 2, 760);
  city.add(lightHouse);
  animated.beacon = lhTop;
  group.add(city);

  // --- Pohon: kerucut hijau tersebar di bukit rendah ---
  const treeGeo = new THREE.ConeGeometry(5, 16, 6);
  const treeMat = new THREE.MeshLambertMaterial({ color: 0x2f6b33, flatShading: true });
  const trees = new THREE.InstancedMesh(treeGeo, treeMat, 260);
  const dummy = new THREE.Object3D();
  let placed = 0, guard = 0;
  while (placed < 260 && guard++ < 3000) {
    const x = (rng() - 0.5) * 1900, z = (rng() - 0.5) * 1900;
    const h = heightAt(x, z);
    if (h < 6 || h > 60 || Math.abs(x) < 80 && z > 100 && z < 580) continue;
    dummy.position.set(x, h + 7, z);
    dummy.scale.setScalar(0.7 + rng() * 1.1);
    dummy.rotation.y = rng() * Math.PI * 2;
    dummy.updateMatrix();
    trees.setMatrixAt(placed++, dummy.matrix);
  }
  trees.count = placed;
  group.add(trees);

  // --- Awan: gumpalan bola putih-oranye yang melayang pelan ---
  const cloudMat = new THREE.MeshLambertMaterial({ color: 0xffd9b0, transparent: true, opacity: 0.85, flatShading: true });
  for (let i = 0; i < 22; i++) {
    const cloud = new THREE.Group();
    const puffs = 3 + Math.floor(rng() * 3);
    for (let p = 0; p < puffs; p++) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(14 + rng() * 16, 8, 8), cloudMat);
      s.position.set((rng() - 0.5) * 50, (rng() - 0.5) * 8, (rng() - 0.5) * 24);
      s.scale.y = 0.55;
      cloud.add(s);
    }
    cloud.position.set((rng() - 0.5) * 2200, 180 + rng() * 180, (rng() - 0.5) * 2200);
    cloud.userData.speed = 2 + rng() * 4;
    group.add(cloud);
    animated.clouds.push(cloud);
  }

  // --- Kapal di laut: lambung + cerobong, bergerak pelan ---
  const shipMat = new THREE.MeshLambertMaterial({ color: 0x37455e });
  for (let i = 0; i < 4; i++) {
    const ship = new THREE.Group();
    const hull = new THREE.Mesh(new THREE.BoxGeometry(34, 7, 10), shipMat);
    hull.position.y = 3;
    const stack = new THREE.Mesh(new THREE.BoxGeometry(6, 9, 6),
      new THREE.MeshLambertMaterial({ color: 0xc8542e }));
    stack.position.set(-6, 10, 0);
    ship.add(hull, stack);
    const a = rng() * Math.PI * 2;
    ship.position.set(Math.cos(a) * 1500, 0, Math.sin(a) * 1500);
    ship.rotation.y = rng() * Math.PI * 2;
    ship.userData.speed = 3 + rng() * 3;
    group.add(ship);
    animated.ships.push(ship);
  }

  // --- Balon udara panas: dunia terasa hidup, penanda ketinggian ---
  const balloonCols = [0xe8641c, 0x39d353, 0xffc93c, 0x9fd8e8];
  for (let i = 0; i < 4; i++) {
    const balloon = new THREE.Group();
    const envelope = new THREE.Mesh(new THREE.SphereGeometry(11, 12, 10),
      new THREE.MeshLambertMaterial({ color: balloonCols[i], flatShading: true }));
    envelope.scale.y = 1.15;
    const basket = new THREE.Mesh(new THREE.BoxGeometry(4, 3, 4),
      new THREE.MeshLambertMaterial({ color: 0x6a4a2a }));
    basket.position.y = -14;
    balloon.add(envelope, basket);
    balloon.position.set(-600 + i * 380 + rng() * 120, 200 + rng() * 120, -500 + rng() * 900);
    balloon.userData.speed = 1.5 + rng() * 2;
    balloon.userData.baseY = balloon.position.y;
    balloon.userData.phase = rng() * Math.PI * 2;
    group.add(balloon);
    animated.clouds.push(balloon); // ikut hanyut seperti awan
  }

  // --- Windsock di samping runway + threshold runway 09 ---
  const sockPole = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 14, 6),
    new THREE.MeshLambertMaterial({ color: 0xd8d2c4 }));
  sockPole.position.set(28, WORLD.runwayY + 7, 150);
  group.add(sockPole);
  const sock = new THREE.Mesh(new THREE.ConeGeometry(2.2, 9, 8),
    new THREE.MeshLambertMaterial({ color: 0xff5a3c }));
  sock.rotation.z = Math.PI / 2 - 0.35;
  sock.position.set(33, WORLD.runwayY + 13, 150);
  group.add(sock);
  for (const tz of [WORLD.runwayZ0 + 14, WORLD.runwayZ1 - 14]) {
    for (let k = -2; k <= 2; k++) {
      const chev = new THREE.Mesh(new THREE.PlaneGeometry(3, 10),
        new THREE.MeshBasicMaterial({ color: 0xf5f0dc }));
      chev.rotation.x = -Math.PI / 2;
      chev.position.set(k * 6, WORLD.runwayY + 0.3, tz);
      group.add(chev);
    }
  }

  // --- Gunung penanda: puncak bersalju sudah diwarnai terrain ---

  function update(dt, t) {
    for (const c of animated.clouds) {
      c.position.x += c.userData.speed * dt;
      if (c.position.x > 1300) c.position.x = -1300;
      // Balon bergoyang pelan naik-turun; awan tidak.
      if (c.userData.baseY !== undefined) {
        c.position.y = c.userData.baseY + Math.sin(t * 0.4 + c.userData.phase) * 6;
      }
    }
    for (const s of animated.ships) {
      s.position.x += Math.sin(s.rotation.y) * s.userData.speed * dt * -1;
      s.position.z += Math.cos(s.rotation.y) * s.userData.speed * dt * -1;
      if (Math.hypot(s.position.x, s.position.z) > 2400) { s.position.multiplyScalar(-0.8); }
    }
    // Mercusuar berkedip.
    animated.beacon.material.color.setHex(Math.sin(t * 2.4) > 0 ? 0xffe9a8 : 0x8a6a3a);
  }

  return { group, update, runwayCenter: new THREE.Vector3(0, WORLD.runwayY, 350) };
}
