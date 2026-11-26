// MERIDIAN SKIES — config.js
// Satu sumber kebenaran untuk konstanta dunia, RNG deterministik,
// dan fungsi ketinggian terrain (dipakai world.js untuk mesh dan
// physics.js untuk tabrakan — jadi keduanya selalu sepakat).

export const WORLD = {
  size: 2600,          // lebar pulau (meter)
  seaLevel: 0,
  runwayY: 8,          // ketinggian permukaan runway
  runwayX: 0,
  runwayZ0: 140,       // ujung selatan runway
  runwayZ1: 560,       // ujung utara runway
  runwayWidth: 36,
  maxAlt: 900,
};

export const PLANE = {
  stallSpeed: 52,      // m/s — di bawah ini sayap kehilangan lift
  cruiseSpeed: 95,
  maxSpeed: 150,
  minSpeed: 0,
  accel: 26,           // m/s^2 pada throttle penuh
  drag: 0.10,          // koefisien drag
  pitchRate: 0.55,     // rad/s pada kecepatan penuh
  rollRate: 1.5,
  yawRate: 0.35,
  turnLiftLoss: 0.9,   // belok tajam di kecepatan tinggi membuang lift
  fuelMax: 100,
  fuelBurn: 0.55,      // per detik pada throttle penuh
  fuelBurnIdle: 0.12,
  damageGround: 55,    // damage saat menghantam tanah keras
};

export const MISSIONS = {
  ringCount: 8,
  tourCount: 5,
  landingMaxSink: 6,   // m/s — lebih cepat dari ini = hard landing
  landingMaxSpeed: 75,
  scoreRing: 250,
  scoreCheckpoint: 400,
  scoreLanding: 1000,
  timeBonusPerSec: 5,
};

// RNG deterministik (mulberry32) — dunia sama di setiap run/seed.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function smoothstep(a, b, x) {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

// Ketinggian terrain (meter) pada (x, z). Laut = 0, pantai rendah,
// bukit di tengah, dua gunung besar di barat-laut dan timur.
export function heightAt(x, z) {
  const d = Math.hypot(x, z);
  const island = Math.max(0, 1 - Math.pow(d / 1150, 2));
  let h = 0;
  h += 58 * island * island * Math.abs(Math.sin(x * 0.004 + 1.7) * Math.cos(z * 0.0035 - 0.6));
  h += 26 * island * Math.abs(Math.sin(x * 0.011 + 0.4) * Math.sin(z * 0.009 + 2.0));
  h += 12 * island * Math.sin(x * 0.021) * Math.cos(z * 0.017);
  const m1 = Math.exp(-((x + 520) * (x + 520) + (z + 480) * (z + 480)) / (2 * 230 * 230));
  const m2 = Math.exp(-((x - 540) * (x - 540) + (z - 380) * (z - 380)) / (2 * 190 * 190));
  h += 175 * m1 + 128 * m2;
  h = h * island + (-6) * (1 - island); // dasar laut di luar pulau
  // Ratakan koridor runway + koridor pendekatan dari selatan,
  // supaya runway terlihat saat final approach (dan bisa didarati).
  const rx = smoothstep(70, 30, Math.abs(x - WORLD.runwayX));
  const rz = smoothstep(120, 170, z) * smoothstep(720, 670, z);
  const rw = Math.min(rx, rz);
  h = h * (1 - rw) + WORLD.runwayY * rw;
  return h;
}

// Heading (radian, 0 = ke -Z / utara) -> vektor arah datar.
export function headingVector(heading) {
  return { x: -Math.sin(heading), z: -Math.cos(heading) };
}

export function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }
export function lerp(a, b, t) { return a + (b - a) * t; }
export function fmt(n, digits = 0) { return n.toFixed(digits); }
