// Every sound is synthesised here, so there is nothing to download.
const TRACKS = {
  sneak: { len: 0.31, bass: [110, 0, 0, 131, 0, 0, 147, 0, 110, 0, 0, 165, 0, 147, 131, 0], lead: [0, 0, 440, 0, 0, 0, 0, 523, 0, 0, 659, 0, 0, 587, 0, 0] },
  chase: { len: 0.165, hat: true, bass: [110, 110, 220, 110, 131, 131, 262, 131, 147, 147, 294, 147, 165, 165, 330, 165], lead: [440, 0, 523, 0, 440, 0, 659, 0, 587, 0, 523, 0, 494, 0, 415, 0] },
  cake: { len: 0.19, hat: true, bass: [131, 0, 196, 0, 131, 0, 196, 0, 175, 0, 262, 0, 196, 0, 247, 0], lead: [523, 587, 659, 0, 784, 0, 659, 0, 698, 0, 880, 0, 784, 698, 587, 0] },
};

export function createAudio() {
  let ctx, master, musicBus, hiss, muted = false, mode = 'off', step = 0, next = 0;
  const ear = { x: 0, z: 0, yaw: 0 };

  function envelope(out, at, dur, vol) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(vol, at + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    g.connect(out);
    return g;
  }
  function tone(out, { type = 'sine', f0, f1 = f0, t = 0, at = ctx.currentTime + t, dur = 0.1, vol = 0.3 }) {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f0, at);
    o.frequency.exponentialRampToValueAtTime(f1, at + dur);
    o.connect(envelope(out, at, dur, vol));
    o.start(at);
    o.stop(at + dur + 0.02);
  }
  function noise(out, { type = 'lowpass', f0, f1 = f0, q = 1, t = 0, at = ctx.currentTime + t, dur = 0.1, vol = 0.3 }) {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter();
    s.buffer = hiss;
    f.type = type;
    f.Q.value = q;
    f.frequency.setValueAtTime(f0, at);
    f.frequency.exponentialRampToValueAtTime(f1, at + dur);
    s.connect(f).connect(envelope(out, at, dur, vol));
    s.start(at, Math.random() * 0.3);
    s.stop(at + dur + 0.02);
  }
  const tune = (o, notes, gap, dur, type = 'triangle', vol = 0.25) => notes.forEach((f, i) => f && tone(o, { type, f0: f, t: i * gap, dur, vol }));

  const SOUNDS = {
    squeak(o) {
      const k = 0.85 + Math.random() * 0.3;
      tone(o, { f0: 1800 * k, f1: 3200 * k, dur: 0.08, vol: 0.22 });
      tone(o, { f0: 2700 * k, f1: 2000 * k, t: 0.1, dur: 0.09, vol: 0.22 });
    },
    grumble(o) {
      [130, 105, 118].forEach((f, i) => tone(o, { type: 'sawtooth', f0: f, f1: f * 0.8, t: i * 0.13, dur: 0.13, vol: 0.18 }));
    },
    step: (o) => noise(o, { type: 'highpass', f0: 2500 + Math.random() * 1000, dur: 0.03, vol: 0.09 + Math.random() * 0.05 }),
    thud(o) {
      tone(o, { f0: 90, f1: 45, dur: 0.14, vol: 0.6 });
      noise(o, { f0: 300, dur: 0.07, vol: 0.3 });
    },
    swing: (o) => noise(o, { type: 'bandpass', f0: 400, f1: 1700, dur: 0.24, vol: 0.6 }),
    whack(o) {
      noise(o, { f0: 3000, dur: 0.08, vol: 0.7 });
      tone(o, { type: 'square', f0: 220, f1: 70, dur: 0.18, vol: 0.25 });
    },
    slip(o) {
      tone(o, { f0: 1400, f1: 250, dur: 0.6, vol: 0.22 });
      tone(o, { f0: 90, f1: 40, t: 0.6, dur: 0.2, vol: 0.7 });
    },
    grab: (o) => tone(o, { f0: 300, f1: 620, dur: 0.08 }),
    drop: (o) => tone(o, { f0: 400, f1: 170, dur: 0.1 }),
    tunnel(o) {
      tone(o, { f0: 200, f1: 900, dur: 0.25, vol: 0.25 });
      noise(o, { f0: 800, dur: 0.25, vol: 0.15 });
    },
    deliver: (o) => tune(o, [523, 659, 784, 1047], 0.09, 0.22),
    caught(o) {
      [520, 811, 1193, 1702].forEach((f) => tone(o, { type: 'triangle', f0: f, dur: 0.6, vol: 0.14 }));
      noise(o, { type: 'highpass', f0: 2000, dur: 0.06, vol: 0.4 });
    },
    free(o) {
      tone(o, { type: 'square', f0: 700, f1: 1200, dur: 0.1, vol: 0.08 });
      tune(o, [0, 659, 988], 0.13, 0.25);
    },
    splat: (o) => noise(o, { f0: 900, f1: 180, dur: 0.4, vol: 0.9 }),
    cake: (o) => [523, 523, 523, 698, 880, 1047].forEach((f, i) => tone(o, { type: 'triangle', f0: f, t: [0, 0.12, 0.24, 0.36, 0.54, 0.72][i], dur: 0.28, vol: 0.3 })),
    win: (o) => tune(o, [523, 659, 784, 1047, 784, 1047, 1319, 1568], 0.13, 0.26),
    lose: (o) => tune(o, [440, 415, 392, 349, 220], 0.25, 0.34),
    whistle(o) {
      for (const t of [0, 0.22]) tone(o, { f0: 2300, f1: 2500, t, dur: t ? 0.5 : 0.18, vol: 0.3 }), tone(o, { f0: 2360, f1: 2580, t, dur: t ? 0.5 : 0.18, vol: 0.2 });
    },
    crumb: (o) => tune(o, [988, 1319, 1976], 0.06, 0.14, 'sine', 0.25),
    power: (o) => tune(o, [440, 554, 659, 880, 1109], 0.045, 0.12, 'square', 0.08),
    poof: (o) => noise(o, { f0: 1200, f1: 300, dur: 0.25, vol: 0.4 }),
    bump: (o) => tone(o, { f0: 130, f1: 60, dur: 0.14, vol: 0.45 }),
    knock: (o) => tone(o, { f0: 210, f1: 120, dur: 0.06, vol: 0.25 }),
    clink: (o) => [2350, 3420, 5100].forEach((f, i) => tone(o, { f0: f * (0.96 + Math.random() * 0.08), dur: 0.22 - i * 0.05, vol: 0.1 })),
    clang: (o) => [870, 1420, 2210, 3170].forEach((f, i) => tone(o, { type: 'triangle', f0: f * (0.97 + Math.random() * 0.06), dur: 0.4 - i * 0.07, vol: 0.09 })),
    ring(o) {
      for (const at of [0, 0.75]) for (let i = 0; i < 12; i++) tone(o, { type: 'triangle', f0: i % 2 ? 1480 : 1870, t: at + i * 0.045, dur: 0.09, vol: 0.22 });
    },
    pickup: (o) => noise(o, { f0: 1800, dur: 0.05, vol: 0.5 }),
    hangup(o) {
      noise(o, { f0: 700, dur: 0.09, vol: 0.7 });
      tone(o, { type: 'triangle', f0: 1480, dur: 0.35, vol: 0.12 });
    },
    tray: (o) => [0, 0.1, 0.18, 0.33, 0.5].forEach((t, i) => (tone(o, { type: 'triangle', f0: 870 + i * 230, t, dur: 0.35, vol: 0.3 }), noise(o, { type: 'highpass', f0: 2400, t, dur: 0.07, vol: 0.4 }))),
    pulled: (o) => tune(o, [659, 523, 659, 880], 0.07, 0.16, 'triangle', 0.22),
    tick: (o) => tone(o, { f0: 1000, dur: 0.05, vol: 0.15 }),
  };

  function schedule() {
    if (!ctx || mode === 'off' || ctx.state !== 'running') return;
    if (next < ctx.currentTime) next = ctx.currentTime + 0.05; // tab was asleep
    const t = TRACKS[mode];
    for (; next < ctx.currentTime + 0.2; next += t.len, step = (step + 1) % 16) {
      if (t.bass[step]) tone(musicBus, { type: 'triangle', f0: t.bass[step], at: next, dur: 0.2, vol: 0.9 });
      if (t.lead[step]) tone(musicBus, { type: 'triangle', f0: t.lead[step], at: next, dur: 0.18, vol: 0.45 });
      if (t.hat && step % 2 === 0) noise(musicBus, { type: 'highpass', f0: 7000, at: next, dur: 0.03, vol: 0.25 });
    }
  }

  return {
    unlock() {
      if (ctx) return void ctx.resume();
      const Ctx = window.AudioContext ?? window.webkitAudioContext;
      if (!Ctx) return;
      ctx = new Ctx();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.7;
      master.connect(ctx.createDynamicsCompressor()).connect(ctx.destination);
      musicBus = ctx.createGain();
      musicBus.gain.value = 0.14;
      musicBus.connect(master);
      hiss = ctx.createBuffer(1, ctx.sampleRate * 1.5, ctx.sampleRate);
      const d = hiss.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      setInterval(schedule, 60);
    },
    get mode() {
      return mode;
    },
    get muted() {
      return muted;
    },
    setMuted(b) {
      muted = b;
      if (ctx) master.gain.value = b ? 0 : 0.7;
    },
    listener: (x, z, yaw) => Object.assign(ear, { x, z, yaw }),
    play(name, x, z) {
      if (!ctx || muted || ctx.state !== 'running' || !SOUNDS[name]) return;
      const g = ctx.createGain();
      if (x == null) g.connect(master);
      else {
        const dx = x - ear.x, dz = z - ear.z, d = Math.hypot(dx, dz);
        if (d > 25) return;
        g.gain.value = 1 / (1 + (d / 4) ** 2);
        const pan = ctx.createStereoPanner();
        pan.pan.value = d < 0.3 ? 0 : ((-dx * Math.cos(ear.yaw) + dz * Math.sin(ear.yaw)) / d) * 0.8;
        g.connect(pan).connect(master);
      }
      SOUNDS[name](g);
    },
    music(m) {
      if (m !== mode) (mode = m), (step = 0);
    },
  };
}
