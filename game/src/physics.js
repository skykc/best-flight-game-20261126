// MERIDIAN SKIES — physics.js
// Model arcade yang jujur: pitch/roll/yaw, throttle, lift & stall.
// - Kecepatan rendah = kontrol lembek + pesawat tenggelam (stall).
// - Belok tajam di kecepatan tinggi = kehilangan lift (turn discipline).
// - Tabrakan terrain / mendarat keras = damage; fuel habis = glide darurat.

import { PLANE, WORLD, heightAt, headingVector, clamp } from './config.js';

export function createFlightState() {
  return {
    // Spawn TEPAT di permukaan runway (runwayY + 1.5 = floorY):
    // 0,5 m lebih tinggi membuat pesawat dianggap "airborne",
    // langsung stall (sink 14 m/s) dan hancur saat menyentuh landasan.
    pos: new THREE.Vector3(0, WORLD.runwayY + 1.5, 500),
    heading: 0,          // 0 = utara (-Z)
    pitch: 0,            // radian, + = hidung naik
    roll: 0,             // radian, + = miring kanan
    speed: 0,            // m/s
    throttle: 0,
    fuel: PLANE.fuelMax,
    damage: 0,
    verticalSpeed: 0,    // m/s, + = naik
    stalled: false,
    onGround: true,
    crashed: false,
    landed: false,
  };
}

export function stepFlight(s, input, dt) {
  if (s.crashed) return s;

  // --- Throttle ---
  if (input.throttleUp) s.throttle = clamp(s.throttle + 0.7 * dt, 0, 1);
  if (input.throttleDown) s.throttle = clamp(s.throttle - 0.9 * dt, 0, 1);

  // --- Kontrol: respons sebanding dengan kecepatan (di bawah stall, lembek) ---
  const authority = clamp((s.speed - 18) / (PLANE.stallSpeed - 18), 0.15, 1);
  const pitchIn = input.pitch;   // +1 = tarik (naik)
  const rollIn = input.roll;     // +1 = belok kanan
  s.pitch = clamp(s.pitch + pitchIn * PLANE.pitchRate * authority * dt, -0.6, 0.7);
  s.roll = clamp(s.roll + rollIn * PLANE.rollRate * authority * dt, -1.2, 1.2);
  // Roll kembali lurus bila stick dilepas; pitch menahan posisi.
  if (Math.abs(rollIn) < 0.05) s.roll = s.roll * Math.max(0, 1 - 1.6 * dt);
  // Yaw: kemudi ekor + belok terkoordinasi dari roll.
  const turnRate = (s.roll * 0.9 + input.yaw * PLANE.yawRate) * clamp(s.speed / PLANE.cruiseSpeed, 0, 1.4);
  s.heading += turnRate * dt;

  // --- Kecepatan: dorong mesin vs drag ---
  const thrust = s.throttle * PLANE.accel;
  const drag = PLANE.drag * s.speed * Math.abs(s.speed) / 60 + (s.onGround ? 2 : 0);
  const gravityAlong = -Math.sin(s.pitch) * 9.8 * 0.55;
  s.speed = clamp(s.speed + (thrust - drag + gravityAlong) * dt, 0, PLANE.maxSpeed);

  // --- Lift & stall ---
  // Stall & sink hanya bila benar-benar di udara ( >4 m di atas tanah):
  // pesawat yang duduk di runway dengan kecepatan 0 TIDAK stall.
  const groundNow = heightAt(s.pos.x, s.pos.z);
  const agl = s.pos.y - (groundNow + 1.5);
  s.stalled = s.speed < PLANE.stallSpeed && !s.onGround && agl > 4;
  // Kehilangan lift saat belok tajam di kecepatan tinggi.
  const bankLoss = Math.abs(s.roll) > 0.75 && s.speed > 110 ? PLANE.turnLiftLoss : 1;
  const climbRate = Math.sin(s.pitch) * s.speed * (s.stalled ? 0.25 : 1) * bankLoss;
  const sinkRate = s.stalled ? 14 : (s.speed < 20 && !s.onGround && agl > 4 ? 6 : 0);
  s.verticalSpeed = climbRate - sinkRate;
  const dir = headingVector(s.heading);
  s.pos.x += dir.x * Math.cos(s.pitch) * s.speed * dt;
  s.pos.z += dir.z * Math.cos(s.pitch) * s.speed * dt;
  s.pos.y += s.verticalSpeed * dt;

  // --- Fuel ---
  const burn = PLANE.fuelBurnIdle + (PLANE.fuelBurn - PLANE.fuelBurnIdle) * s.throttle;
  s.fuel = Math.max(0, s.fuel - burn * dt);
  if (s.fuel <= 0 && s.throttle > 0.15) s.throttle = 0.15; // glide darurat

  // --- Batas dunia & tanah ---
  const ground = heightAt(s.pos.x, s.pos.z);
  const overSea = ground <= 0.5 && Math.hypot(s.pos.x, s.pos.z) > 1150;
  const floorY = overSea ? WORLD.seaLevel + 1.5 : ground + 1.5;
  if (s.pos.y <= floorY) {
    const hard = Math.abs(s.verticalSpeed) > 7 || s.speed > 95;
    const onRunway = Math.abs(s.pos.x) < WORLD.runwayWidth / 2 + 6
      && s.pos.z > WORLD.runwayZ0 - 10 && s.pos.z < WORLD.runwayZ1 + 10;
    if (onRunway && Math.abs(s.verticalSpeed) <= 7 && s.speed <= 95
      && Math.abs(s.roll) < 0.35 && Math.abs(s.pitch) < 0.25) {
      // Mendarat mulus di runway.
      s.pos.y = WORLD.runwayY + 1.5;
      s.onGround = true;
      s.landed = true;
      s.verticalSpeed = 0;
      // Rem runway hanya bila pilot tidak menambah throttle:
      // sebelumnya rem ini jalan di SETIAP substep saat di darat,
      // sehingga takeoff roll nyaris tidak pernah berakselerasi
      // (dorong +24 m/s² lawan rem −22 m/s² = net +2 m/s²).
      if (s.throttle < 0.3) s.speed = Math.max(0, s.speed - 22 * dt);
      s.pitch = s.pitch * 0.9; s.roll = s.roll * 0.9;
    } else if (s.onGround && s.speed < 8 && Math.abs(s.verticalSpeed) < 3) {
      s.pos.y = floorY; s.verticalSpeed = 0;
    } else {
      // Tabrakan: damage sebanding dengan kerasnya hantaman.
      const impact = Math.abs(s.verticalSpeed) + Math.max(0, s.speed - 60) * 0.4;
      s.damage += Math.max(18, impact * 3.2);
      if (s.damage >= 100 || hard && impact > 30) {
        s.crashed = true; s.damage = 100;
      }
      s.pos.y = floorY; s.verticalSpeed = 0; s.speed = Math.max(0, s.speed * 0.3);
    }
  } else {
    s.onGround = false; s.landed = false;
  }
  if (s.pos.y > WORLD.maxAlt) { s.pos.y = WORLD.maxAlt; s.verticalSpeed = Math.min(0, s.verticalSpeed); }
  // Dinding lembut di tepi peta.
  const r = Math.hypot(s.pos.x, s.pos.z);
  if (r > 1900) { s.heading += Math.PI * dt * 0.4; }

  return s;
}

export function knots(speedMs) { return Math.round(speedMs * 1.944); }
export function feet(altM) { return Math.round(altM * 3.281); }
