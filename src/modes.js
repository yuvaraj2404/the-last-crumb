// The five ways to play. Every mode works on every map: it only uses the map's loot spots and rat holes.
// A mode may define: night(seconds, rats), items(game, rats), start(game), tick(game, dt, rats), act(game, rat) -> true when it used the button,
// lost(game, rat) when Gus gets a rat, home(game, item, hole, carriers), weight(game, item) = rats a thing needs, view(game, forGus) for the screen,
// aim(game, rat) = where a bot rat wants to go.
import { LOOT, GAMES, F, RAT, lootCount } from '../shared/config.js';
import { dist, pick, rand } from './bots.js';

const shuffle = (list) => list.map((v) => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map((p) => p[1]);
const steal = Object.keys(LOOT).filter((k) => k !== 'cake');
const nearest = (list, p) => list.reduce((b, i) => (!b || dist(p, i) < dist(p, b) ? i : b), null);
const round1 = (n) => Math.round(n * 10) / 10;

/** Loot spots that are not next door to a rat hole, or a quick rat would score at once. */
const fair = (game) => game.map.loot.filter((s) => game.map.homes.every((h) => dist(s, h) > 7));

/** Things for `count` spots; the first one always needs a friend when there are friends. */
function mixed(game, count) {
  const kinds = shuffle(steal), heavy = kinds.find((k) => LOOT[k].need > 1), spots = shuffle(fair(game));
  return shuffle([heavy, ...kinds.filter((k) => k !== heavy).slice(0, count - 1)]).map((kind, i) => game.makeItem(kind, spots[i]));
}
/** A loot spot far from everybody, so that new things have to be looked for. */
function farSpot(game, rats, gap = 6) {
  const free = fair(game).filter((s) => !game.items.some((i) => i.state !== 'home' && dist(i, s) < 1.5));
  return pick(free.filter((s) => rats.every((r) => dist(r, s) > gap)).concat(free.length ? [] : game.map.loot)) ?? pick(free);
}
/** What a helpful bot rat should fetch, and to which hole. */
const fetchLoot = (game, p, hole) => {
  if (p.carry) return { to: hole ?? nearest(game.map.homes, p), carry: true };
  const wanted = game.items.filter((i) => i.state === 'free' && !(i.kind === 'cake' && game.splat > 0));
  const item = nearest(wanted.filter((i) => i.carriers.length < i.need), p) ?? nearest(wanted, p);
  return item && { to: item, grab: item };
};

/** Things that were taken home turn up somewhere else a little later. */
function refill(game, dt, rats) {
  for (const i of game.items) {
    if (i.state !== 'home' || (i.back -= dt) > 0) continue;
    const { x, z } = farSpot(game, rats);
    Object.assign(i, { state: 'free', x, z, vx: 0, vz: 0, spin: 0, carriers: [] });
  }
}

export const RULES = {
  heist: {
    items(game, rats) {
      return [...mixed(game, lootCount(rats)), Object.assign(game.makeItem('cake', game.map.cake), { state: 'locked' })];
    },
    home(game, item) {
      if (item.kind === 'cake') return game.end('rats', 'cake');
      if (!game.items.every((i) => i.kind === 'cake' || i.state === 'home')) return;
      game.stage = 'cake';
      game.items.at(-1).state = 'free';
      game.event('cake', game.map.cake);
    },
    aim: (game, p) => fetchLoot(game, p),
  },

  feast: {
    items: (game, rats) => mixed(game, Math.min(7, 4 + Math.ceil(rats / 2))),
    start(game) {
      game.points = 0;
      game.target = GAMES.feast.target(game.rats().length, game.gus.pid ? 'human' : game.options.level);
    },
    home(game, item) {
      game.points += item.need;
      if (game.points >= game.target) return game.end('rats', 'feast');
      item.back = 3;
    },
    tick: refill,
    view: (game) => ({ points: game.points, target: game.target }),
    aim: (game, p) => fetchLoot(game, p),
  },

  hide: {
    night: (seconds, rats) => GAMES.hide.night(seconds, rats),
    items: () => [],
    start(game) {
      game.squeakIn = GAMES.hide.every(game.rats().length) + 4;
    },
    tick(game, dt, rats) {
      game.squeakIn -= dt;
      for (const p of rats) p.heardFor -= dt;
      if (game.squeakIn > 0) return;
      game.squeakIn = GAMES.hide.every(rats.length);
      const out = rats.filter((p) => p.state === 'free');
      for (const p of out) {
        p.heardFor = GAMES.hide.shown;
        game.event('squeak', p, { hunt: true });
      }
      const near = nearest(out, game.gus);
      if (near && !game.gus.target) Object.assign(game.gus, { goal: { x: near.x, z: near.z }, think: 0, pause: 0 });
    },
    sunrise(game) {
      const { out, need } = this.view(game);
      game.end(out >= need ? 'rats' : 'gus', 'hide');
    },
    view: (game) => ({ squeak: Math.ceil(game.squeakIn), out: game.rats().filter((p) => p.state !== 'caged').length, of: game.rats().length, need: GAMES.hide.need(game.rats().length) }),
    // Keep away from Gus, and stroll like everybody else.
    aim(game, p) {
      if (!p.spot || dist(p, p.spot) < 1.2 || dist(game.gus, p.spot) < 6) p.spot = pick(shuffle([...game.map.loot, ...game.map.spawns]).sort((a, b) => dist(game.gus, b) - dist(game.gus, a)).slice(0, 8));
      return { to: p.spot };
    },
  },

  crown: {
    items: () => [],
    start(game) {
      for (const p of game.rats()) p.held = 0;
      game.crown = { ...farSpot(game, game.rats(), 8), who: null, safe: 0 };
      game.target = GAMES.crown.target(game.rats().length);
    },
    tick(game, dt, rats) {
      const c = game.crown;
      c.safe -= dt;
      if (!c.who) {
        const p = rats.find((r) => r.state === 'free' && dist(r, c) < GAMES.crown.range);
        if (p) this.take(game, p);
        return;
      }
      if (c.who.state !== 'free' && c.who.state !== 'hidden') return this.drop(game, rats);
      c.x = c.who.x;
      c.z = c.who.z;
      if (game.time > 8) c.who.held += dt; // not while Gus is still asleep
      if (c.who.held >= game.target) game.end('rats', 'crown', c.who);
    },
    take(game, p) {
      Object.assign(game.crown, { who: p, safe: GAMES.crown.safe });
      game.event('crown', p, { name: p.name });
    },
    drop(game, rats) {
      Object.assign(game.crown, farSpot(game, rats, 5), { who: null });
      game.event('crownlost', game.crown);
    },
    act(game, p) {
      const c = game.crown;
      if (!c.who || c.who === p || c.safe > 0 || p.state !== 'free' || dist(p, c.who) > GAMES.crown.reach) return false;
      this.take(game, p);
      return true;
    },
    lost(game, p) {
      if (game.crown.who === p) this.drop(game, game.rats());
    },
    flags: (game, p) => (game.crown.who === p ? F.CROWN : 0),
    // Gus only learns the best time: the list would tell him which rats are players.
    view(game, forGus) {
      const held = game.rats().map((p) => [p.eid, Math.floor(p.held)]);
      return { x: round1(game.crown.x), z: round1(game.crown.z), who: game.crown.who?.eid ?? 0, target: game.target, ...(forGus ? { best: Math.max(0, ...held.map((h) => h[1])) } : { held }) };
    },
    aim(game, p) {
      const c = game.crown;
      if (c.who === p) return RULES.hide.aim(game, p);
      return { to: c, steal: c.who && c.safe <= 0 && dist(p, c.who) < GAMES.crown.reach };
    },
  },

  rivals: {
    items: (game, rats) => mixed(game, rats < 5 ? 4 : 6),
    start(game) {
      // Even teams: humans are split at random, a bot rat fills the gap.
      const people = shuffle(game.rats());
      people.forEach((p, i) => (p.team = i % 2));
      if (people.length % 2) game.addBot(1);
      const spots = [game.map.spawns, game.map.spawns].map((_, team) => around(game, game.map.homes[team]));
      for (const p of game.rats()) Object.assign(p, spots[p.team].pop() ?? {});
      game.tally = [0, 0];
      game.target = GAMES.rivals.target(game.rats().length);
    },
    tick: refill,
    weight: (game, item) => Math.min(item.need, Math.ceil(game.rats().length / 2)),
    home(game, item, hole) {
      const team = game.map.homes.indexOf(hole);
      item.back = 6;
      game.tally[team]++;
      if (game.tally[team] >= game.target) game.end('rats', 'rivals', null, team);
    },
    view: (game) => ({ tally: game.tally, need: game.target }),
    aim: (game, p) => fetchLoot(game, p, game.map.homes[p.team]),
  },
};

/** Free places for a team near its own hole. */
function around(game, hole) {
  const out = [];
  for (let i = 0; i < 200 && out.length < 4; i++) {
    const a = rand(0, 6.28), d = rand(0.8, 4), x = hole.x + Math.sin(a) * d, z = hole.z + Math.cos(a) * d;
    if (game.map.isFree(x, z, RAT.r) && game.map.roomAt({ x, z }) === game.map.roomAt(hole) && out.every((o) => dist(o, { x, z }) > 0.7)) out.push({ x, z });
  }
  return out;
}
