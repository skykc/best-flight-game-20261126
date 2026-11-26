// MERIDIAN SKIES — shots.js
// Mode ?shot=<nama>&seed=1 : men-stage adegan deterministik untuk
// screenshot (cover / cockpit / play / end). Dipanggil main.js sekali
// saat boot; setelah adegan siap, window.__shotReady = true.

export function applyShot(game, name) {
  const { flight, mission, camera } = game;
  const R = (x, y, z) => game.setFlight(x, y, z);

  if (name === 'cover') {
    // Mid-action: chase view, pesawat ~200 m di depan ring ke-4 —
    // ring terbingkai utuh dengan terrain golden-hour di bawahnya.
    mission.select(0);
    mission.debugSet(3, 750, 68);           // 3 ring lewat, skor 750
    R(-260, 225, -520);                      // di depan ring 4 (-180, 260, -700)
    flight.heading = -0.42; flight.pitch = 0.12; flight.roll = -0.2;
    flight.speed = 105; flight.throttle = 0.82; flight.fuel = 78;
    game.setState('flying');
    game.setCameraMode('chase');
    game.showBanner('RING 4 / 8', 'NEXT: RING 4 — 200 m', 999);
  } else if (name === 'cockpit') {
    // Kokpit: runway di depan (~140 m), instrumen menyala.
    // Pendekatan sedikit dari kanan supaya runway terlihat di kiri.
    mission.select(2);
    R(80, 110, 700);
    flight.heading = 0.22; flight.pitch = -0.12; flight.roll = 0.02;
    flight.speed = 70; flight.throttle = 0.55; flight.fuel = 64;
    game.setState('flying');
    game.setCameraMode('cockpit');
    game.showBanner('', '', 0);
  } else if (name === 'play') {
    // Misi lain: landing approach ke runway 09 dari ketinggian —
    // pendekatan sedikit dari kanan supaya runway terlihat di kiri pesawat.
    mission.select(2);
    R(90, 120, 820);
    flight.heading = 0.19; flight.pitch = -0.12; flight.roll = -0.06;
    flight.speed = 68; flight.throttle = 0.45; flight.fuel = 58;
    game.setState('flying');
    game.setCameraMode('chase');
    game.showBanner('FINAL APPROACH', 'RUNWAY 09 — 240 m  •  SINK RATE OK', 999);
  } else if (name === 'end') {
    // Mission complete: skor + peringkat di layar.
    mission.select(0);
    mission.debugSet(8, 2000, 132);
    mission.debugFinish('S');
    R(60, 160, 100);
    flight.heading = -0.5; flight.pitch = 0.05; flight.roll = 0.15;
    flight.speed = 95; flight.throttle = 0.7; flight.fuel = 41;
    game.setState('complete');
    game.setCameraMode('chase');
    game.showBanner('★ MISSION COMPLETE ★', 'RANK S  •  SCORE 2,650  •  TIME 02:12', 999);
  } else {
    return false;
  }
  game.refreshMissionMeshes();
  return true;
}

export function shotNames() { return ['cover', 'cockpit', 'play', 'end']; }
