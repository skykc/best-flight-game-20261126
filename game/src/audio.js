// MERIDIAN SKIES — all sound is synthesized with WebAudio. No audio files.
// Engine hum follows throttle, wind rush follows speed, and each game event
// has its own short synth cue. Everything is guarded: if the browser blocks
// audio, the game plays on silently.

export function createAudio() {
  let ctx = null;
  let master = null;
  let engineOscA = null;
  let engineOscB = null;
  let engineGain = null;
  let windGain = null;
  let windFilter = null;
  let muted = false;
  let stallTimer = 0;

  function ensure() {
    try {
      if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return false;
        ctx = new AC();
        master = ctx.createGain();
        master.gain.value = 0.5;
        master.connect(ctx.destination);

        // Engine: two detuned sawtooths through a lowpass.
        engineGain = ctx.createGain();
        engineGain.gain.value = 0;
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 420;
        engineOscA = ctx.createOscillator();
        engineOscA.type = 'sawtooth';
        engineOscA.frequency.value = 58;
        engineOscB = ctx.createOscillator();
        engineOscB.type = 'sawtooth';
        engineOscB.frequency.value = 87;
        engineOscA.connect(lp);
        engineOscB.connect(lp);
        lp.connect(engineGain);
        engineGain.connect(master);
        engineOscA.start();
        engineOscB.start();

        // Wind: looped noise through a bandpass whose gain follows speed.
        const len = ctx.sampleRate * 2;
        const buf = ctx.createBuffer(1, len, ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
        const noise = ctx.createBufferSource();
        noise.buffer = buf;
        noise.loop = true;
        windFilter = ctx.createBiquadFilter();
        windFilter.type = 'bandpass';
        windFilter.frequency.value = 900;
        windFilter.Q.value = 0.6;
        windGain = ctx.createGain();
        windGain.gain.value = 0;
        noise.connect(windFilter);
        windFilter.connect(windGain);
        windGain.connect(master);
        noise.start();
      }
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    } catch {
      return false;
    }
  }

  function tone(freq, dur, type, vol, when = 0, slideTo = null) {
    if (!ctx || muted) return;
    try {
      const t0 = ctx.currentTime + when;
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t0);
      g.gain.linearRampToValueAtTime(vol, t0 + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(g);
      g.connect(master);
      osc.start(t0);
      osc.stop(t0 + dur + 0.05);
    } catch {
      /* silent */
    }
  }

  return {
    unlock() {
      ensure();
    },
    setMuted(m) {
      muted = m;
      if (master && ctx) master.gain.value = m ? 0 : 0.5;
    },
    isMuted() {
      return muted;
    },
    // Called every frame while flying: throttle 0..1, speed 0..1 of max.
    updateEngine(throttle, speed01) {
      if (!ctx || muted) return;
      try {
        const t = ctx.currentTime;
        engineGain.gain.setTargetAtTime(0.02 + throttle * 0.075, t, 0.1);
        engineOscA.frequency.setTargetAtTime(52 + throttle * 70, t, 0.1);
        engineOscB.frequency.setTargetAtTime(78 + throttle * 105, t, 0.1);
        windGain.gain.setTargetAtTime(speed01 * speed01 * 0.09, t, 0.15);
        windFilter.frequency.setTargetAtTime(600 + speed01 * 1400, t, 0.2);
      } catch {
        /* silent */
      }
    },
    ring() {
      tone(880, 0.22, 'sine', 0.22);
      tone(1318, 0.34, 'sine', 0.2, 0.09);
      tone(1760, 0.4, 'sine', 0.12, 0.18);
    },
    landmark() {
      tone(523, 0.2, 'triangle', 0.22);
      tone(784, 0.3, 'triangle', 0.2, 0.1);
    },
    click() {
      tone(660, 0.07, 'square', 0.08);
    },
    // Two-beep stall warning, throttled to once per ~0.7 s by the caller loop.
    stall(dt) {
      stallTimer -= dt;
      if (stallTimer > 0) return;
      stallTimer = 0.7;
      tone(440, 0.16, 'square', 0.1);
      tone(440, 0.16, 'square', 0.1, 0.22);
    },
    touchdown() {
      tone(180, 0.3, 'sine', 0.3, 0, 70);
      tone(1046, 0.5, 'sine', 0.18, 0.12);
      tone(1568, 0.6, 'sine', 0.12, 0.24);
    },
    crash() {
      tone(220, 0.7, 'sawtooth', 0.22, 0, 55);
      tone(110, 0.9, 'square', 0.12, 0.05, 40);
    },
    fanfare() {
      const seq = [523, 659, 784, 1046];
      seq.forEach((f, i) => tone(f, 0.35, 'triangle', 0.2, i * 0.13));
      tone(1318, 0.7, 'triangle', 0.16, 0.55);
    },
  };
}
