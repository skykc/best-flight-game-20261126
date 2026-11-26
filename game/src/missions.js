// MERIDIAN SKIES — the three missions.
//   RING RUN: fly through 8 gold rings in order.
//   ISLAND TOUR: visit 5 island beacons.
//   RUNWAY LANDING: touch down gently on the island runway.
// Each mission owns its 3D targets, its score, its timer and its rank
// (S/A/B/C). Events are returned to main.js for toasts and sounds.

import { CONFIG, ISLANDS, LANDMARKS, RINGS, RUNWAY, formatTime } from './config.js';
import { createRing, makeLabelSprite } from './aircraft.js';

export const MISSION_DEFS = [
  {
    id: 'ring',
    name: 'RING RUN',
    tagline: 'FLY THROUGH ALL 8 GOLD RINGS',
    instruction: 'Fly through the gold rings in order',
    color: '#ffd94d',
  },
  {
    id: 'tour',
    name: 'ISLAND TOUR',
    tagline: 'VISIT ALL 5 ISLAND LANDMARKS',
    instruction: 'Fly close to each island beacon',
    color: '#5fe0c8',
  },
  {
    id: 'land',
    name: 'RUNWAY LANDING',
    tagline: 'LAND SAFELY ON THE ISLAND RUNWAY',
    instruction: 'Slow down and touch down on the runway',
    color: '#8ec9ff',
  },
];

export function defOf(id) {
  return MISSION_DEFS.find((d) => d.id === id) || MISSION_DEFS[0];
}

function rankFor(id, total) {
  const t = CONFIG.rank[id];
  if (total >= t.s) return 'S';
  if (total >= t.a) return 'A';
  if (total >= t.b) return 'B';
  return 'C';
}

export function createMission(id, scene) {
  const def = defOf(id);
  const m = {
    def,
    id: def.id,
    score: 0,
    time: 0,
    done: false,
    total: 0,
    passed: 0,
    stage: 0, // landing only: 0 approach, 1 slow & low, 2 touchdown
    targetPos: null, // Vector3 the guide ribbon points at
    finalScore: 0,
    finalRank: 'C',
    timeBonus: 0,
    fuelBonus: 0,
  };
  const disposables = [];
  const rings = [];
  const beacons = [];
  let runwayLabel = null;

  function add(obj) {
    scene.add(obj);
    disposables.push(obj);
    return obj;
  }

  if (def.id === 'ring') {
    m.total = RINGS.length;
    RINGS.forEach((r, i) => {
      const ring = createRing(r, i);
      scene.add(ring.group);
      disposables.push(ring.group);
      rings.push(ring);
    });
  } else if (def.id === 'tour') {
    m.total = LANDMARKS.length;
    for (const name of LANDMARKS) {
      const island = ISLANDS.find((d) => d.name === name);
      const pillar = new THREE.Mesh(
        new THREE.CylinderGeometry(6, 6, 90, 12, 1, true),
        new THREE.MeshBasicMaterial({ color: 0x5fe0c8, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false })
      );
      pillar.position.set(island.x, island.h + 45, island.z);
      add(pillar);
      const gem = new THREE.Mesh(
        new THREE.OctahedronGeometry(9),
        new THREE.MeshLambertMaterial({ color: 0xffc93c, emissive: 0x8a5f00 })
      );
      gem.position.set(island.x, island.h + 95, island.z);
      add(gem);
      const label = makeLabelSprite(name, 1.1);
      label.sprite.position.set(island.x, island.h + 122, island.z);
      add(label.sprite);
      beacons.push({ island, pillar, gem, label, visited: false });
    }
  } else if (def.id === 'land') {
    m.total = 3;
    runwayLabel = makeLabelSprite('LAND HERE  •  RUNWAY 09', 1.4);
    runwayLabel.sprite.position.set(RUNWAY.x, RUNWAY.y + 55, RUNWAY.z);
    add(runwayLabel.sprite);
    const marker = new THREE.Mesh(
      new THREE.TorusGeometry(18, 2, 10, 32),
      new THREE.MeshBasicMaterial({ color: 0x8ec9ff, transparent: true, opacity: 0.8 })
    );
    marker.rotation.x = Math.PI / 2;
    marker.position.set(RUNWAY.x, RUNWAY.y + 6, RUNWAY.z);
    add(marker);
    m.runwayMarker = marker;
  }

  m.nextLabel = function nextLabel() {
    if (def.id === 'ring') return m.passed < RINGS.length ? `NEXT: RING ${m.passed + 1}` : 'ALL RINGS CLEARED';
    if (def.id === 'tour') {
      const next = beacons.find((b) => !b.visited);
      return next ? `NEXT: ${next.island.name}` : 'ALL LANDMARKS VISITED';
    }
    return m.stage === 0 ? 'NEXT: LINE UP WITH RUNWAY' : m.stage === 1 ? 'NEXT: SLOW DOWN & DESCEND' : 'NEXT: TOUCH DOWN';
  };

  m.progressText = function progressText() {
    if (def.id === 'land') return `${m.stage} / 3`;
    return `${m.passed} / ${m.total}`;
  };

  m.bannerSub = function bannerSub() {
    if (def.id === 'ring') return `RING ${Math.min(m.passed + 1, m.total)} OF ${m.total}  •  ${formatTime(m.time)}`;
    if (def.id === 'tour') return `LANDMARK ${m.passed + 1} OF ${m.total}  •  ${formatTime(m.time)}`;
    return `STAGE ${m.stage + 1} OF 3  •  ${formatTime(m.time)}`;
  };

  // Per-frame update. Returns an array of events for main.js.
  m.update = function update(flight, dt) {
    if (m.done) return [];
    const events = [];
    m.time += dt;

    if (def.id === 'ring') {
      const next = rings[m.passed];
      if (next) {
        const r = RINGS[m.passed];
        m.targetPos = new THREE.Vector3(r.x, r.y, r.z);
        const d = flight.pos.distanceTo(m.targetPos);
        next.setState('next', `${Math.round(d)} m`);
        next.pulse(m.time);
        if (d < CONFIG.ringPass) {
          next.setState('done');
          m.passed++;
          m.score += 1000;
          events.push({ kind: 'ring', text: `RING ${m.passed} CLEARED!  +1000`, points: 1000 });
          if (m.passed >= RINGS.length) m.finish(flight);
        }
      }
      rings.forEach((ring, i) => {
        if (i !== m.passed) ring.setState(i < m.passed ? 'done' : 'idle');
      });
    } else if (def.id === 'tour') {
      for (const b of beacons) {
        if (b.visited) continue;
        const centre = new THREE.Vector3(b.island.x, b.island.h + 60, b.island.z);
        const d = flight.pos.distanceTo(centre);
        if (!m.targetPos) m.targetPos = centre;
        b.gem.rotation.y += dt * 1.5;
        b.gem.position.y = b.island.h + 95 + Math.sin(m.time * 2) * 3;
        if (d < CONFIG.tourRadius) {
          b.visited = true;
          m.passed++;
          m.score += 1500;
          b.pillar.material.color.setHex(0x58c98a);
          b.label.setText(`${b.island.name}  ✓`);
          events.push({ kind: 'landmark', text: `${b.island.name} VISITED!  +1500`, points: 1500 });
          if (m.passed >= LANDMARKS.length) m.finish(flight);
        }
      }
      const next = beacons.find((b) => !b.visited);
      m.targetPos = next ? new THREE.Vector3(next.island.x, next.island.h + 60, next.island.z) : null;
    } else if (def.id === 'land') {
      const rw = new THREE.Vector3(RUNWAY.x, RUNWAY.y + 10, RUNWAY.z);
      m.targetPos = rw;
      const dist = flight.pos.distanceTo(rw);
      const aligned = Math.abs(flight.pos.z - RUNWAY.z) < 60;
      if (m.stage === 0 && dist < 700 && aligned) {
        m.stage = 1;
        events.push({ kind: 'info', text: 'LINED UP — SLOW DOWN & DESCEND', points: 0 });
      }
      if (m.stage === 1 && flight.speed < 55 && flight.pos.y < RUNWAY.y + 90) {
        m.stage = 2;
        events.push({ kind: 'info', text: 'ON FINAL — TOUCH DOWN GENTLY', points: 0 });
      }
      if (m.runwayMarker) {
        m.runwayMarker.material.opacity = 0.5 + Math.sin(m.time * 4) * 0.3;
        m.runwayMarker.scale.setScalar(1 + Math.sin(m.time * 4) * 0.08);
      }
      if (flight.status === 'landed') {
        const quality = Math.max(0, 3000 - Math.round(Math.abs(flight.speed - 30) * 40) - Math.round(Math.abs(flight.verticalSpeed) * 120));
        m.score += 6000 + quality;
        m.finish(flight);
        events.push({ kind: 'landed', text: `TOUCHDOWN!  +${6000 + quality}`, points: 6000 + quality });
      }
    }
    return events;
  };

  m.finish = function finish(flight) {
    if (m.done) return;
    m.done = true;
    m.timeBonus = Math.max(0, Math.round((CONFIG.parTime[def.id] - m.time) * 25));
    m.fuelBonus = Math.round(flight.fuel * 15);
    m.finalScore = m.score + m.timeBonus + m.fuelBonus;
    m.finalRank = rankFor(def.id, m.finalScore);
  };

  m.dispose = function dispose() {
    for (const obj of disposables) scene.remove(obj);
  };

  return m;
}
