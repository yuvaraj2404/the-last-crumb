// Music and effects from files (tools/sound/make.py), with the same controls as client/audio.js.
import SHEET from './sound/sound.json';

const LOUD = { sneak: 0.5, chase: 0.55, cake: 0.55, lobby: 0.45 };
const fetched = (name) => fetch(`sound/${name}.mp3`).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(`${name}: ${r.status}`))));
// Some sounds come in several takes: squeak0, squeak1 ...
const TAKES = {};
for (const name in SHEET.effects) (TAKES[name.replace(/\d$/, '')] ??= []).push(SHEET.effects[name]);

export function createAudio() {
  let ctx = null, master, music, effects = null, muted = false, mode = 'off', playing = null;
  const ear = { x: 0, z: 0, yaw: 0 }, quiet = new Set(), tracks = {};
  // Decoding needs no permission, so everything is ready when the first tap allows sound.
  const decoder = new OfflineAudioContext(2, 1, 44100), decode = async (name) => decoder.decodeAudioData(await fetched(name));

  const settle = () => {
    if (!ctx) return;
    master.gain.value = muted ? 0 : 0.9;
    quiet.size ? ctx.suspend() : ctx.resume();
  };

  async function start(name) {
    if (!ctx || playing?.name === name) return;
    playing?.stop();
    playing = null;
    if (name === 'off') return;
    const mine = (playing = { name, stop() {} });
    const buffer = await (tracks[name] ??= decode(name).catch(() => (delete tracks[name], null)));
    if (!buffer || playing !== mine) return;
    const s = ctx.createBufferSource(), g = ctx.createGain(), now = ctx.currentTime;
    Object.assign(s, { buffer, loop: true, loopStart: SHEET.wrap, loopEnd: SHEET.wrap + SHEET.loops[name] });
    g.gain.setValueAtTime(0, now);
    g.gain.linearRampToValueAtTime(LOUD[name], now + (name === 'chase' ? 0.15 : 0.6));
    s.connect(g).connect(music);
    s.start(0, SHEET.wrap);
    mine.stop = () => {
      g.gain.cancelScheduledValues(ctx.currentTime);
      g.gain.setTargetAtTime(0, ctx.currentTime, 0.18);
      s.stop(ctx.currentTime + 1);
    };
  }

  return {
    /** The effects belong to the first download, the music follows when it is needed. */
    load: () => decode('effects').then((b) => void (effects = b)),
    /** Browsers allow sound only from inside a tap or a key press. */
    unlock() {
      if (!ctx) {
        ctx = new AudioContext();
        master = ctx.createGain();
        music = ctx.createGain();
        music.connect(master);
        master.connect(ctx.destination);
      }
      settle();
      start(mode);
    },
    get mode() { return mode; },
    get muted() { return muted; },
    setMuted(b) {
      muted = b;
      settle();
    },
    /** why = 'ad', 'hidden', 'paused', 'portal': silent as long as one of them holds. */
    hush(why, on) {
      on ? quiet.add(why) : quiet.delete(why);
      settle();
    },
    listener: (x, z, yaw) => Object.assign(ear, { x, z, yaw }),
    play(name, x, z) {
      const takes = TAKES[name];
      if (!ctx || !effects || !takes || muted || ctx.state !== 'running') return;
      const s = ctx.createBufferSource(), g = ctx.createGain(), [at, secs] = takes[Math.floor(Math.random() * takes.length)];
      s.buffer = effects;
      s.playbackRate.value = name === 'step' || name === 'squeak' ? 0.94 + Math.random() * 0.12 : 1;
      if (x == null) s.connect(g).connect(master);
      else {
        const dx = x - ear.x, dz = z - ear.z, d = Math.hypot(dx, dz);
        if (d > 25) return;
        g.gain.value = 1 / (1 + (d / 4) ** 2);
        const pan = ctx.createStereoPanner();
        pan.pan.value = d < 0.3 ? 0 : ((-dx * Math.cos(ear.yaw) + dz * Math.sin(ear.yaw)) / d) * 0.8;
        s.connect(g).connect(pan).connect(master);
      }
      s.start(0, at, secs);
    },
    music(name) {
      if (name === mode) return;
      mode = name;
      start(name);
    },
  };
}
