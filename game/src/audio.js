// MERIDIAN SKIES — audio.js
// WebAudio sintetis — tanpa file audio sama sekali:
// deru mesin (oscillator + noise, pitch ikut throttle & kecepatan),
// bunyi ring (ding dua nada), alarm stall (sirene pendek),
// bunyi pendaratan & ledakan (noise burst).

export function createAudio() {
  let ctx = null, engineOsc = null, engineOsc2 = null, engineGain = null, noiseGain = null;
  let enabled = false;

  function ensure() {
    if (ctx) return;
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      engineGain = ctx.createGain(); engineGain.gain.value = 0;
      engineGain.connect(ctx.destination);
      engineOsc = ctx.createOscillator(); engineOsc.type = 'sawtooth'; engineOsc.frequency.value = 60;
      engineOsc2 = ctx.createOscillator(); engineOsc2.type = 'square'; engineOsc2.frequency.value = 30;
      const g2 = ctx.createGain(); g2.gain.value = 0.4;
      engineOsc.connect(engineGain); engineOsc2.connect(g2); g2.connect(engineGain);
      engineOsc.start(); engineOsc2.start();
      // Noise angin.
      const buf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      const noise = ctx.createBufferSource(); noise.buffer = buf; noise.loop = true;
      const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 500;
      noiseGain = ctx.createGain(); noiseGain.gain.value = 0;
      noise.connect(filter); filter.connect(noiseGain); noiseGain.connect(ctx.destination);
      noise.start();
      enabled = true;
    } catch (e) { enabled = false; }
  }

  function resume() { ensure(); if (ctx && ctx.state === 'suspended') ctx.resume(); }

  function update(throttle, speed, stalled) {
    if (!enabled || !ctx) return;
    const t = ctx.currentTime;
    engineGain.gain.setTargetAtTime(0.05 + throttle * 0.11, t, 0.1);
    engineOsc.frequency.setTargetAtTime(55 + throttle * 90 + speed * 0.35, t, 0.1);
    engineOsc2.frequency.setTargetAtTime(28 + throttle * 45, t, 0.1);
    noiseGain.gain.setTargetAtTime(Math.min(0.12, speed * 0.0009), t, 0.2);
  }

  function beep(freq, dur, type = 'sine', vol = 0.25, when = 0) {
    if (!enabled || !ctx) return;
    const t0 = ctx.currentTime + when;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    o.connect(g); g.connect(ctx.destination);
    o.start(t0); o.stop(t0 + dur + 0.05);
  }

  function ring() { beep(880, 0.25); beep(1318, 0.4, 'sine', 0.25, 0.12); }
  function checkpoint() { beep(660, 0.2); beep(990, 0.35, 'sine', 0.25, 0.1); }
  function alarm() { beep(520, 0.18, 'square', 0.12); beep(392, 0.18, 'square', 0.12, 0.2); }
  function landing() { beep(523, 0.3); beep(659, 0.3, 'sine', 0.25, 0.15); beep(784, 0.5, 'sine', 0.25, 0.3); }
  function crash() {
    if (!enabled || !ctx) return;
    const dur = 0.7, buf = ctx.createBuffer(1, ctx.sampleRate * dur, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
    const src = ctx.createBufferSource(); src.buffer = buf;
    const g = ctx.createGain(); g.gain.value = 0.5;
    src.connect(g); g.connect(ctx.destination); src.start();
    beep(90, 0.6, 'sawtooth', 0.3);
  }

  // Aktifkan audio pada interaksi pertama (kebijakan autoplay browser).
  window.addEventListener('pointerdown', resume, { once: true });
  window.addEventListener('keydown', resume, { once: true });

  return { ensure, resume, update, ring, checkpoint, alarm, landing, crash };
}
