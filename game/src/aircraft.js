// MERIDIAN SKIES — aircraft.js
// Pesawat "Meridian-9" dibangun dari primitif Three.js: fuselage,
// sayap, ekor, kokpit kaca, lampu navigasi (merah kiri / hijau kanan /
// putih ekor). Kontras oranye-putih supaya terbaca di langit senja.

export function createAircraft() {
  const group = new THREE.Group();
  const orange = new THREE.MeshLambertMaterial({ color: 0xe8641c, flatShading: true });
  const white = new THREE.MeshLambertMaterial({ color: 0xf2ead8, flatShading: true });
  const dark = new THREE.MeshLambertMaterial({ color: 0x2e2e38, flatShading: true });
  const glass = new THREE.MeshPhongMaterial({ color: 0x9fd8e8, shininess: 120, specular: 0xffffff });

  // Fuselage — silinder memanjang + hidung kerucut.
  const body = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.1, 11, 10), orange);
  body.rotation.x = Math.PI / 2;
  group.add(body);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(1.5, 3.4, 10), white);
  nose.rotation.x = -Math.PI / 2;
  nose.position.z = -7.2;
  group.add(nose);
  // Kokpit kaca.
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(1.15, 12, 10), glass);
  canopy.scale.set(0.95, 0.75, 1.9);
  canopy.position.set(0, 1.15, -3.2);
  group.add(canopy);
  // Garis putih di badan.
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(3.05, 0.5, 7), white);
  stripe.position.set(0, -0.1, 1.5);
  group.add(stripe);

  // Sayap utama + sayap ekor.
  const wingGeo = new THREE.BoxGeometry(16, 0.35, 3.2);
  const wing = new THREE.Mesh(wingGeo, white);
  wing.position.set(0, -0.2, -0.5);
  group.add(wing);
  const wingTipL = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.6, 3.2), orange);
  wingTipL.position.set(-8.1, -0.2, -0.5);
  const wingTipR = wingTipL.clone();
  wingTipR.position.x = 8.1;
  group.add(wingTipL, wingTipR);
  const tailWing = new THREE.Mesh(new THREE.BoxGeometry(6.5, 0.3, 2), orange);
  tailWing.position.set(0, 0.5, 5.2);
  group.add(tailWing);
  // Sirip vertikal.
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.3, 3.2, 2.6), orange);
  fin.position.set(0, 1.8, 5.0);
  group.add(fin);

  // Propeller — berputar sesuai throttle (diputar oleh main.js).
  const prop = new THREE.Group();
  const bladeGeo = new THREE.BoxGeometry(0.35, 5.4, 0.18);
  const blade1 = new THREE.Mesh(bladeGeo, dark);
  const blade2 = new THREE.Mesh(bladeGeo, dark);
  blade2.rotation.z = Math.PI / 2;
  const hub = new THREE.Mesh(new THREE.SphereGeometry(0.6, 8, 8), dark);
  prop.add(blade1, blade2, hub);
  prop.position.set(0, 0, -9.1);
  group.add(prop);

  // Lampu navigasi.
  const navL = new THREE.Mesh(new THREE.SphereGeometry(0.28, 6, 6),
    new THREE.MeshBasicMaterial({ color: 0xff2222 }));
  navL.position.set(-8.2, -0.1, -0.5);
  const navR = new THREE.Mesh(new THREE.SphereGeometry(0.28, 6, 6),
    new THREE.MeshBasicMaterial({ color: 0x22ff66 }));
  navR.position.set(8.2, -0.1, -0.5);
  const navTail = new THREE.Mesh(new THREE.SphereGeometry(0.22, 6, 6),
    new THREE.MeshBasicMaterial({ color: 0xffffff }));
  navTail.position.set(0, 0.6, 6.2);
  group.add(navL, navR, navTail);

  // Roda pendarat (tetap — pesawat STOL).
  const wheelGeo = new THREE.CylinderGeometry(0.55, 0.55, 0.4, 10);
  for (const sx of [-1.6, 1.6]) {
    const wheel = new THREE.Mesh(wheelGeo, dark);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(sx, -1.9, -1.5);
    group.add(wheel);
  }

  group.traverse((o) => { if (o.isMesh) o.castShadow = false; });
  return { group, prop, navL, navR, navTail };
}
