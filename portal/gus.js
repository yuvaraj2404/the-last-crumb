// Gus talks to himself. His lines tell what he is up to: heard from where he stands, and written above his head.
import LINES from './sound/gus.json';

const KINDS = {};
for (const k in LINES) (KINDS[k.replace(/\d+$/, '')] ??= []).push(k);
const URGENT = new Set(['catch', 'wrong', 'butter', 'cake', 'freeze']); // these cut him short

export function createGus(audio) {
  let until = 0, rest = 0, text = '', hunted = false, awake = false, whacked = -9, spotted = -9, mutter = 0;
  const last = {};

  function say(kind, gus, now) {
    if (!URGENT.has(kind) && now < rest) return;
    const list = KINDS[kind], fresh = list.filter((k) => k !== last[kind]), k = (fresh.length ? fresh : list)[Math.floor(Math.random() * (fresh.length || list.length))];
    last[kind] = k;
    const secs = LINES[k][1];
    text = LINES[k][2];
    until = now + Math.max(1.8, secs + 0.6);
    rest = until + 1;
    mutter = now + 16 + Math.random() * 14;
    audio.say(k, gus.x, gus.z);
  }

  return {
    /** Listens to everything the rules say and looks over Gus's shoulder. */
    hear(m, game) {
      const { gus, time } = game, me = game.rats()[0];
      if (m.t === 'ev') {
        if (m.k === 'whack') whacked = time;
        if (m.k === 'caught' && m.name === me.name) say('catch', gus, time);
        if (m.k === 'slip') say(time - whacked < 0.2 ? 'wrong' : 'butter', gus, time);
        if (m.k === 'cake') say('cake', gus, time);
        if (m.k === 'whistle') say('freeze', gus, time);
      }
      if (m.t !== 's' || gus.stun > 0) return;
      if (!awake) (awake = true), say('wake', gus, time);
      const now = gus.target === me.eid && me.state === 'free';
      if (now && !hunted && time - spotted > 6) (spotted = time), say('spot', gus, time);
      if (!now && hunted && me.state === 'free') say('lose', gus, time);
      hunted = now;
      if (!now && time > mutter && Math.hypot(gus.x - me.x, gus.z - me.z) < 13) say('mutter', gus, time);
    },
    /** What stands above his head right now. */
    line: (game) => (game && game.time < until ? text : ''),
  };
}
