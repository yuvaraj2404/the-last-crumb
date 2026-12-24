// Lets bot rats play every campaign night: node tools/balance.mjs [rounds] [first night] [last night]
import { Game } from '../src/game.js';
import { TICK } from '../shared/config.js';
import { NIGHTS, optionsFor, starsFor } from '../portal/nights.js';

export function playNight(n, ease = 0) {
  let end = null, view = null;
  const game = new Game((id, m) => {
    if (m.t === 'end') end = m;
    if (m.t === 's') view = m.m;
  });
  game.join('me', 'Me', 'top');
  Object.assign(game.options, optionsFor(n, ease));
  game.message('me', { t: 'start' });
  const bad = [];
  for (let i = 0; i < 700 / TICK && game.phase === 'play'; i++) {
    for (const p of game.players.values()) game.moveBot(p, TICK);
    if (game.phase === 'play') game.tick(TICK);
    for (const o of [...game.rats(), ...game.npcs, ...game.items, game.gus]) {
      const { x0, x1, z0, z1 } = game.map.bounds;
      if (!Number.isFinite(o.x + o.z) || o.x < x0 || o.x > x1 || o.z < z0 || o.z > z1) bad.push(`${o.kind ?? o.name ?? 'someone'} left the map`);
    }
  }
  return { end, view, time: game.time, stars: end ? starsFor(n, end, view) : [], bad };
}

if (process.argv[1].endsWith('balance.mjs')) {
  const [rounds, from, to] = [+(process.argv[2] ?? 12), +(process.argv[3] ?? 1), +(process.argv[4] ?? 24)];
  for (const n of NIGHTS.slice(from - 1, to)) {
    const all = Array.from({ length: rounds }, () => playNight(n)), won = all.filter((r) => r.end?.won), mid = (l) => [...l].sort((a, b) => a - b)[l.length >> 1];
    const share = (k) => Math.round((all.filter((r) => r.stars[k]).length / rounds) * 100) + '%';
    const why = all.filter((r) => !r.end?.won).map((r) => r.end?.why ?? 'never ended').reduce((o, k) => ((o[k] = (o[k] ?? 0) + 1), o), {});
    console.log(String(n.id + 1).padStart(2), n.map.padEnd(7), n.mode.padEnd(7), n.name.padEnd(20), `won ${share(0)}`.padEnd(9), `star2 ${share(1)}`.padEnd(11), `star3 ${share(2)}`.padEnd(11), `time ${Math.round(mid(all.map((r) => r.time)))}s of ${n.seconds}`.padEnd(18), won.length ? `left when won ${Math.round(mid(won.map((r) => r.end.left)))}` : '', JSON.stringify(why), all.flatMap((r) => r.bad)[0] ?? '');
  }
}
