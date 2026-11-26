// MERIDIAN SKIES — shared tuning and world layout.
// All distances in metres, speeds in m/s, angles in radians.
// The world is a bright golden-hour archipelago: the plane starts south and
// flies north (-Z) along a turquoise lagoon toward a chain of gold rings.

export const CONFIG = {
  maxSpeed: 88, // m/s at full throttle (~171 knots)
  stallSpeed: 26, // m/s — below this the wing stops lifting
  stallWarnSpeed: 33, // m/s — warning band above the stall
  maxBank: 0.62, // ~35 degrees of bank
  maxPitch: 0.38, // ~22 degrees of pitch
  throttleRate: 0.55, // throttle change per second
  fuelDrain: 0.22, // fuel percent per second at full throttle
  ringRadius: 14, // gold ring torus radius
  ringPass: 11, // pass if the plane comes within this of the ring centre
  tourRadius: 70, // fly within this of a landmark beacon to visit it
  parTime: { ring: 150, tour: 210, land: 180 }, // seconds, for the time bonus
  rank: {
    ring: { s: 11500, a: 9500, b: 7500 },
    tour: { s: 10500, a: 8800, b: 7000 },
    land: { s: 9500, a: 7800, b: 6000 },
  },
};

// Islands: name, centre (x, z), radius, height. The sea is y = 0.
export const ISLANDS = [
  { name: 'PALM COVE', x: -260, z: -420, r: 150, h: 26 },
  { name: 'TURTLE BAY', x: 320, z: -640, r: 170, h: 30 },
  { name: 'CORAL POINT', x: -320, z: -900, r: 140, h: 24 },
  { name: 'SUNSET ISLE', x: 380, z: -1080, r: 190, h: 34 },
  { name: 'LAGOON KEY', x: -180, z: -1300, r: 160, h: 28 },
  { name: 'HERON ROCK', x: 260, z: -1560, r: 150, h: 26 },
  { name: 'MERIDIAN ISLE', x: -40, z: -1750, r: 200, h: 30 },
  { name: 'AIRFIELD ISLE', x: 650, z: -700, r: 260, h: 22 },
  { name: 'WEST REEF', x: -650, z: -700, r: 180, h: 28 },
  { name: 'FAR ATOLL', x: 750, z: -1500, r: 200, h: 32 },
];

// Ring Run: 8 gold rings in a gentle S-curve north along the lagoon.
export const RINGS = [
  { x: 0, y: 120, z: -300 },
  { x: 60, y: 140, z: -520 },
  { x: -80, y: 110, z: -720 },
  { x: 40, y: 150, z: -950 },
  { x: 180, y: 130, z: -1150 },
  { x: 60, y: 160, z: -1380 },
  { x: -120, y: 120, z: -1580 },
  { x: 0, y: 140, z: -1800 },
];

// Island Tour: the five landmark islands, in visit order.
export const LANDMARKS = ['PALM COVE', 'TURTLE BAY', 'CORAL POINT', 'SUNSET ISLE', 'MERIDIAN ISLE'];

// Runway Landing: a strip on top of Airfield Isle, running east-west.
export const RUNWAY = { x: 650, z: -700, y: 24, length: 320, width: 26 };

// Where every mission starts: south of ring 1, facing north (-Z).
export const START = { x: 0, y: 130, z: -180, heading: Math.PI };

// Sun low in the north-west sky so the cover shot looks into the glow.
export const SUN = { x: -900, y: 430, z: -2800 };

export function formatTime(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export function knots(ms) {
  return Math.round(ms * 1.944);
}

export function feet(m) {
  return Math.round(m * 3.281);
}

export function degrees(rad) {
  return Math.round(((rad * 180) / Math.PI % 360 + 360) % 360);
}
