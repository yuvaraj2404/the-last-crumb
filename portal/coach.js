// Teaches the first night by doing: one short line at a time, and the next one once it was done.
import { LOOT, F } from '../shared/config.js';
import { $ } from '../client/hud.js';

const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
// The walking keys sit in the same place on every keyboard but do not carry the same letters everywhere.
let letters = null;
navigator.keyboard?.getLayoutMap?.().then((map) => (letters = map), () => {});
const letter = (code) => (letters?.get(code) ?? code.slice(3)).toUpperCase();

/** Returns step(play), to be called for every new picture of the round. */
export function createCoach(touch) {
  const box = $('#coach');
  let at = -1, from = null, since = 0, home = 0;
  const say = (html) => {
    box.innerHTML = html;
    box.hidden = !html;
    box.classList.remove('new');
    void box.offsetWidth; // restarts the animation
    if (html) box.classList.add('new');
  };
  const key = (k) => `<kbd>${k}</kbd>`;
  const LINES = [
    () => (touch ? 'Left thumb walks. Right thumb looks around.' : `Walk with ${['KeyW', 'KeyA', 'KeyS', 'KeyD'].map((c) => key(letter(c))).join('')} and look with the mouse.`),
    () => 'Follow the sign to the nearest thing on your list.',
    () => (touch ? 'Tap <b>GRAB</b>.' : `Press ${key(letter('KeyE'))} to grab it.`),
    () => 'Drag it to a rat hole. The sign says <b>Home</b>.',
    () => 'Gus is awake now! <b>Walk</b> like the other rats and he will not notice you.',
    () => (touch ? 'Hold <b>RUN</b> to run away from him.' : `Hold ${key('Shift')} to run away from him.`),
    () => '',
  ];
  say('');
  return function step(play) {
    const { me, snap, round } = play;
    if (!snap || !round) return;
    const flags = snap.rat.get(round.eid)?.[4] ?? 0, now = performance.now(), delivered = snap.it.filter((i) => i[3] === 2).length;
    from ??= { x: me.x, z: me.z };
    const near = snap.it.some(([x, z, , state], i) => state === 1 && dist(me, { x, z }) < LOOT[round.loot[i]].r + 1.25);
    const done = [
      () => dist(me, from) > 1.6 || near,
      () => near || flags & F.CARRY,
      () => flags & F.CARRY,
      () => delivered > home,
      () => now - since > 6500,
      () => now - since > 5000,
      () => false,
    ];
    if (at < 0) (at = 0), say(LINES[0]()), (since = now);
    else if (delivered > home && at < 4) (at = 4), (home = delivered), say(LINES[4]()), (since = now);
    else if (at === 2 && !near && !(flags & F.CARRY)) (at = 1), say(LINES[1]());
    else if (at === 3 && !(flags & F.CARRY)) (at = near ? 2 : 1), say(LINES[at]());
    else if (done[at]()) (at += 1), say(LINES[at]()), (since = now);
  };
}
