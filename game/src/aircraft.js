// MERIDIAN SKIES — the aircraft, the gold rings, floating text labels and
// the glowing guide ribbon that leads the eye from the plane to its target.
// The plane is built nose-toward +Z so yaw = heading, pitch and bank map
// straight onto its rotation.

export function createAircraft() {
  const group = new THREE.Group();
  const white = new THREE.MeshLambertMaterial({ color: 0xf7f7f2 });
  const orange = new THREE.MeshLambertMaterial({ color: 0xff7a1a });
  const dark = new THREE.MeshLambertMaterial({ color: 0x2c3e50 });
  const glass = new THREE.MeshPhongMaterial({ color: 0x1a4d6e, shininess: 120, specular: 0x99ccff });

  // Fuselage: cylinder along Z, nose cone at the front.
  const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 0.65, 6.5, 12), white);
  fuselage.geometry.rotateX(Math.PI / 2);
  group.add(fuselage);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(1.05, 2.2, 12), orange);
  nose.geometry.rotateX(Math.PI / 2);
  nose.position.z = 4.3;
  group.add(nose);
  // Orange band around the fuselage.
  const band = new THREE.Mesh(new THREE.TorusGeometry(1.06, 0.1, 8, 24), orange);
  band.position.z = -1.6;
  group.add(band);

  // Canopy.
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.85, 12, 8), glass);
  canopy.scale.set(1, 0.75, 1.7);
  canopy.position.set(0, 0.85, 1.6);
  group.add(canopy);

  // Main wings in bright orange, white tips — the plane must read against blue sea and sky.
  const wing = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.28, 2.3), orange);
  wing.position.set(0, -0.1, 0.4);
  group.add(wing);
  for (const sx of [-1, 1]) {
    const tip = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.3, 2.3), white);
    tip.position.set(sx * 5.25, -0.1, 0.4);
    group.add(tip);
  }
  // Tail: horizontal stabilizer + vertical fin.
  const stab = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.2, 1.5), orange);
  stab.position.set(0, 0.15, -3.1);
  group.add(stab);
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.1, 1.7), orange);
  fin.position.set(0, 1.0, -3.1);
  group.add(fin);
  // Belly light.
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff2222 }));
  beacon.position.set(0, -1.0, -1);
  group.add(beacon);

  // Propeller: hub + two blades, spins around Z.
  const prop = new THREE.Group();
  const hub = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8), dark);
  prop.add(hub);
  for (const a of [0, Math.PI / 2]) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.34, 4.6, 0.14), dark);
    blade.rotation.z = a;
    prop.add(blade);
  }
  prop.position.z = 5.5;
  group.add(prop);

  return { group, prop };
}

// A floating text label drawn on a canvas sprite, with a dark pill behind
// the text so it stays readable against bright sky.
export function makeLabelSprite(text, scale = 1) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const tex = new THREE.CanvasTexture(canvas);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  sprite.scale.set(52 * scale, 13 * scale, 1);
  const api = {
    sprite,
    setText(next) {
      const g = canvas.getContext('2d');
      g.clearRect(0, 0, 512, 128);
      g.fillStyle = 'rgba(8, 22, 34, 0.78)';
      const w = Math.min(500, 56 + next.length * 29);
      const x0 = (512 - w) / 2;
      if (g.roundRect) {
        g.beginPath();
        g.roundRect(x0, 22, w, 84, 22);
        g.fill();
      } else {
        g.fillRect(x0, 22, w, 84);
      }
      g.fillStyle = '#ffd94d';
      g.font = 'bold 46px Arial, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(next, 256, 66);
      tex.needsUpdate = true;
    },
  };
  api.setText(text);
  return api;
}

// One gold ring: a bright torus, a soft glow shell, and a label above it.
// Returns { group, label, setState } where state is 'next' | 'done' | 'idle'.
export function createRing(def, index) {
  const group = new THREE.Group();
  // Saturated amber gold with a strong emissive so the ring punches through the bright sky.
  const gold = new THREE.MeshLambertMaterial({ color: 0xf59e0b, emissive: 0xb25e00 });
  const torus = new THREE.Mesh(new THREE.TorusGeometry(14, 1.7, 12, 40), gold);
  group.add(torus);
  const glow = new THREE.Mesh(
    new THREE.TorusGeometry(14, 2.4, 8, 40),
    new THREE.MeshBasicMaterial({ color: 0xffb020, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  group.add(glow);
  const label = makeLabelSprite(`RING ${index + 1}`, 1);
  label.sprite.position.y = 21;
  group.add(label.sprite);
  group.position.set(def.x, def.y, def.z);
  group.userData = { torus, glow, label, baseScale: 1 };
  let lastKey = '';
  return {
    group,
    setState(state, distText) {
      const text = state === 'next' && distText ? `RING ${index + 1}  •  ${distText}` : `RING ${index + 1}`;
      const key = `${state}|${text}`;
      if (key === lastKey) return;
      lastKey = key;
      if (state === 'next') {
        gold.color.setHex(0xf59e0b);
        gold.emissive.setHex(0xb25e00);
        glow.material.opacity = 0.34;
        label.setText(distText ? `RING ${index + 1}  •  ${distText}` : `RING ${index + 1}`);
        label.sprite.visible = true;
      } else if (state === 'done') {
        gold.color.setHex(0x58c98a);
        gold.emissive.setHex(0x0f4d2a);
        glow.material.opacity = 0.08;
        label.sprite.visible = false;
      } else {
        // Idle rings ahead: dimmer gold, no label — only the next ring talks.
        gold.color.setHex(0xe8a91c);
        gold.emissive.setHex(0x6b4500);
        glow.material.opacity = 0.18;
        label.sprite.visible = false;
      }
    },
    pulse(t) {
      const s = 1 + Math.sin(t * 4) * 0.035;
      group.scale.set(s, s, s);
    },
  };
}

// The guide ribbon: a thin, faint gold light-trail arcing from the plane's
// nose to the current target — a whisper of a path, never a wall. Normal
// blending (additive blew out to white against the bright sky) and a low arc.
export function createGuideRibbon(scene) {
  const mat = new THREE.MeshBasicMaterial({
    color: 0xff8c1a,
    transparent: true,
    opacity: 0.35,
    depthWrite: false,
  });
  let mesh = null;
  let timer = 0;
  return {
    update(dt, from, to) {
      timer -= dt;
      if (timer > 0 || !from || !to) return;
      timer = 0.2;
      const mid = from.clone().lerp(to, 0.5);
      mid.y += 10;
      const curve = new THREE.QuadraticBezierCurve3(from.clone(), mid, to.clone());
      const geo = new THREE.TubeGeometry(curve, 24, 0.45, 6, false);
      if (mesh) {
        scene.remove(mesh);
        mesh.geometry.dispose();
      }
      mesh = new THREE.Mesh(geo, mat);
      scene.add(mesh);
    },
    hide() {
      if (mesh) {
        scene.remove(mesh);
        mesh.geometry.dispose();
        mesh = null;
      }
    },
  };
}
