// MERIDIAN SKIES — arcade flight model.
// Bank to turn (coordinated turn), pitch to climb and dive, throttle sets
// speed. Turn hard at low speed and the wing stalls: lift dies, the nose
// drops, and the plane sinks until speed comes back. Fuel drains with
// throttle; empty tanks mean a glide. Water and terrain end the flight.

import { CONFIG, START } from './config.js';

export function createFlight() {
  const f = {
    pos: new THREE.Vector3(START.x, START.y, START.z),
    heading: START.heading,
    pitch: 0,
    bank: 0,
    speed: 55,
    throttle: 0.7,
    fuel: 100,
    damage: 0,
    stalled: false,
    verticalSpeed: 0,
    status: 'ok', // ok | crashed-water | crashed-terrain | landed
  };

  f.reset = function reset() {
    f.pos.set(START.x, START.y, START.z);
    f.heading = START.heading;
    f.pitch = 0;
    f.bank = 0;
    f.speed = 55;
    f.throttle = 0.7;
    f.fuel = 100;
    f.damage = 0;
    f.stalled = false;
    f.verticalSpeed = 0;
    f.status = 'ok';
  };

  // input: { roll: -1|0|1 (right positive), pitch: -1|0|1 (up positive),
  //          throttleUp, throttleDown }
  // env: { groundHeightAt(x, z), runway: {x,z,y,length,width} | null,
  //        landing: boolean }
  f.update = function update(dt, input, env) {
    if (f.status !== 'ok') return f.status;

    // --- Throttle and fuel ---
    if (input.throttleUp) f.throttle = Math.min(1, f.throttle + CONFIG.throttleRate * dt);
    if (input.throttleDown) f.throttle = Math.max(0, f.throttle - CONFIG.throttleRate * dt);
    f.fuel -= f.throttle * CONFIG.fuelDrain * dt;
    if (f.fuel <= 0) {
      f.fuel = 0;
      f.throttle = 0;
    }

    // --- Bank and pitch ease toward their targets ---
    const bankTarget = input.roll * CONFIG.maxBank;
    const pitchTarget = input.pitch * CONFIG.maxPitch;
    f.bank += (bankTarget - f.bank) * Math.min(1, 2.2 * dt);
    f.pitch += (pitchTarget - f.pitch) * Math.min(1, 2.0 * dt);

    // --- Stall: low speed kills lift, the nose drops, the plane sinks ---
    const wasStalled = f.stalled;
    f.stalled = f.speed < CONFIG.stallSpeed;
    if (f.stalled) {
      const depth = 1 - f.speed / CONFIG.stallSpeed;
      f.pitch += (-0.28 - f.pitch) * Math.min(1, 1.6 * dt);
      f.pos.y -= depth * 9 * dt;
    }
    void wasStalled;

    // --- Speed: throttle sets the target, climbing costs speed ---
    const targetSpeed = f.throttle * CONFIG.maxSpeed - Math.sin(f.pitch) * 16;
    f.speed += (targetSpeed - f.speed) * Math.min(1, 0.55 * dt);
    if (f.speed < 0) f.speed = 0;

    // --- Coordinated turn: heading follows the bank ---
    const turnRate = (Math.tan(f.bank) * 9.81) / Math.max(f.speed, 20);
    f.heading -= turnRate * dt;

    // --- Move along the forward vector ---
    const cp = Math.cos(f.pitch);
    const forward = new THREE.Vector3(
      Math.sin(f.heading) * cp,
      Math.sin(f.pitch),
      Math.cos(f.heading) * cp
    );
    const prevY = f.pos.y;
    f.pos.addScaledVector(forward, f.speed * dt);
    f.verticalSpeed = (f.pos.y - prevY) / Math.max(dt, 1e-4);

    // --- Runway touchdown (landing mission only) ---
    if (env.landing && env.runway) {
      const rw = env.runway;
      const onStrip =
        Math.abs(f.pos.x - rw.x) < rw.length / 2 && Math.abs(f.pos.z - rw.z) < rw.width / 2;
      if (onStrip && f.pos.y <= rw.y + 2.2) {
        if (f.speed < 52 && f.verticalSpeed > -5.5) {
          f.pos.y = rw.y + 1.6;
          f.status = 'landed';
          return f.status;
        }
        // Too fast or too steep on the strip: a hard hit.
        f.damage = 100;
        f.status = 'crashed-terrain';
        return f.status;
      }
    }

    // --- Terrain and water ---
    const ground = env.groundHeightAt(f.pos.x, f.pos.z);
    if (f.pos.y <= ground + 1.2) {
      f.damage = 100;
      f.status = ground > 2 ? 'crashed-terrain' : 'crashed-water';
      return f.status;
    }
    if (f.pos.y < 1.2) {
      f.damage = 100;
      f.status = 'crashed-water';
      return f.status;
    }
    if (f.pos.y > 600) {
      f.pos.y = 600;
      f.pitch = Math.min(f.pitch, 0);
    }
    return f.status;
  };

  f.forward = function forward() {
    const cp = Math.cos(f.pitch);
    return new THREE.Vector3(Math.sin(f.heading) * cp, Math.sin(f.pitch), Math.cos(f.heading) * cp);
  };

  f.right = function right() {
    return new THREE.Vector3(-Math.cos(f.heading), 0, Math.sin(f.heading));
  };

  return f;
}
