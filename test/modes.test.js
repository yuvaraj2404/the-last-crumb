import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/game.js';
import { MAPS } from '../shared/maps.js';
import { GAMES, TICK, F, PUBLIC_FLAGS, LOOT } from '../shared/config.js';
import { playRound } from '../tools/simulate.mjs';

function room(n, options, twist) {
  const inbox = new Map(), game = new Game((id, m) => (inbox.get(id) ?? inbox.set(id, []).get(id)).push(structuredClone(m)));
  for (let i = 0; i < n; i++) game.join('p' + i, 'P' + i, 'top');
  Object.assign(game.options, options);
  if (twist) game.rounds = 1;
  game.message('p0', { t: 'start' });
  return { game, inbox, last: (id, t) => inbox.get(id).findLast((m) => m.t === t), p: (i) => game.players.get('p' + i) };
}
const run = (game, seconds, each) => {
  for (let t = 0; t < seconds && game.phase === 'play'; t += TICK) each?.(), game.tick(TICK);
};
const calm = (game) => ((game.gus.stun = 1e9), (game.npcs = []));

for (const mode of Object.keys(GAMES)) {
  test(`${mode} can be played to the end on every map`, () => {
    for (const map of Object.keys(MAPS)) for (const rats of [1, 3]) {
      const r = playRound({ map, mode, rats, level: 'easy', twist: rats === 3 });
      assert(r.winner, `${mode} on ${map} with ${rats} never ended`);
      assert.deepEqual(r.bad, [], `${mode} on ${map}`);
      assert(r.time > 15, `${mode} on ${map} was over after ${r.time} s`);
    }
  });
}

test('the host picks map and game; nonsense and guests are ignored', () => {
  const { game, p } = room(2, {});
  game.phase = 'end';
  game.message('p0', { t: 'opt', map: 'castle', mode: 'crown' });
  assert.deepEqual([game.options.map, game.options.mode], ['castle', 'crown']);
  game.message('p1', { t: 'opt', map: 'wharf' });
  game.message('p0', { t: 'opt', map: '__proto__', mode: 'toString' });
  assert.deepEqual([game.options.map, game.options.mode], ['castle', 'crown']);
  game.message('p0', { t: 'start' });
  assert.equal(game.map.id, 'castle');
  assert(p(0).role);
});

test('the round waits for a guest who still loads the map, but not forever', () => {
  const { game, last } = room(2, {});
  game.phase = 'end';
  game.message('p1', { t: 'busy', v: true });
  game.message('p0', { t: 'start' });
  assert.equal(game.phase, 'end');
  assert.deepEqual(last('p0', 'wait').names, ['P1']);
  game.message('p1', { t: 'busy', v: false });
  assert.equal(game.phase, 'play');
  game.phase = 'end';
  game.message('p1', { t: 'busy', v: true });
  game.message('p0', { t: 'start' });
  for (let t = 0; t < 26; t += TICK) game.tick(TICK);
  assert.equal(game.phase, 'play');
});

test('feast: heavy loot is worth more and everything comes back', () => {
  const { game, p, last } = room(1, { mode: 'feast', map: 'works' });
  calm(game);
  const item = game.items.find((i) => i.need > 1), home = game.map.homes[0];
  Object.assign(item, { x: home.x, z: home.z });
  game.tick(TICK);
  assert.equal(game.points, item.need);
  assert.equal(item.state, 'home');
  run(game, 3.5);
  assert.equal(item.state, 'free');
  assert(Math.hypot(item.x - p(0).x, item.z - p(0).z) > 3);
  assert.equal(last('p0', 's').m.points, item.need);
  game.points = game.target - 1;
  Object.assign(item, { x: home.x, z: home.z });
  game.tick(TICK);
  assert.equal(last('p0', 'end').winner, 'rats');
});

test('hide: everybody squeaks, half the family must be free at sunrise', () => {
  const { game, inbox, p, last } = room(3, { mode: 'hide', map: 'garden', bot: true });
  calm(game);
  assert.equal(game.items.length, 0);
  run(game, GAMES.hide.every(3) + 5);
  assert.equal(inbox.get('p0').filter((m) => m.t === 'ev' && m.k === 'squeak' && m.hunt).length, 3);
  assert(p(0).spotted, 'Gus knows where a squeaking rat is');
  game.capture(p(0));
  game.left = 0.01;
  game.tick(TICK);
  assert.deepEqual([last('p0', 'end').winner, last('p0', 'end').why], ['rats', 'hide']);
  game.message('p0', { t: 'start' });
  calm(game);
  game.capture(p(0));
  game.capture(p(1));
  game.left = 0.01;
  game.tick(TICK);
  assert.deepEqual([last('p0', 'end').winner, last('p0', 'end').why], ['gus', 'hide']);
});

test('crown: pick up, steal, lose; Gus sees the king but not who else is a player', () => {
  const { game, p, last, inbox } = room(4, { mode: 'crown', map: 'wharf' });
  calm(game);
  const rats = game.rats(), [a, b] = rats, gus = [...game.players.values()].find((q) => q.role === 'gus');
  rats.forEach((r, i) => Object.assign(r, { x: game.map.spawns[i].x, z: game.map.spawns[i].z }));
  Object.assign(a, { x: game.crown.x, z: game.crown.z });
  game.tick(TICK);
  assert.equal(game.crown.who, a);
  game.tick(TICK);
  assert(last(gus.id, 's').r.find((r) => r[0] === a.eid)[4] & F.CROWN);
  const view = last(gus.id, 's').m;
  assert.equal(view.held, undefined);
  assert(!last(gus.id, 's').r.some((r) => r[4] & ~PUBLIC_FLAGS));
  assert(!JSON.stringify(inbox.get(gus.id).filter((m) => m.t === 'round')).includes('"friends":{'));
  Object.assign(b, { x: a.x + 0.8, z: a.z });
  game.message(b.id, { t: 'a' });
  assert.equal(game.crown.who, a, 'safe right after taking it');
  run(game, GAMES.crown.safe + 0.2);
  game.message(b.id, { t: 'a' });
  assert.equal(game.crown.who, b);
  game.rules.lost(game, b);
  assert.equal(game.crown.who, null);
  Object.assign(a, { x: game.crown.x, z: game.crown.z, held: game.target - 0.1 });
  game.time = 20;
  run(game, 0.5);
  const end = last(a.id, 'end');
  assert.equal(end.champion, a.name);
  assert(end.won && !last(b.id, 'end').won && !last(gus.id, 'end').won);
  void p;
});

test('rivals: even teams with a bot cousin, loot counts for the hole, a family wins together', () => {
  const { game, last, p } = room(1, { mode: 'rivals', map: 'castle' });
  assert.equal(game.rats().length, 2);
  assert.equal(game.bots.size, 1);
  assert.notEqual(game.rats()[0].team, game.rats()[1].team);
  assert.equal(last('p0', 'lobby').players.length, 1, 'cousins are not listed in the lobby');
  calm(game);
  const me = p(0), home = game.map.homes[me.team], item = game.items[0];
  game.tally[me.team] = game.target - 1;
  Object.assign(item, { x: home.x, z: home.z, state: 'free' });
  game.tick(TICK);
  assert(last('p0', 'end').won);
  assert.equal(last('p0', 'end').team, me.team);
  // Everybody leaves: the cousin must not keep the room alive.
  game.message('p0', { t: 'start' });
  game.leave('p0');
  assert.equal(game.phase, 'lobby');
});

test('every map has models and stored light for computers and phones', async () => {
  const { existsSync } = await import('node:fs');
  for (const id of Object.keys(MAPS)) for (const f of [`${id}.glb`, `phone/${id}.glb`, id === 'hotel' ? 'light.webp' : `${id}-light.webp`]) assert(existsSync(`public/models/${f}`), f);
  assert(LOOT);
});
