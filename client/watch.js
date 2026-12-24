// Watches a room without playing in it: draws what the rules say and points the camera at whatever matters.
import { LOOT, F } from '../shared/config.js';
import { blocked } from '../shared/collide.js';

const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const mix = (a, b, t) => a + (b - a) * t;
const mixAngle = (a, b, t) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t;
const DELAY = 150; // how far in the past everybody is drawn, ms

export function createWatch({ map, view, audio, hud }) {
  let round = null, snaps = [], offset = null, wish = 'auto', shot = null, until = 0, cut = true;
  const cam = { x: 0, y: 2, z: 0, tx: 0, ty: 1.6, tz: 0 };
  const latest = () => snaps.at(-1);

  function onSnap(m) {
    const lead = m.T - performance.now();
    if (snaps.length && m.T < latest().T) snaps = []; // a new night
    offset = offset === null || lead > offset || !snaps.length ? lead : offset + (lead - offset) * 0.02;
    m.rat = new Map(m.r.map((r) => [r[0], r]));
    snaps.push(m);
    if (snaps.length > 30) snaps.shift();
  }

  function sample() {
    const t = performance.now() + offset - DELAY;
    let i = snaps.length - 1;
    while (i > 0 && snaps[i].T > t) i--;
    const a = snaps[i], b = snaps[Math.min(i + 1, snaps.length - 1)], k = b.T > a.T ? Math.max(0, Math.min(1, (t - a.T) / (b.T - a.T))) : 0;
    return {
      rats: b.r.map((r) => {
        const o = a.rat.get(r[0]) ?? r, jump = Math.hypot(r[1] - o[1], r[2] - o[2]) > 1.5, j = jump ? 1 : k;
        const f = round.friends[r[0]];
        return { eid: r[0], x: mix(o[1], r[1], j), z: mix(o[2], r[2], j), yaw: mixAngle(o[3], r[3], j), flags: r[4], hat: f?.hat, name: f?.name };
      }),
      items: b.it.map((r, j) => ({ x: mix(a.it[j][0], r[0], k), z: mix(a.it[j][1], r[1], k), yaw: mixAngle(a.it[j][2], r[2], k), state: r[3], carriers: r[4] })),
      gus: { x: mix(a.g[0], b.g[0], k), z: mix(a.g[1], b.g[1], k), yaw: mixAngle(a.g[2], b.g[2], k), stun: b.g[3], swing: b.g[4], phone: b.cl && b.cl.st !== 'idle' && b.cl.st !== 'ring' },
    };
  }

  // ---------- the camera ----------

  const solids = [...map.boxes, ...map.props.filter((p) => !p.low)];
  /** How far one can step back from p in a direction before a wall is in the way, up to `want` metres. */
  function room(p, a, want) {
    const { bounds: b } = map, dx = Math.sin(a) * want, dz = Math.cos(a) * want;
    let t = blocked(p.x, p.z, p.x + dx, p.z + dz, solids, 0.25);
    for (const [o, d, lo, hi] of [[p.x, dx, b.x0, b.x1], [p.z, dz, b.z0, b.z1]]) if (Math.abs(d) > 0.01) t = Math.min(t, ((d > 0 ? hi - 0.5 : lo + 0.5) - o) / d);
    return Math.max(0.1, t) * want;
  }
  /** The most open side among those we would like. */
  function side(p, sides, want) {
    return sides.map((a, i) => [room(p, a, want) - i * 0.45, a]).sort((a, b) => b[0] - a[0])[0][1];
  }

  /** Chooses who to look at. Returns where the camera stands and what it looks at. */
  function direct(now, s, t) {
    const { gus } = now, friends = now.rats.filter((r) => r.name && !(r.flags & F.HIDDEN)), busy = friends.filter((r) => r.flags & F.CARRY), state = s.cl?.st ?? 'idle';
    const leaving = state === 'spot';
    if (t > until || !shot || (leaving && shot.kind !== 'over') || (!leaving && shot.kind === 'over') || (shot.rat && !friends.some((r) => r.eid === shot.rat))) {
      const star = [...(busy.length ? busy : friends)].sort((a, b) => dist(a, gus) - dist(b, gus))[0];
      const old = shot;
      if (leaving && star && dist(star, gus) < 14) shot = { kind: 'over', rat: star.eid };
      else if (wish === 'rats' || (wish === 'auto' && star && (state === 'idle' ? shot?.kind !== 'rat' || gus.stun <= 0 : shot?.kind === 'gus' && busy.length))) shot = star ? { kind: 'rat', rat: star.eid } : { kind: 'gus' };
      else shot = { kind: 'gus' };
      const who = shot.kind === 'gus' ? gus : now.rats.find((r) => r.eid === shot.rat) ?? gus;
      shot.a = shot.kind === 'gus' ? side(gus, [0.5, -0.5, 0.95, -0.95, 1.5, -1.5, 2.4, -2.4, 3.1].map((d) => gus.yaw + d), 4.8) : side(who, [2.6, -2.6, 3.14, 2, -2, 1, -1].map((d) => who.yaw + d), 3);
      until = t + (shot.kind === 'gus' ? (state === 'idle' ? 6 : 13) : 6.5);
      if (old && (old.kind !== shot.kind || old.rat !== shot.rat)) cut = true;
    }
    if (shot.kind === 'gus') {
      const want = Math.max(room(gus, shot.a, 4.8), 1.2);
      if (want < 2.2) until = 0; // squeezed into a corner: look for a better side
      // Nobody wants to look at his back for long.
      shot.behind = Math.cos(shot.a - gus.yaw) < -0.2 ? (shot.behind ?? 0) + 1 : 0;
      if (shot.behind > 90 && wish !== 'rats') until = Math.min(until, t), (shot.behind = 0);
      return { x: gus.x + Math.sin(shot.a) * want, y: 2.35, z: gus.z + Math.cos(shot.a) * want, tx: gus.x, ty: 2.25, tz: gus.z };
    }
    const r = now.rats.find((q) => q.eid === shot.rat);
    if (shot.kind === 'over') {
      // Past the thief to the man with the broom.
      const a = Math.atan2(r.x - gus.x, r.z - gus.z), side = room(r, a + 0.6, 2.6) >= room(r, a - 0.6, 2.6) ? 0.6 : -0.6, back = room(r, a + side, 2.6);
      return { x: r.x + Math.sin(a + side) * back, y: 1.5, z: r.z + Math.cos(a + side) * back, tx: mix(r.x, gus.x, 0.6), ty: 1.45, tz: mix(r.z, gus.z, 0.6) };
    }
    const back = room(r, shot.a, 3);
    if (back < 1) until = 0;
    return { x: r.x + Math.sin(shot.a) * back, y: 1.25, z: r.z + Math.cos(shot.a) * back, tx: r.x, ty: 0.4, tz: r.z };
  }

  function aim(dt, to) {
    const k = cut ? 1 : 1 - Math.exp(-dt * 3), l = cut ? 1 : 1 - Math.exp(-dt * 5);
    cut = false;
    for (const c of ['x', 'y', 'z']) cam[c] = mix(cam[c], to[c], k);
    for (const c of ['tx', 'ty', 'tz']) cam[c] = mix(cam[c], to[c], l);
    // Gliding from one spot to the next may cut a corner; never through a wall.
    const p = map.resolve(cam.x, cam.z, 0.2, false);
    view.camera.position.set(p.x, cam.y, p.z);
    view.camera.lookAt(cam.tx, cam.ty, cam.tz);
    view.lens(innerWidth < 760 ? 80 : 52); // a phone shows the hotel through a small window
    audio.listener(cam.tx, cam.tz, Math.atan2(cam.tx - cam.x, cam.tz - cam.z));
  }

  const signs = (now, s) => [
    ...now.rats.filter((r) => r.name && !(r.flags & F.HIDDEN)).map((r) => ({ id: 'f' + r.eid, x: r.x, y: 0.62, z: r.z, text: r.name })),
    ...now.items.map((it, i) => ({ ...it, i })).filter((it) => it.state === 1 && it.carriers).map((it) => ({ id: 'i' + it.i, x: it.x, y: 1.25, z: it.z, icon: round.loot[it.i], text: LOOT[round.loot[it.i]].name })),
    ...(s.cl?.st === 'ring' ? [{ id: 'ring', x: s.cl.at[0], y: 2.3, z: s.cl.at[1], text: 'Ring ring!' }] : []),
  ];

  function draw(dt) {
    const s = latest(), now = sample(), g = now.gus;
    view.rats(dt, now.rats, (r) => audio.play('step', r.x, r.z));
    if (view.moveGus(dt, g, true)) audio.play('thud', g.x, g.z);
    view.telephone(s.cl?.at, s.cl?.st);
    view.items(dt, now.items, s.tl, s.sp, true);
    view.physics(dt, [...now.rats.filter((r) => !(r.flags & (F.HIDDEN | F.CAGED | F.FLUNG))).map((r) => ({ id: r.eid, x: r.x, z: r.z, r: 0.2 })), { id: 'gus', x: g.x, z: g.z, r: 0.42 }]);
    view.ground(s.c, s.b);
    aim(dt, direct(now, s, performance.now() / 1000));
    view.torch(g.x, 2.8, g.z, g.yaw, -0.28, true);
    view.world.update(dt, 1 - s.left / round.night, 0, { x: cam.tx, z: cam.tz });
    hud.time(s.left, round.night);
    hud.loot(s.it, round);
    hud.markers(signs(now, s), view.camera, -0.62);
  }

  const CONFETTI = [0xffd94a, 0xe23b57, 0x3fa9d8, 0x7cc24e, 0xffffff];
  function onEvent({ k, x, z, kind, gus, name }) {
    audio.play(k === 'squeak' && gus ? 'grumble' : k, x, z);
    if (k === 'whack') view.burst(x, 0.5, z, [0xffd94a, 0xffffff], 12, 2.6), view.kick(0.7, x, z);
    if (k === 'splat') view.burst(x, 1.2, z, [0xffffff, 0xf59ab5, 0xffe4ea], 60, 3.4, 0.05), view.kick(0.9, x, z), hud.toast('The cake is on the floor!');
    if (k === 'deliver') view.burst(x, 0.8, z, CONFETTI, 30, 3, 0.04, true), hud.toast(`The rats got the ${LOOT[kind].name}`);
    if (k === 'caught') hud.toast(`${name} was caught`);
    if (k === 'free') hud.toast('The cage is open!');
    if (k === 'cake') hud.toast('Now the wedding cake!');
    if (k === 'pulled') view.burst(x, 2.4, z, [0xffd94a, 0xffffff], 16, 2.2, 0.03);
    if (k === 'swing') view.debris.sweep(x, z, latest()?.g[2] ?? 0);
  }

  let last = performance.now();
  function frame(t) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.1, (t - last) / 1000);
    last = t;
    if (!view.ready) return;
    if (snaps.length && round) draw(dt);
    else view.tour(dt), view.world.update(dt, 0.35, 0, map.cake);
    view.render(dt);
  }
  requestAnimationFrame(frame);

  return {
    onMessage(m) {
      if (m.t === 'round') {
        const fresh = !round || round.loot.join() !== m.loot.join() || !snaps.length || latest().left < 2 || m.night !== round.night;
        round = m;
        if (fresh || round.over) (snaps = []), (offset = null), (shot = null), view.round({ ...m, role: 'rat' }), hud.reset(m);
      } else if (m.t === 's') onSnap(m);
      else if (m.t === 'ev' && round) onEvent(m);
      else if (m.t === 'end' && round) round.over = true;
    },
    look: (who) => ((wish = who), (until = 0), (shot = null)),
    get state() { return latest()?.cl; },
    get left() { return latest()?.left ?? 0; },
    get shot() { return shot?.kind; },
  };
}
