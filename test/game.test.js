import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../shared/config.js';
import { isFree, blocked, sees, move, WALL_BOXES } from '../shared/collide.js';
import { Game } from '../src/game.js';
import { nextStep, dist } from '../src/bots.js';

const DT = C.TICK;

/** Lets a test hold the controls directly instead of sending messages. */
const handsOn = (p) => (p.heard = Infinity);

function room(n, options = {}) {
  const inbox = new Map();
  const game = new Game((id, m) => (inbox.get(id) ?? inbox.set(id, []).get(id)).push(structuredClone(m)));
  for (let i = 0; i < n; i++) game.join('p' + i, 'P' + i, 'top');
  Object.assign(game.options, options);
  game.message('p0', { t: 'start' });
  return { game, inbox, last: (id, t) => inbox.get(id).findLast((m) => m.t === t) };
}

const run = (game, seconds, each) => {
  for (let t = 0; t < seconds && game.phase === 'play'; t += DT) each?.(t), game.tick(DT);
};

test('layout: every spot is standable and reachable', () => {
  const spots = [...C.LOOT_SPOTS, ...C.RAT_SPAWNS, ...C.CAGE_SPOTS, ...C.HOMES, C.CAKE_START, ...C.TUNNELS.flatMap((t) => [t.a, t.b])];
  for (const s of spots) assert(isFree(s.x, s.z, C.RAT.r), `blocked for rats: ${JSON.stringify(s)}`);
  for (const s of C.LOOT_SPOTS) assert(isFree(s.x, s.z, 0.6), `loot spot too tight: ${JSON.stringify(s)}`);
  assert(isFree(C.GUS_START.x, C.GUS_START.z, C.GUS.r, true));
  for (const s of [...C.LOOT_SPOTS, ...C.CAGE_SPOTS, ...C.HOMES]) {
    let p = { ...C.GUS_START };
    for (let i = 0; i < 60 && dist(p, s) > 1.6; i++) p = nextStep(p, s);
    assert(dist(p, s) <= 1.6, `Gus cannot reach ${JSON.stringify(s)}, stops at ${JSON.stringify(p)}`);
  }
});

test('collision: walls stop movement and sight, doors do not', () => {
  assert.equal(WALL_BOXES.length, 3 + 3 + 4 + 2 + 2);
  assert(move(-9, -5, 5, 0, 0.28).x < -8);
  assert(move(-9, -9, 3, 0, 0.28).x > -7);
  assert.equal(sees(-9, -5, -7, -5), false);
  assert.equal(sees(-9, -9, -7, -9), true);
  assert(blocked(0, 0, 1, 1) === 1);
  assert(isFree(-4, -10, 0.28) && !isFree(-4, -10, 0.45, true), 'rats fit under tables, Gus does not');
});

test('Gus never learns which rats are players', () => {
  const { game, inbox } = room(4);
  run(game, 3);
  const gus = [...game.players.values()].find((p) => p.role === 'gus');
  const rat = game.rats()[0];
  const secret = inbox.get(gus.id).filter((m) => m.t === 'round');
  assert(secret.length && secret.every((m) => m.friends === null && m.eid === undefined));
  assert(inbox.get(rat.id).findLast((m) => m.t === 'round').friends[rat.eid]);
});

test('Gus role rotates and small groups get the bot', () => {
  const { game } = room(3);
  const seen = new Set();
  for (let i = 0; i < 3; i++) {
    seen.add(game.gus.pid);
    game.end('rats', 'cake');
    game.message('p0', { t: 'start' });
  }
  assert.equal(seen.size, 3);
  assert.equal(room(2).game.gus.pid, null);
});

test('server caps speed and blocks walls', () => {
  const { game } = room(1);
  const p = game.players.get('p0');
  const x = p.x;
  game.message('p0', { t: 'm', x: -19, z: -13, yaw: 0, e: p.epoch, dx: 0, dz: 0 });
  assert(Math.abs(p.x - x) <= 1.01);
  game.message('p0', { t: 'm', x: NaN, z: 'x', yaw: null, e: p.epoch });
  assert(Number.isFinite(p.x) && Number.isFinite(p.yaw));
});

test('swing: hitting a player cages them, hitting an ordinary rat slips Gus, friends rescue', () => {
  const { game } = room(3);
  const gus = game.gus, [a, b] = game.rats();
  gus.stun = 0;
  game.npcs = [];
  Object.assign(gus, { x: 1, z: 7, yaw: 0 });
  Object.assign(a, { x: 1, z: 8.5 });
  Object.assign(b, { x: -15, z: 0 });
  game.message(gus.pid, { t: 'a' });
  assert.equal(a.state, 'flung');
  run(game, C.FLING.time / 2);
  assert(dist(a, gus) > 2.5, 'the broom sends the rat flying');
  run(game, C.FLING.time);
  assert.equal(a.state, 'caged');
  Object.assign(b, { x: game.cage.x + 1, z: game.cage.z });
  run(game, C.CAGE.rescueTime + 0.3);
  assert.equal(a.state, 'free');
  assert.equal(b.stats.rescues, 1);
  game.npcs = [{ eid: 999, npc: true, x: gus.x, z: gus.z + 1, yaw: 0, flags: 0, dazed: 0, run: 0, wait: 9 }];
  gus.cooldown = 0;
  game.message(gus.pid, { t: 'a' });
  assert(gus.stun > 2);
});

test('heist: loot home, then cake home, rats win; running with the cake topples it', () => {
  const { game, last } = room(1, { bot: true });
  game.gus.stun = 1e9;
  const p = game.players.get('p0');
  const haul = (item, run_ = false, seconds = 90) => {
    Object.assign(p, { x: item.x, z: item.z + 0.5 });
    game.message('p0', { t: 'a' });
    assert.equal(p.carry, item);
    run(game, seconds, () => {
      if (item.state !== 'free' || !p.carry) return;
      const to = nextStep(item, C.HOMES[0]), d = dist(item, to) || 1;
      game.message('p0', { t: 'm', x: 0, z: 0, yaw: 0, e: -1, run: run_, dx: (to.x - item.x) / d, dz: (to.z - item.z) / d });
    });
  };
  for (const item of game.items.slice(0, 3)) {
    game.left = 300;
    haul(item, false, 30);
    assert.equal(item.state, 'home', item.kind + ` stuck at ${item.x},${item.z}`);
  }
  assert.equal(game.stage, 'cake');
  const cake = game.items[3];
  haul(cake, true, 3);
  assert(game.splat > 0 && !p.carry, 'cake should topple');
  run(game, 3.2);
  haul(cake, false, 60);
  assert.equal(game.phase, 'end');
  assert.equal(last('p0', 'end').winner, 'rats');
});

test('sunrise and disconnects end cleanly', () => {
  const { game, last } = room(1, { bot: true });
  game.gus.stun = 1e9;
  run(game, C.ROUND_TIME + 1);
  assert.equal(last('p0', 'end').why, 'sunrise');
  const r = room(3);
  r.game.leave(r.game.gus.pid);
  assert.equal(r.game.gus.pid, null);
  run(r.game, 20);
  for (const id of [...r.game.players.keys()]) r.game.leave(id);
  assert.notEqual(r.game.phase, 'play');
});

test('power-ups: crumbs, loot rewards and every effect', () => {
  const { game, inbox } = room(3);
  const g = game.gus, [a] = game.rats(), gusMail = () => inbox.get(g.pid);
  g.stun = 1e9;
  run(game, 0.5);
  assert.equal(game.crumbs.length, C.CRUMBS.count);
  Object.assign(a, { x: game.crumbs[0].x, z: game.crumbs[0].z });
  run(game, 0.1);
  assert(a.power in C.POWERS);
  assert(!gusMail().some((m) => m.t === 'power' || m.k === 'crumb' || m.c?.length), 'crumbs stay secret from Gus');

  const use = (kind) => {
    a.power = kind;
    game.message(a.id, { t: 'u' });
    assert.equal(a.power, null);
    run(game, 0.1);
  };
  use('ghost');
  const lastSnap = (id) => inbox.get(id).findLast((m) => m.t === 's');
  assert(!lastSnap(g.pid).r.some((r) => r[0] === a.eid));
  assert(lastSnap(a.id).r.some((r) => r[0] === a.eid && r[4] & C.F.GHOST));
  assert(!game.targets().includes(a));
  run(game, C.POWERS.ghost.time);
  assert(lastSnap(g.pid).r.some((r) => r[0] === a.eid));

  const count = game.npcs.length;
  use('decoy');
  assert.equal(game.npcs.length, count + 1);
  run(game, C.POWERS.decoy.time + 5);
  assert.equal(game.npcs.length, count);

  use('zoom');
  assert(lastSnap(g.pid).r.every((r) => r[4] <= C.PUBLIC_FLAGS));
  g.stun = 0;
  Object.assign(a, { x: g.x + 0.3, z: g.z });
  use('butter');
  assert(g.stun > 1 && !game.butter.length);

  const item = game.items[0], before = { x: item.x, z: item.z };
  Object.assign(item, { x: 1, z: 9, need: 3, r: 0.5 });
  Object.assign(a, { x: 1, z: 9.8, power: null });
  game.message(a.id, { t: 'a' });
  a.fx.mighty = 10;
  handsOn(a);
  a.dx = 1;
  const x0 = item.x;
  run(game, 2);
  assert(item.x - x0 > C.DRAG.speed * 1.3, 'mighty rat pulls alone, once it is moving');
  Object.assign(item, { x: C.HOMES[0].x - 0.5, z: C.HOMES[0].z });
  run(game, 0.1);
  assert.equal(item.state, 'home');
  assert(a.power in C.POWERS, 'delivering loot gives a power-up');
});

test('whistle freezes ordinary rats only, twists change, caged rats can pick the lock', () => {
  const { game } = room(3);
  const g = game.gus, [a] = game.rats();
  assert.equal(game.twist, null, 'first round is plain');
  g.stun = 0;
  game.whistleIn = 0;
  game.message(g.pid, { t: 'u' });
  run(game, C.WHISTLE.warn + 0.1);
  const before = game.npcs.map((n) => [n.x, n.z]);
  handsOn(a);
  a.dx = 1;
  run(game, 1);
  assert.deepEqual(game.npcs.map((n) => [n.x, n.z]), before);
  assert(a.spotted);
  run(game, 4);
  assert.notDeepEqual(game.npcs.map((n) => [n.x, n.z]), before);

  g.stun = 1e9;
  game.capture(a);
  let secs = 0;
  while (a.state === 'caged' && secs < 60) run(game, DT, () => game.message(a.id, { t: 'a' })), (secs += DT);
  assert(secs > 15 && secs < 30, `picking the lock took ${secs}`);

  const twists = [];
  for (let i = 0; i < 6; i++) {
    game.end('rats', 'cake');
    game.message('p0', { t: 'start' });
    twists.push(game.twist);
  }
  assert(twists.every((t, i) => t in C.TWISTS && t !== twists[i - 1]));
});

test('nobody is caught through a wall, by the bot or a player', () => {
  const { game } = room(3);
  const g = game.gus, [a] = game.rats();
  game.npcs = [];
  Object.assign(g, { stun: 0, x: -8.8, z: -5, yaw: Math.PI / 2 });
  Object.assign(a, { x: -7.4, z: -5 });
  game.message(g.pid, { t: 'a' });
  assert.equal(a.state, 'free');
});

test('one or two rats get spare lives, three do not', () => {
  const { game } = room(2);
  game.gus.stun = 1e9;
  const [a, b] = game.rats();
  game.capture(a);
  game.capture(b);
  assert.equal(game.phase, 'play');
  run(game, C.CAGE.soloEscape + 0.5);
  assert(a.state === 'free' && b.state === 'free');
  game.capture(a);
  game.capture(b);
  assert.equal(game.phase, 'end');
  const big = room(3, { bot: true }).game;
  for (const r of big.rats()) big.capture(r);
  assert.equal(big.phase, 'end');
});

test('physics: loot has weight, slides on, turns with the pull; the cake survives a walk but not a gallop', () => {
  const { game } = room(1, { bot: true });
  game.gus.stun = 1e9;
  game.npcs = [];
  const p = game.players.get('p0');
  handsOn(p);
  const grab = (item, dx, dz) => {
    Object.assign(p, { x: item.x + dx, z: item.z + dz, state: 'free', carry: null });
    game.message('p0', { t: 'a' });
    assert.equal(p.carry, item);
  };
  const setUp = (kind) => {
    const item = Object.assign(game.items[0], { kind, ...C.LOOT[kind], x: 1, z: 1.5, yaw: 0, vx: 0, vz: 0, spin: 0 });
    game.items[1].state = game.items[2].state = 'home';
    return item;
  };
  // Heavy loot gets going more slowly, but both arrive at a steady speed.
  const speedAfter = (kind, t) => {
    const item = setUp(kind);
    grab(item, 0, -0.6);
    p.dx = 0; p.dz = -1;
    run(game, t);
    const v = Math.hypot(item.vx, item.vz);
    game.message('p0', { t: 'a' });
    return v;
  };
  assert(speedAfter('ring', 0.15) > speedAfter('bust', 0.15) * 1.5);
  // Let go: it slides on a little and stops.
  const item = setUp('ring');
  grab(item, 0, -0.6);
  run(game, 0.6);
  game.message('p0', { t: 'a' });
  const z = item.z;
  run(game, 1);
  assert(z - item.z > 0.05 && z - item.z < 1 && Math.hypot(item.vx, item.vz) === 0);
  // Pulled from the side it swings round to follow the rat.
  setUp('clock');
  grab(item, 0.9, 0);
  p.dx = 0; p.dz = -1;
  run(game, 1.2);
  assert(Math.abs(item.yaw) > 0.5, `turned ${item.yaw}`);
  game.message('p0', { t: 'a' });

  item.state = 'home';
  const cake = game.items.at(-1);
  const ride = (rushing, t) => {
    Object.assign(cake, { state: 'free', x: 2, z: -5, vx: 0, vz: 0 });
    game.sway = { x: 0, z: 0, vx: 0, vz: 0 };
    game.splat = 0;
    grab(cake, 0, 1);
    p.dx = 0; p.dz = 1; p.run = rushing;
    let worst = 0;
    run(game, t, () => (worst = Math.max(worst, Math.hypot(game.sway.x, game.sway.z))));
    const fell = game.splat > 0;
    if (p.carry) game.message('p0', { t: 'a' });
    return { fell, worst };
  };
  const calm = ride(false, 2.5);
  assert(!calm.fell && calm.worst > 0.02, `walking sways ${calm.worst}`);
  assert(!ride(true, 0.5).fell, 'a short dash is fine');
  assert(ride(true, 4).fell, 'galloping topples it');
});

test('grabbing: no leaps, pushing stays straight, nothing passes through tables, walls or rats', () => {
  const { game } = room(2, { bot: true });
  game.gus.stun = 1e9;
  game.npcs = [];
  const [p, q] = ['p0', 'p1'].map((id) => game.players.get(id));
  const hold = (r, item, dx, dz) => {
    Object.assign(r, { x: item.x + dx, z: item.z + dz, dx: 0, dz: 0, run: false, state: 'free', carry: null });
    game.message(r.id, { t: 'a' });
    assert.equal(r.carry, item);
  };
  const put = (kind, x, z) => {
    for (const r of [p, q]) if (r.carry) game.letGo(r);
    game.items.forEach((i) => (i.state = 'home'));
    return Object.assign(game.items[0], { tall: false, kind, ...C.LOOT[kind], state: 'free', x, z, yaw: 0, vx: 0, vz: 0, spin: 0 });
  };
  const pull = (dx, dz, t, each, who = [p]) => run(game, t, () => (who.forEach((r) => Object.assign(r, { dx, dz, heard: game.time })), each?.()));
  const gap = (item) => Math.hypot(p.x - item.x, p.z - item.z);

  // Grabbed from the edge of its reach, the rat walks up to the thing instead of appearing beside it.
  let item = put('gateau', 2, 0), last = null, leap = 0;
  hold(p, item, 0, -1.8);
  last = { x: p.x, z: p.z };
  pull(0, 0, 1, () => ((leap = Math.max(leap, Math.hypot(p.x - last.x, p.z - last.z))), (last = { x: p.x, z: p.z })));
  assert(leap < 0.3, `leapt ${leap}`);
  assert(Math.abs(gap(item) - item.r - 0.3) < 0.05, 'ends up holding on');

  // Pushed from behind, slightly off centre: it goes straight and the rat stays behind it.
  item = put('gateau', 2, -8);
  hold(p, item, 0.25, -0.85);
  pull(0, 1, 2.5);
  assert(p.z < item.z - 0.7, `rat is at ${p.z - item.z} from it`);
  assert(item.z > -7 && Math.abs(item.x - 2) < 0.3, `went to ${item.x}, ${item.z}`);

  // A tall bust has to go round a table; a gateau fits underneath.
  const table = C.PROPS.find((t) => t.kind === 'table'), nearest = (kind) => {
    const i = put(kind, table.x, table.z + 2.6);
    let near = 9;
    hold(p, i, 0, -(i.r + 0.3));
    pull(0, -1, 7, () => (near = Math.min(near, Math.hypot(i.x - table.x, i.z - table.z))));
    return near;
  };
  assert(nearest('bust') > table.r, 'bust stays out');
  assert(nearest('gateau') < 0.5, 'gateau slides under');

  // Between the wall and the loot there is still room for a rat.
  item = put('bust', 5, 2);
  hold(p, item, 0, 0.85);
  pull(0, 1, 2);
  assert(gap(item) > item.r + 0.15, `squeezed to ${gap(item)}`);

  // Heavy things stop soon after everybody stops pulling.
  item = put('bust', 2, 2);
  hold(p, item, 0, -0.85);
  pull(0, -1, 2);
  const z = item.z;
  pull(0, 0, 1.5);
  assert(z - item.z < 0.5, `slid ${z - item.z}`);

  // Rats on both sides of the cake still get it through a door.
  item = put('cake', 1, 1.5);
  hold(p, item, 1.25, 0);
  hold(q, item, -1.25, 0);
  pull(0, 1, 5, null, [p, q]);
  assert(item.z > 5, `cake stuck at ${item.z}`);
});

test('a short dropout keeps your seat, a long one frees it, and secrets stay secret', () => {
  const { game, inbox, last } = room(3);
  const gus = game.gus.pid, rat = game.rats()[0];
  game.away(gus);
  game.gus.stun = 0;
  run(game, 5);
  assert.equal(game.gus.pid, gus);
  game.join(gus, 'Back', 'top');
  assert.equal(game.players.get(gus).role, 'gus');
  assert.equal(last(gus, 'round').role, 'gus');
  game.away(rat.id);
  run(game, C.GRACE + 1);
  assert(!game.players.has(rat.id));
  for (const id of game.players.keys()) for (const m of inbox.get(id)) assert(!/"p[012]"/.test(JSON.stringify(m)), 'player keys never leave the server');
});

test('a silent player lets go of the controls', () => {
  const { game } = room(1, { bot: true });
  game.gus.stun = 1e9;
  const p = game.players.get('p0');
  game.message('p0', { t: 'm', x: 0, z: 0, yaw: 0, e: -1, run: true, dx: 1, dz: 0 });
  run(game, 0.3);
  assert.equal(p.dx, 1);
  run(game, 1);
  assert.equal(p.dx, 0);
});

test('loot can go to either rat hole', () => {
  for (const home of C.HOMES) {
    const { game } = room(1, { bot: true });
    game.gus.stun = 1e9;
    Object.assign(game.items[0], { x: home.x, z: home.z });
    run(game, 0.1);
    assert.equal(game.items[0].state, 'home');
  }
});

test('every hat, stolen thing and power-up has a model', async () => {
  const fs = await import('node:fs');
  const names = new Set(['items', 'props'].flatMap((f) => {
    const glb = fs.readFileSync(new URL(`../public/models/${f}.glb`, import.meta.url));
    return JSON.parse(glb.subarray(20, 20 + glb.readUInt32LE(12))).nodes.map((n) => n.name);
  }));
  const want = [...C.HATS.map((h) => 'hat_' + h), ...Object.keys(C.LOOT).filter((k) => k !== 'cake'), ...Object.keys(C.POWERS), 'cake_cart', 'cake_tower', 'cage', 'broom', 'crumbcake'];
  assert.deepEqual(want.filter((n) => !names.has(n)), []);
});
