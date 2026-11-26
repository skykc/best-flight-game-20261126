// MERIDIAN SKIES — missions.js
// Tiga misi berbeda, masing-masing dengan target + progres yang terlihat:
//  1) RING RUN — terbang melewati 8 ring berurutan di atas pulau.
//  2) ISLAND TOUR — checkpoint di atas 5 landmark (mercusuar, gunung,
//     kota, pelabuhan, puncak timur).
//  3) RUNWAY LANDING — lepas landas, satu putaran, mendarat mulus.
// Skor + waktu + peringkat misi (S/A/B/C) dihitung di sini.

import { MISSIONS } from './config.js';

export const MISSION_DEFS = [
  {
    id: 'rings', name: 'RING RUN', short: 'RING RUN',
    desc: 'Terbang melewati 8 ring emas berurutan. Belok tajam di kecepatan tinggi membuang lift — atur throttle!',
    parTime: 150,
  },
  {
    id: 'tour', name: 'ISLAND TOUR', short: 'ISLAND TOUR',
    desc: 'Kunjungi 5 landmark Meridian: mercusuar, Gunung Barat, kota, pelabuhan, Puncak Timur.',
    parTime: 240,
  },
  {
    id: 'landing', name: 'RUNWAY LANDING', short: 'RUNWAY LANDING',
    desc: 'Lepas landas, putar sekali mengelilingi pulau, lalu mendarat mulus di runway 09. Sink rate < 6 m/s!',
    parTime: 210,
  },
];

// Posisi ring / checkpoint (x, y, z) — jalur melintasi seluruh pulau.
const RING_SPOTS = [
  [0, 120, 250], [-260, 150, -80], [-520, 210, -420], [-180, 260, -700],
  [220, 230, -620], [520, 190, -300], [420, 140, 120], [120, 100, 420],
];
const TOUR_SPOTS = [
  { x: -820, y: 130, z: 760, label: 'MERCUSUAR' },
  { x: -520, y: 300, z: -480, label: 'GUNUNG BARAT' },
  { x: 160, y: 150, z: 320, label: 'KOTA MERIDIAN' },
  { x: 700, y: 120, z: 700, label: 'PELABUHAN' },
  { x: 540, y: 280, z: -380, label: 'PUNCAK TIMUR' },
];
const FUEL_RING_SPOTS = [
  { x: -350, y: 90, z: 500 }, { x: 380, y: 110, z: -120 }, { x: -120, y: 100, z: -750 },
];

export function createMissionManager() {
  let current = 0;
  let stage = 0;          // ring/checkpoint ke berapa
  let score = 0;
  let time = 0;
  let done = false;
  let doneTime = 0;
  let fuelRingsHit = new Set();
  let landingDone = false;
  let result = null;      // { rank, score, time } saat selesai

  function def() { return MISSION_DEFS[current]; }

  function targets() {
    if (current === 0) return RING_SPOTS.map((p, i) => ({ x: p[0], y: p[1], z: p[2], label: 'RING ' + (i + 1), radius: 22 }));
    if (current === 1) return TOUR_SPOTS.map((p) => ({ ...p, radius: 34 }));
    return [{ x: 0, y: 26, z: 350, label: 'RUNWAY 09', radius: 40 }];
  }

  function nextTarget() {
    const t = targets();
    if (current === 2) return t[0];
    return t[Math.min(stage, t.length - 1)];
  }

  function progressText() {
    if (current === 2) return landingDone ? 'LANDED ✓' : 'PUTAR & MENDARAT';
    const t = targets().length;
    return stage + ' / ' + t;
  }

  function rankFor(scoreVal, timeVal) {
    const par = def().parTime;
    const timeBonus = Math.max(0, (par - timeVal)) * MISSIONS.timeBonusPerSec;
    const total = scoreVal + timeBonus;
    let rank = 'C';
    if (total >= 2600 && timeVal <= par) rank = 'S';
    else if (total >= 1900) rank = 'A';
    else if (total >= 1200) rank = 'B';
    return { rank, total: Math.round(total), timeBonus: Math.round(timeBonus) };
  }

  function finish() {
    done = true; doneTime = time;
    result = rankFor(score, time);
  }

  // Dipanggil tiap frame dengan posisi pesawat. Mengembalikan event
  // ('ring' | 'checkpoint' | 'fuel' | 'landed' | null).
  function update(pos, flight) {
    if (done) return null;
    time += 1 / 60;
    // Fuel ring: terbang rendah melewatinya = +25 fuel.
    for (let i = 0; i < FUEL_RING_SPOTS.length; i++) {
      const f = FUEL_RING_SPOTS[i];
      if (fuelRingsHit.has(i)) continue;
      const d = Math.hypot(pos.x - f.x, pos.y - f.y, pos.z - f.z);
      if (d < 20) {
        fuelRingsHit.add(i);
        flight.fuel = Math.min(100, flight.fuel + 25);
        return { type: 'fuel', index: i };
      }
    }
    if (current === 2) {
      if (flight.landed && !landingDone) {
        landingDone = true;
        score += MISSIONS.scoreLanding;
        finish();
        return { type: 'landed' };
      }
      return null;
    }
    const t = nextTarget();
    if (!t) return null;
    const d = Math.hypot(pos.x - t.x, pos.y - t.y, pos.z - t.z);
    if (d < t.radius) {
      stage++;
      score += current === 0 ? MISSIONS.scoreRing : MISSIONS.scoreCheckpoint;
      if (stage >= targets().length) { finish(); return { type: 'complete' }; }
      return { type: current === 0 ? 'ring' : 'checkpoint', stage };
    }
    return null;
  }

  function select(i) {
    current = i; stage = 0; score = 0; time = 0; done = false;
    doneTime = 0; result = null; landingDone = false; fuelRingsHit = new Set();
  }

  function reset() { select(current); }

  // Dipakai shots.js untuk men-stage adegan screenshot deterministik:
  // lompat langsung ke stage/skor/waktu tertentu tanpa menerbangkan misi.
  function debugSet(s, sc, t) { stage = s; score = sc; time = t; }
  function debugFinish(rank) {
    done = true; doneTime = time;
    const bonus = Math.max(0, (def().parTime - time)) * MISSIONS.timeBonusPerSec;
    result = { rank, total: Math.round(score + bonus), timeBonus: Math.round(bonus) };
  }

  return {
    def, targets, nextTarget, progressText, update, select, reset,
    debugSet, debugFinish,
    fuelRingSpots: FUEL_RING_SPOTS,
    get current() { return current; },
    get stage() { return stage; },
    get score() { return score; },
    get time() { return time; },
    get done() { return done; },
    get result() { return result; },
  };
}
