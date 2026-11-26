// MERIDIAN SKIES — hud.js
// HUD DOM: angka BESAR yang terbaca dari jauh (ALT / SPD / HDG),
// throttle bar, fuel gauge, damage, kartu misi + progres stage,
// kompas strip, peringatan stall / low-fuel, banner tengah, skor.
// Panel gelap semi-transparan = kontras tinggi di langit senja.

import { knots, feet } from './physics.js';

export function createHud() {
  const el = (id) => document.getElementById(id);
  const els = {
    alt: el('hud-alt'), spd: el('hud-spd'), hdg: el('hud-hdg'),
    thrFill: el('hud-thr-fill'), thrVal: el('hud-thr-val'),
    fuelFill: el('hud-fuel-fill'), fuelVal: el('hud-fuel-val'),
    dmgFill: el('hud-dmg-fill'), dmgVal: el('hud-dmg-val'),
    missionName: el('hud-mission-name'), missionDesc: el('hud-mission-desc'),
    missionProg: el('hud-mission-prog'), missionTarget: el('hud-mission-target'),
    score: el('hud-score'), timer: el('hud-timer'), clock: el('hud-clock'),
    compass: el('hud-compass'), warn: el('hud-warn'),
    banner: el('hud-banner'), bannerSub: el('hud-banner-sub'),
    center: el('hud-center'), speedBig: el('hud-speed-big'),
    objective: el('hud-objective'), dist: el('hud-dist'),
  };
  let bannerTimer = 0;

  function showBanner(text, sub = '', seconds = 2.4) {
    els.banner.textContent = text;
    els.bannerSub.textContent = sub;
    els.center.classList.remove('hidden');
    bannerTimer = seconds;
  }
  function hideBanner() { els.center.classList.add('hidden'); }

  function compassStrip(headingDeg) {
    const pts = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
    let out = '';
    for (let d = -60; d <= 60; d += 15) {
      const h = ((Math.round(headingDeg + d) % 360) + 360) % 360;
      const label = h % 45 === 0 ? pts[Math.round(h / 45) % 8] : String(h).padStart(3, '0');
      const cls = d === 0 ? 'compass-now' : '';
      out += '<span class="' + cls + '">' + label + '</span>';
    }
    return out;
  }

  function fmtTime(t) {
    const m = Math.floor(t / 60), s = Math.floor(t % 60);
    return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
  }

  function update(s, mission, dt) {
    if (bannerTimer > 0) { bannerTimer -= dt; if (bannerTimer <= 0) hideBanner(); }
    const hdgDeg = ((Math.round(-s.heading * 180 / Math.PI) % 360) + 360) % 360;
    els.alt.textContent = feet(s.pos.y);
    els.spd.textContent = knots(s.speed);
    els.hdg.textContent = String(hdgDeg).padStart(3, '0');
    els.thrFill.style.width = Math.round(s.throttle * 100) + '%';
    els.thrVal.textContent = Math.round(s.throttle * 100) + '%';
    els.fuelFill.style.width = Math.round(s.fuel) + '%';
    els.fuelVal.textContent = Math.round(s.fuel) + '%';
    els.fuelFill.classList.toggle('low', s.fuel < 25);
    els.dmgFill.style.width = Math.round(s.damage) + '%';
    els.dmgVal.textContent = Math.round(s.damage) + '%';
    els.dmgFill.classList.toggle('bad', s.damage > 50);
    els.missionName.textContent = mission.def().short;
    els.missionDesc.textContent = mission.def().desc;
    els.missionProg.textContent = mission.progressText();
    const tgt = mission.nextTarget();
    if (mission.done && mission.result) {
      els.objective.textContent = '★ MISSION COMPLETE — RANK ' + mission.result.rank + '  •  ' + mission.result.total + ' PTS';
      els.missionTarget.textContent = '▸ SELESAI ✓';
    } else if (tgt) {
      const d = Math.hypot(s.pos.x - tgt.x, s.pos.y - tgt.y, s.pos.z - tgt.z);
      els.missionTarget.textContent = '▸ ' + tgt.label;
      els.dist.textContent = Math.round(d) + ' m';
      // Panah arah relatif: target di kiri / depan / kanan dari hidung pesawat.
      const bearing = Math.atan2(-(tgt.x - s.pos.x), -(tgt.z - s.pos.z));
      let rel = bearing - s.heading;
      while (rel > Math.PI) rel -= Math.PI * 2;
      while (rel < -Math.PI) rel += Math.PI * 2;
      const arrowHint = rel < -0.35 ? '◀◀ BELOK KIRI' : rel > 0.35 ? 'BELOK KANAN ▶▶'
        : Math.abs(rel) > Math.PI * 0.75 ? '▼ PUTAR BALIK' : '▲ LURUS';
      els.objective.textContent = 'TARGET: ' + tgt.label + ' — ' + Math.round(d) + ' m  •  ' + arrowHint;
    }
    els.score.textContent = String(mission.score).padStart(5, '0');
    els.timer.textContent = fmtTime(mission.time);
    els.compass.innerHTML = compassStrip(hdgDeg);
    els.speedBig.textContent = knots(s.speed);
    // Peringatan.
    const warns = [];
    if (s.stalled) warns.push('⚠ STALL! TURUNKAN HIDUNG — TAMBAH THROTTLE');
    if (s.fuel < 25 && s.fuel > 0) warns.push('⚠ LOW FUEL — LEWATI FUEL RING HIJAU');
    if (s.fuel <= 0) warns.push('⛽ FUEL HABIS — GLIDE KE RUNWAY!');
    if (s.damage > 60) warns.push('⚠ DAMAGE KRITIS — MENDARAT SEKARANG');
    if (s.pos.y < 40 && s.speed > 40 && !s.onGround) warns.push('⚠ TERRAIN — NAIK!');
    els.warn.textContent = warns.join('   •   ');
    els.warn.classList.toggle('hidden', warns.length === 0);
    // Jam permainan: golden hour 18:40.
    els.clock.textContent = '18:40';
  }

  function setTitleMode(show) {
    document.getElementById('hud').classList.toggle('title-mode', show);
  }

  return { update, showBanner, hideBanner, setTitleMode, fmtTime };
}
