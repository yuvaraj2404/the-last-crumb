// Every tunable number. The maps are in maps.js. Units are metres and seconds.
// x grows east, z grows south. yaw 0 faces +z, forward = (sin yaw, cos yaw).
export const TICK = 1 / 20;
export const ROUND_TIME = 300;
export const MAX_PLAYERS = 8;
export const NPC_COUNT = 16;

export const RAT = { r: 0.28, walk: 2.4, run: 5.6, stamina: 3, regen: 0.6 };
export const GUS = { r: 0.45, speed: 4.4, stunSpeed: 0, reach: 2.7, arc: 1.0, cooldown: 0.9, slip: 3 };
export const DRAG = { speed: 2.4, cakeSpeed: 1.9, grabRange: 1.3 };
// lives = total catches a small family survives. Three rats or more lose once all of them are caged.
export const CAGE = { r: 1.0, rescueRange: 2.0, rescueTime: 3, soloEscape: 6, lives: { 1: 3, 2: 4 } };
// The cake tower is a mass on a spring. stiff and damp set its natural sway (about once a second);
// galloping pushes it in that same rhythm, so rushing for more than a moment brings it down.
export const SWAY = { stiff: 38, damp: 1.5, gallop: 5, limit: 0.42, splat: 3 };
// How things slide. lag = seconds for loot to get going per rat it needs, slide = braking when nobody pulls (m/s2),
// reach = how fast a rat closes in on what it just grabbed (m/s).
export const BODY = { lag: 0.16, slide: 5, roll: 1.1, bounce: 0.25, turn: 7, turnDamp: 5, reach: 3.5 };
// Muscle: how fast each can speed up and stop (m/s2). Gus is heavy.
export const MUSCLE = { rat: 24, gus: 10, wax: 0.16 };
export const FLING = { time: 0.7, speed: 8 };

export const HATS = ['top', 'chef', 'crown', 'party', 'bow', 'cowboy', 'halo', 'flower', 'santa', 'propeller'];

export const LOOT = {
  ring: { name: 'Wedding Ring', need: 1, r: 0.35 },
  croissant: { name: 'Croissant', need: 1, r: 0.4 },
  goblet: { name: 'Brass Goblet', need: 1, r: 0.35 },
  champagne: { name: 'Champagne', need: 2, r: 0.5 },
  clock: { name: 'Mantel Clock', need: 2, r: 0.6 },
  gateau: { name: 'Strawberry Gateau', need: 2, r: 0.6 },
  vase: { name: 'Antique Vase', need: 2, r: 0.45 },
  bust: { name: 'Marble Bust', need: 3, r: 0.55, tall: true }, // tall = does not fit under tables
  cake: { name: 'Wedding Cake', need: 3, r: 0.95, tall: true },
};

/** Things to steal before the cake: bigger families get a longer list. */
export const lootCount = (rats) => (rats < 4 ? 3 : rats < 6 ? 4 : 5);

// Seconds a dropped player keeps their place (phones lock, Wi-Fi blinks).
export const GRACE = 20;
// How close to a tunnel a rat must be to use it.
export const TUNNEL_RANGE = 1.0;

// Bit flags on each rat in a snapshot. GHOST and up are power-ups and are never sent to Gus.
export const F = { RUN: 1, CARRY: 2, CAGED: 4, DAZED: 8, HIDDEN: 16, GHOST: 32, ZOOM: 64, MIGHTY: 128, FLUNG: 256, CROWN: 512 };
export const PUBLIC_FLAGS = 31 | 256 | 512; // everybody can see who wears the crown

// Bot Gus. chase + perRat for each rat = m/s, never above BOT_TOP (rats run at 5.6), sight/hear = metres, react/memory/slip = seconds,
// fooled = chance per second of losing a rat that walks beside another rat,
// whistle = extra seconds he waits after his whistle is ready.
// night = seconds until sunrise when the bot plays, shorter for bigger groups.
export const BOT_TOP = 5.3;
export const nightFor = (level, rats) => Math.round(BOT[level].night * Math.max(0.6, 1 - 0.14 * (rats - 1)));
export const BOT = {
  easy: { night: 300, chase: 2.9, perRat: 0.2, sight: 8, hear: 3, react: 0.9, memory: 1.5, slip: 4, fooled: 2, whistle: 25 },
  normal: { night: 270, chase: 3.4, perRat: 0.42, sight: 11, hear: 5, react: 0.45, memory: 2.5, slip: 3, fooled: 1.2, whistle: 10 },
  hard: { night: 210, chase: 4.1, perRat: 0.48, sight: 15, hear: 8, react: 0.2, memory: 4.5, slip: 2, fooled: 0.4, whistle: 1 },
};

// Power-ups. A rat holds one at a time. time = seconds the effect lasts.
export const POWERS = {
  zoom: { name: 'Zoomies', hint: 'Super speed, no tiring', time: 5, speed: 1.35, drag: 1.5 },
  decoy: { name: 'Wind-up Rat', hint: 'Sends a decoy running', time: 7 },
  butter: { name: 'Butter Trap', hint: 'Gus slips on it', time: 45, slip: 2.5, r: 0.8 },
  ghost: { name: 'Flour Cloud', hint: 'Gus cannot see you', time: 5 },
  mighty: { name: 'Mighty Cheese', hint: 'Pull like three rats', time: 10, pull: 3 },
};
export const CRUMBS = { count: 4, range: 0.65, respawn: 12 };

// Gus's whistle: after a short warning every ordinary rat freezes. Rats that keep moving are players.
export const WHISTLE = { warn: 0.8, hold: 2.2, cooldown: 25 };
// Mashing the button in the cage, in seconds of rescue time per press.
export const LOCKPICK = { perPress: 0.025, maxPerSecond: 7 };

// One of these changes the rules each round (never in the first round).
export const TWISTS = {
  blackout: { name: 'Blackout', hint: 'The power is out. Gus has a torch.' },
  convention: { name: 'Rat Convention', hint: 'Twice as many ordinary rats.' },
  crumbs: { name: 'Crumb Party', hint: 'Power-ups everywhere.' },
  wax: { name: 'Fresh Wax', hint: 'The floors are slippery.' },
};

// The five games. The rules are in src/modes.js; every one can be played on every map.
export const GAMES = {
  heist: { plan: ["Walk: You look like any other rat. Running or dragging gives you away.", "Drag: Bring everything on the list to a rat hole. Heavy things need friends.", "Crumbs: Golden ones give power-ups. Stand by the cage to free a friend.", "Cake: It comes last. Rush it and it topples."], name: 'Cake Heist', hint: 'Steal everything on the list, then the wedding cake.', rat: 'Steal everything on the list, then bring the cake home.', gus: 'Stop the rats from getting the cake into a rat hole.' },
  feast: {
    plan: ["Fetch: Everything you take home counts, and new loot keeps appearing.", "Choose: A ring is worth 1, a marble bust 3, but heavy things need friends.", "Hurry: Fill the larder before the sun comes up."],
    name: 'Midnight Feast', hint: 'Loot never runs out. Fill the larder before sunrise.', rat: 'Loot keeps coming. Heavy things are worth more. Fill the larder before sunrise.', gus: 'Loot keeps coming. Do not let the rats fill their larder.',
    target: (rats, level) => Math.round((6 + 4 * rats) * { easy: 0.8, normal: 1, hard: 1, human: 1.1 }[level]),
  },
  hide: {
    plan: ["Blend: Walk like the ordinary rats and stay near them.", "Squeak: Now and then you all squeak, and Gus hears where you are.", "Help: Free your friends from the cage. Half of you must be free at sunrise."],
    name: 'Hide and Squeak', hint: 'Survive until sunrise. Everybody squeaks now and then.', rat: 'Blend in and survive until sunrise. Now and then you cannot help but squeak.', gus: 'Cage every rat before sunrise. Listen for the squeaks.',
    every: (rats) => Math.max(9, 17 - rats), shown: 2, need: (rats) => Math.ceil(rats / 2), night: (seconds, rats) => Math.round(100 + 10 * rats),
  },
  crown: {
    plan: ["Grab: Walk over the crown to put it on. Your time only counts while you wear it.", "Steal: Press the grab button next to the king.", "Run: Everybody can see the crown, Gus too. First to 40 seconds wins, or 45 if you are alone."],
    name: 'King Rat', hint: 'Every rat for itself. Keep the crown the longest.', rat: 'Every rat for itself. Grab the crown and keep it. Press the button next to the king to steal it.', gus: 'The king wears a crown that even you can see. Catch the king.',
    target: (rats) => (rats < 2 ? 45 : 40), range: 0.8, reach: 1.5, safe: 2.5,
  },
  rivals: { target: (rats) => (rats < 3 ? 5 : rats < 5 ? 7 : 10), plan: ["Split: Two families, each with its own rat hole. A bot cousin fills an empty place.", "Drag: Loot counts for the hole it ends up in. You can pull it out of their paws.", "Win: New loot keeps turning up. First family to the target wins."], name: 'Rival Families', hint: 'Two families, one building. Most loot wins.', rat: 'Two families. Drag loot to your own hole, or take it from the others.', gus: 'Two families are robbing you at once. Stop them both.' },
};
