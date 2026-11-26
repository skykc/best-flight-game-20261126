// MERIDIAN SKIES — the DOM HUD. Big, short English labels, high contrast,
// readable when the screenshot is shrunk to ~300 px.
//   Top centre: mission banner (name + progress + timer + dots).
//   Top left: mission panel. Top right: SCORE + TIME.
//   Bottom left: THROTTLE / FUEL / DAMAGE bars.
//   Bottom centre: ALTITUDE / AIRSPEED / HEADING boxes.
//   Bottom right: big speed readout. Centre: stall warning + toasts.

import { formatTime, knots, feet, degrees } from './config.js';

function el(id) {
  return document.getElementById(id);
}

function setBar(fillId, valId, pct, good) {
  const fill = el(fillId);
  const val = el(valId);
  if (!fill || !val) return;
  fill.style.width = `${Math.max(0, Math.min(100, pct))}%`;
  fill.style.background = good ? '#3ddc84' : pct < 25 ? '#ff5252' : '#ffb52e';
  val.textContent = `${Math.round(pct)}%`;
}

export function createHud(callbacks) {
  let toastTimer = null;
  let updateTimer = 0;

  // Mission cards on the menu.
  document.querySelectorAll('.mission-card').forEach((card) => {
    card.addEventListener('click', () => {
      document.querySelectorAll('.mission-card').forEach((c) => c.classList.remove('selected'));
      card.classList.add('selected');
      callbacks.onSelectMission(card.dataset.mission);
    });
  });
  el('start-btn').addEventListener('click', () => callbacks.onStart());
  el('again-btn').addEventListener('click', () => callbacks.onAgain());
  el('menu-btn').addEventListener('click', () => callbacks.onMenu());
  el('retry-btn').addEventListener('click', () => callbacks.onRetry());
  el('f-menu-btn').addEventListener('click', () => callbacks.onMenu());
  el('btn-camera').addEventListener('click', () => callbacks.onCamera());
  el('btn-mute').addEventListener('click', () => callbacks.onMute());
  el('btn-pause').addEventListener('click', () => callbacks.onPause());

  function setDots(total, done) {
    const dots = el('banner-dots');
    if (!dots) return;
    dots.innerHTML = '';
    for (let i = 0; i < total; i++) {
      const d = document.createElement('span');
      d.className = 'dot' + (i < done ? ' on' : '');
      dots.appendChild(d);
    }
  }

  return {
    selectMission(id) {
      document.querySelectorAll('.mission-card').forEach((c) => {
        c.classList.toggle('selected', c.dataset.mission === id);
      });
    },
    showMenu() {
      el('menu').classList.remove('hidden');
      el('complete').classList.add('hidden');
      el('failed').classList.add('hidden');
      el('hud').classList.add('hidden');
      el('paused').classList.add('hidden');
    },
    hideMenu() {
      el('menu').classList.add('hidden');
      el('hud').classList.remove('hidden');
    },
    showComplete(m) {
      el('c-rank').textContent = m.finalRank;
      el('c-rank').className = `rank rank-${m.finalRank.toLowerCase()}`;
      el('c-score').textContent = m.finalScore.toLocaleString('en-US');
      el('c-mission').textContent = m.def.name;
      el('c-stats').innerHTML =
        `TIME <b>${formatTime(m.time)}</b> &nbsp;•&nbsp; ` +
        `TIME BONUS <b>+${m.timeBonus.toLocaleString('en-US')}</b> &nbsp;•&nbsp; ` +
        `FUEL BONUS <b>+${m.fuelBonus.toLocaleString('en-US')}</b>`;
      el('complete').classList.remove('hidden');
      el('hud').classList.add('hidden');
      el('cockpit').classList.add('hidden');
    },
    showFailed(reason) {
      el('f-reason').textContent = reason;
      el('failed').classList.remove('hidden');
      el('hud').classList.add('hidden');
      el('cockpit').classList.add('hidden');
    },
    hideOverlays() {
      el('complete').classList.add('hidden');
      el('failed').classList.add('hidden');
    },
    showPaused(show) {
      el('paused').classList.toggle('hidden', !show);
    },
    setCockpit(on) {
      el('cockpit').classList.toggle('hidden', !on);
    },
    setMute(muted) {
      el('btn-mute').textContent = muted ? 'SOUND OFF' : 'SOUND ON';
    },
    setCameraLabel(label) {
      el('btn-camera').textContent = label;
    },
    toast(text) {
      const t = el('toast');
      t.textContent = text;
      t.classList.add('show');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => t.classList.remove('show'), 2400);
    },
    // Called every frame; the DOM itself is refreshed at ~10 Hz.
    update(dt, state) {
      updateTimer -= dt;
      if (updateTimer > 0) return;
      updateTimer = 0.1;
      const { mission, flight, camera } = state;
      if (!mission || !flight) return;

      el('banner-title').textContent = mission.def.name;
      el('banner-sub').textContent = mission.bannerSub();
      setDots(mission.total, mission.def.id === 'land' ? mission.stage : mission.passed);

      el('pl-mission').textContent = mission.def.name;
      el('pl-instruction').textContent = mission.def.instruction;
      el('pl-progress').textContent = mission.progressText();
      el('pl-next').textContent = mission.nextLabel();

      el('pr-score').textContent = mission.score.toLocaleString('en-US');
      el('pr-time').textContent = formatTime(mission.time);

      setBar('bar-thr-fill', 'bar-thr-val', flight.throttle * 100, true);
      setBar('bar-fuel-fill', 'bar-fuel-val', flight.fuel, flight.fuel > 25);
      setBar('bar-dmg-fill', 'bar-dmg-val', 100 - flight.damage, flight.damage < 25);

      el('g-alt').textContent = feet(flight.pos.y).toLocaleString('en-US');
      el('g-spd').textContent = String(knots(flight.speed));
      el('g-hdg').textContent = String(degrees(flight.heading)).padStart(3, '0');
      el('speed-num').textContent = String(knots(flight.speed));

      const warn = el('warn');
      const showWarn = flight.stalled || (flight.speed < 33 && flight.pos.y > 5);
      warn.classList.toggle('show', showWarn);
      warn.textContent = flight.stalled ? '⚠ STALL — NOSE DOWN, ADD POWER' : '⚠ LOW SPEED';

      // Cockpit gauges mirror the centre boxes.
      el('c-alt').textContent = feet(flight.pos.y).toLocaleString('en-US');
      el('c-spd').textContent = String(knots(flight.speed));
      el('c-hdg').textContent = String(degrees(flight.heading)).padStart(3, '0');
      // Attitude indicator: the ball rolls against the bank and slides with pitch.
      const attBall = el('att-ball');
      if (attBall) {
        const bankDeg = flight.bank * 57.2958;
        const pitchPx = Math.max(-24, Math.min(24, flight.pitch * 57.2958 * 0.9));
        attBall.style.transform = `rotate(${-bankDeg}deg) translateY(${pitchPx}px)`;
      }
      el('cockpit').classList.toggle('hidden', camera !== 'cockpit');
    },
  };
}
