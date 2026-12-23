// Plays whole rounds with rats that steer themselves: node tools/simulate.mjs [rounds] [level] [rats,rats] [mode,mode]
import { Game } from '../src/game.js';
import { MAPS } from '../shared/maps.js';
import { GAMES, TICK } from '../shared/config.js';

export function playRound({ map, mode, rats = 1, level = 'normal', twist = false }) {
  const game = new Game(() => {});
  let end = null;
  const real = game.end.bind(game);
  game.end = (winner, why, ...more) => ((end = { winner, why, left: game.left, time: game.time }), real(winner, why, ...more));
  for (let i = 0; i < rats; i++) game.join('p' + i, 'P' + i, 'top');
  Object.assign(game.options, { bot: true, level, map, mode });
  if (twist) game.rounds = 1;
  game.message('p0', { t: 'start' });
  const bad = [];
  for (let i = 0; i < 400 / TICK && game.phase === 'play'; i++) {
    for (const p of game.players.values()) game.moveBot(p, TICK);
    if (game.phase === 'play') game.tick(TICK);
    for (const o of [...game.rats(), ...game.npcs, ...game.items, game.gus]) {
      const { x0, x1, z0, z1 } = game.map.bounds;
      if (!Number.isFinite(o.x + o.z) || o.x < x0 || o.x > x1 || o.z < z0 || o.z > z1) bad.push(`${o.kind ?? o.name ?? 'someone'} left the map at ${o.x}, ${o.z}`);
    }
  }
  return { ...end, view: game.rules.view?.(game), bad, game };
}

if (process.argv[1].endsWith('simulate.mjs')) {
  const rounds = +(process.argv[2] ?? 6), level = process.argv[3] ?? 'normal', sizes = (process.argv[4] ?? '1,4').split(',').map(Number);
  for (const mode of process.argv[5]?.split(',') ?? Object.keys(GAMES)) for (const n of sizes) {
    const row = Object.keys(MAPS).map((map) => {
      const all = Array.from({ length: rounds }, () => playRound({ map, mode, rats: n, level }));
      const won = all.filter((r) => r.winner === 'rats').length, t = all.reduce((s, r) => s + r.time, 0) / rounds, bad = all.flatMap((r) => r.bad);
      if (bad.length) console.log('  !!', map, mode, bad[0]);
      return `${map} ${Math.round((won / rounds) * 100)}% ${Math.round(t)}s`.padEnd(18);
    });
    console.log(`${mode.padEnd(7)} ${n} rats  ${row.join(' ')}`);
  }
}
