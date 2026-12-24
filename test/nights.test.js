import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/game.js';
import { MAPS } from '../shared/maps.js';
import { LOOT, TICK, TWISTS } from '../shared/config.js';
import { NIGHTS, PLACES, ENDLESS, optionsFor, starsFor, goals, gusAt } from '../portal/nights.js';
import { playNight } from '../tools/balance.mjs';

const begin = (n, ease) => {
  const out = [], game = new Game((id, m) => out.push(m));
  game.join('me', 'Me', 'top');
  Object.assign(game.options, optionsFor(n, ease));
  game.message('me', { t: 'start' });
  return { game, out, me: game.players.get('me') };
};
const wait = (game, seconds) => {
  for (let t = 0; t < seconds && game.phase === 'play'; t += TICK) game.tick(TICK);
};

test('every night can be set up as it is written down', () => {
  assert.equal(NIGHTS.length, 24);
  NIGHTS.forEach((n, i) => {
    assert.equal(n.id, i);
    assert.ok(MAPS[n.map] && PLACES.includes(n.map), n.name);
    assert.ok(n.twist === null || TWISTS[n.twist], n.name);
    assert.ok((n.loot ?? []).every((k) => LOOT[k]), n.name);
    assert.equal(goals(n).length, 3);
    const { game } = begin(n);
    assert.equal(game.night, n.seconds, n.name);
    assert.equal(game.twist, n.twist, n.name);
    assert.equal(game.rats().length, 1 + n.cousins + (n.mode === 'rivals' ? 1 : 0), n.name);
    if (n.mode === 'heist') assert.deepEqual(game.items.map((x) => x.kind).sort(), [...n.loot, ...(n.cake ? ['cake'] : [])].sort(), n.name);
    if (n.target) assert.equal(game.target, n.target, n.name);
    for (const x of game.items.filter((k) => k.kind !== 'cake')) assert.ok(game.map.homes.every((h) => Math.hypot(h.x - x.x, h.z - x.z) > 7), `${n.name}: ${x.kind} lies next to a rat hole`);
  });
});

test('the first night waits for the player', () => {
  const { game } = begin(NIGHTS[0]);
  wait(game, 40);
  assert.ok(game.gus.stun > 0, 'Gus sleeps until the first thing is home');
  assert.ok(game.left > NIGHTS[0].seconds - 1, 'the clock waits for the first grab');
  Object.assign(game.items[0], { x: game.map.homes[0].x, z: game.map.homes[0].z });
  wait(game, 4);
  assert.ok(game.gus.stun <= 0, 'then he wakes up');
});

test('a list without a cake ends when everything is home', () => {
  const { game, out } = begin(NIGHTS[1]);
  for (const i of game.items) Object.assign(i, { x: game.map.homes[0].x, z: game.map.homes[0].z });
  wait(game, 1);
  const end = out.find((m) => m.t === 'end');
  assert.equal(end.why, 'list');
  assert.equal(end.won, true);
});

test('stars: finishing, speed and never being caught', () => {
  const end = { won: true, left: 80, team: null, stats: [{ role: 'rat', caught: 0 }] }, slow = { ...end, left: 10, stats: [{ role: 'rat', caught: 1 }] };
  assert.deepEqual(starsFor(NIGHTS[1], end), [true, true, true]);
  assert.deepEqual(starsFor(NIGHTS[1], slow), [true, false, false]);
  assert.deepEqual(starsFor(NIGHTS[1], { ...end, won: false }), [false, false, false]);
  const hide = NIGHTS.find((n) => n.mode === 'hide'), rivals = NIGHTS.find((n) => n.mode === 'rivals');
  assert.deepEqual(starsFor(hide, slow), [true, true, false]);
  assert.deepEqual(starsFor(rivals, { ...end, team: 1 }, { tally: [2, 3] }), [true, false, true]);
});

test('Gus gets better through the campaign, and sleepier after lost tries', () => {
  assert.ok(gusAt(0).chase < gusAt(0.5).chase && gusAt(0.5).chase < gusAt(1).chase);
  assert.ok(gusAt(0).react > gusAt(1).react);
  assert.deepEqual(gusAt(5), gusAt(1));
  const speed = async (ease) => {
    const { BOT } = await import('../shared/config.js');
    optionsFor(NIGHTS[23], ease);
    return BOT.night23.chase;
  };
  return Promise.all([speed(0), speed(0.6)]).then(([full, tired]) => assert.ok(tired < full));
});

test('the endless larder gives time for every delivery and never fills up', () => {
  const { game, out } = begin(ENDLESS), before = game.left;
  for (let i = 0; i < 12; i++) {
    const item = game.items.find((x) => x.state === 'free');
    Object.assign(item, { x: game.map.homes[0].x, z: game.map.homes[0].z });
    game.gus.stun = 9;
    wait(game, 0.5);
  }
  assert.equal(game.phase, 'play');
  assert.ok(game.points >= 12);
  assert.ok(game.left > before, 'time was added');
  game.left = 0.01;
  wait(game, 1);
  assert.equal(out.find((m) => m.t === 'end').why, 'sunrise');
});

test('bots can finish every kind of night and nobody leaves the map', () => {
  for (const mode of ['heist', 'feast', 'hide', 'crown', 'rivals']) {
    const n = NIGHTS.find((k) => k.mode === mode && !k.first);
    let won = false;
    for (let i = 0; i < 25 && !won; i++) {
      const r = playNight(n);
      assert.deepEqual(r.bad, [], n.name);
      assert.ok(r.end, `${n.name} never ended`);
      won = r.end.won;
    }
    assert.ok(won, `${n.name} was never won`);
  }
});
