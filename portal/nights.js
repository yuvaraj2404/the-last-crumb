// The one-player campaign: 24 nights in six places. Each night is one of the five games with its own list, clock and Gus.
import { RULES } from '../src/modes.js';
import { BOT, LOOT, TICK } from '../shared/config.js';
import { dist } from '../src/bots.js';

const shuffle = (list) => list.map((v) => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map((p) => p[1]);
const homeward = (map, p) => Math.min(...map.homes.map((h) => dist(p, h)));

// Gus at his sleepiest and at his best. A night picks a point in between with `gus`, 0 to 1.
const SLEEPY = { chase: 2.5, perRat: 0.2, sight: 7, hear: 2.5, react: 1.1, memory: 1.2, slip: 5, fooled: 2.4, whistle: 40 };
const AWAKE = { chase: 4.0, perRat: 0.45, sight: 14, hear: 7.5, react: 0.22, memory: 4, slip: 2.2, fooled: 0.5, whistle: 2 };
export const gusAt = (g) => Object.fromEntries(Object.keys(SLEEPY).map((k) => [k, SLEEPY[k] + (AWAKE[k] - SLEEPY[k]) * Math.max(0, Math.min(1, g))]));

export const PLACES = ['hotel', 'works', 'market', 'castle', 'wharf', 'garden'];

// loot = what is on the list, cake = the cake comes after it, near = share of the loot spots in use, closest to a rat hole first,
// quick = seconds left for the second star, cousins = bot rats who help.
export const NIGHTS = [
  { map: 'hotel', mode: 'heist', name: 'Something Borrowed', text: 'A wedding upstairs, and so much lying about.', first: true, loot: ['ring', 'croissant'], near: 0.5, seconds: 240, quick: 120, gus: 0 },
  { map: 'hotel', mode: 'heist', name: 'A Bite Before Bed', text: 'Bring three things to a rat hole before sunrise.', loot: ['croissant', 'goblet', 'ring'], near: 0.7, seconds: 180, quick: 75, gus: 0.05 },
  { map: 'hotel', mode: 'heist', name: 'The Wedding Cake', text: 'Two things first. Then the cake: walk it home, or it topples.', loot: ['ring', 'champagne'], cake: true, near: 0.7, seconds: 200, quick: 75, gus: 0.12 },
  { map: 'hotel', mode: 'feast', name: 'Midnight Snack', text: 'Loot never runs out tonight. Fill the larder.', count: 5, target: 7, seconds: 170, quick: 50, gus: 0.16 },

  { map: 'works', mode: 'heist', name: 'The Smell of Home', text: 'The cheese works again! Three things and a cake.', loot: ['croissant', 'clock', 'goblet'], cake: true, seconds: 210, quick: 70, gus: 0.2 },
  { map: 'works', mode: 'heist', name: 'Cousin Nibs', text: 'Heavy things need two rats. Your cousin helps.', loot: ['vase', 'champagne', 'clock'], cousins: 1, seconds: 190, quick: 60, gus: 0.24 },
  { map: 'works', mode: 'hide', name: 'Not a Squeak', text: 'Stay out of the cage until sunrise. Now and then you cannot help but squeak.', seconds: 60, every: 14, gus: 0.24 },
  { map: 'works', mode: 'feast', name: 'Fresh Wax', text: 'The floors are slippery. Fill the larder anyway.', twist: 'wax', count: 5, target: 9, seconds: 180, quick: 45, gus: 0.28 },

  { map: 'market', mode: 'heist', name: 'Market Day', text: 'Three things and a cake, out under the moon.', loot: ['goblet', 'gateau', 'ring'], cake: true, seconds: 210, quick: 60, gus: 0.32 },
  { map: 'market', mode: 'crown', name: 'King for a Night', text: 'Wear the crown for 25 seconds. Gus can see it too.', target: 25, seconds: 130, quick: 50, gus: 0.3 },
  { map: 'market', mode: 'feast', name: 'Crumb Party', text: 'Golden crumbs everywhere, and a larder to fill.', twist: 'crumbs', count: 6, target: 11, seconds: 180, quick: 45, gus: 0.38 },
  { map: 'market', mode: 'rivals', name: 'The Other Family', text: 'A rival rat wants the same loot. Three things in your own hole first.', target: 3, seconds: 180, spare: 1, gus: 0.34 },

  { map: 'castle', mode: 'heist', name: 'Lights Out', text: 'The candles are out. Gus has a torch.', twist: 'blackout', loot: ['clock', 'croissant', 'bust'], cake: true, seconds: 210, quick: 55, gus: 0.42 },
  { map: 'castle', mode: 'hide', name: 'Under the Tables', text: 'Seventy seconds. Do not get caged at the end.', seconds: 70, every: 12, gus: 0.42 },
  { map: 'castle', mode: 'crown', name: 'The Royal Crown', text: 'Thirty seconds as king, among twice as many rats.', twist: 'convention', target: 30, seconds: 140, quick: 45, gus: 0.44 },
  { map: 'castle', mode: 'heist', name: 'Cake for a King', text: 'Four things tonight, and then the cake.', loot: ['goblet', 'vase', 'ring', 'gateau'], cake: true, seconds: 230, quick: 50, gus: 0.48 },

  { map: 'wharf', mode: 'feast', name: 'Night Tide', text: 'Dark water, dark corners, a hungry family.', twist: 'blackout', count: 6, target: 12, seconds: 190, quick: 40, gus: 0.52 },
  { map: 'wharf', mode: 'heist', name: 'Smuggled Goods', text: 'All of it is heavy. Cousin Nibs came along.', loot: ['bust', 'vase', 'clock', 'champagne'], cousins: 1, seconds: 210, quick: 45, gus: 0.55 },
  { map: 'wharf', mode: 'rivals', name: 'Rival Smugglers', text: 'Four things in your own hole before they do it.', target: 4, seconds: 200, spare: 1, gus: 0.5 },
  { map: 'wharf', mode: 'heist', name: 'Slippery Dock', text: 'Wet planks and a tall cake. Easy now.', twist: 'wax', loot: ['gateau', 'croissant', 'clock'], cake: true, seconds: 220, quick: 50, gus: 0.6 },

  { map: 'garden', mode: 'hide', name: 'The Glass House', text: 'Eighty seconds in a crowd of rats. Walk like them.', twist: 'convention', seconds: 80, every: 11, gus: 0.62 },
  { map: 'garden', mode: 'feast', name: 'Frost Feast', text: 'The biggest larder yet.', count: 7, target: 14, seconds: 200, quick: 35, gus: 0.68 },
  { map: 'garden', mode: 'crown', name: 'The Snow Crown', text: 'King in the dark for 35 seconds.', twist: 'blackout', target: 35, seconds: 150, quick: 40, gus: 0.7 },
  { map: 'garden', mode: 'heist', name: 'The Last Crumb', text: 'Five things, one cake, and Gus wide awake.', loot: ['ring', 'bust', 'champagne', 'vase', 'gateau'], cake: true, seconds: 250, quick: 45, gus: 0.8 },
].map((n, i) => ({ twist: null, near: 1, cousins: 0, ...n, id: i }));

/** After the campaign's first place: how much can one rat carry home? Every delivery buys time and wakes Gus a little more. */
export const ENDLESS = { id: 'endless', map: 'hotel', mode: 'feast', name: 'Endless Larder', text: 'Every delivery adds time. Gus gets faster and faster.', endless: true, count: 6, seconds: 75, gus: 0.1, twist: null, cousins: 0 };
const EXTRA = { seconds: 14, gus: 0.035 };

/** What the three stars of a night ask for. The first is always finishing it. */
export const goals = (n) => [
  'Finish the night',
  n.mode === 'hide' ? 'Get caught once at most' : n.mode === 'rivals' ? `Let the rivals score ${n.spare} at most` : `Finish with ${n.quick} seconds left`,
  'Never get caught',
];
/** Which stars a finished night earned. end = the rules' closing message, view = the last score line. */
export function starsFor(n, end, view) {
  if (!end.won) return [false, false, false];
  const caught = end.stats.find((s) => !s.bot && s.role === 'rat').caught;
  return [true, n.mode === 'hide' ? caught <= 1 : n.mode === 'rivals' ? view.tally[1 - (end.team ?? 0)] <= n.spare : end.left >= n.quick, caught === 0];
}

/** Turns a night into options for the rules in src/game.js. ease = 0..1 makes Gus sleepier after a few lost tries. */
export function optionsFor(n, ease = 0) {
  const base = RULES[n.mode], level = 'night' + n.id;
  BOT[level] = { ...gusAt(n.gus * (1 - ease)), night: n.seconds };
  const spots = (game) => {
    const far = game.map.loot.filter((s) => homeward(game.map, s) > 7).sort((a, b) => homeward(game.map, a) - homeward(game.map, b));
    return shuffle(far.slice(0, Math.max(6, Math.ceil(far.length * (n.near ?? 1)))));
  };
  const rules = { night: () => n.seconds };
  if (n.mode === 'heist') {
    rules.items = (game) => {
      const at = spots(game), list = shuffle(n.loot).map((kind, i) => game.makeItem(kind, at[i]));
      return n.cake ? [...list, Object.assign(game.makeItem('cake', game.map.cake), { state: 'locked' })] : list;
    };
    if (!n.cake) rules.home = (game) => game.items.every((i) => i.state === 'home') && game.end('rats', 'list');
  }
  if (n.mode === 'feast') {
    rules.items = (game) => {
      const at = spots(game), kinds = shuffle(Object.keys(LOOT).filter((k) => k !== 'cake')).slice(0, n.count);
      return kinds.map((kind, i) => game.makeItem(kind, at[i]));
    };
    rules.start = (game) => Object.assign(game, { points: 0, target: n.endless ? Infinity : n.target });
  }
  if (n.endless) {
    rules.home = (game, item) => {
      base.home(game, item);
      const more = EXTRA.seconds + item.need * 2;
      game.left += more;
      game.night = Math.max(game.night, game.left);
      BOT[level] = { ...gusAt(n.gus + (game.trips = (game.trips ?? 0) + 1) * EXTRA.gus), night: n.seconds };
    };
    rules.view = (game) => ({ points: game.points });
  }
  if (n.mode === 'hide') rules.start = (game) => ((game.squeakIn = n.every + 4), (game.squeaks = n.every));
  if (n.mode === 'hide') rules.tick = (game, dt, rats) => {
    const before = game.squeakIn;
    base.tick.call(game.rules, game, dt, rats);
    if (game.squeakIn > before) game.squeakIn = n.every; // it just went off
  };
  if (n.mode === 'crown') rules.start = (game) => (base.start(game), (game.target = n.target));
  if (n.mode === 'rivals') rules.start = (game) => (base.start(game), (game.target = n.target));
  if (n.first) rules.tick = (game) => {
    // The first thing is for learning: Gus sleeps until it is home, and the clock waits for the first grab.
    if (game.items.some((i) => i.state === 'home')) return;
    game.gus.stun = Math.max(game.gus.stun, 1.5);
    if (game.items.every((i) => !i.carriers.length)) game.left = Math.min(n.seconds, game.left + TICK);
  };
  if (n.cousins) {
    const start = rules.start;
    rules.start = (game) => {
      for (let i = 0; i < n.cousins; i++) game.addBot(null);
      (start ?? base.start)?.call(game.rules, game);
    };
  }
  return { bot: true, level, map: n.map, mode: n.mode, twist: n.twist, rules };
}
