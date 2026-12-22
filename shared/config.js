// Every tunable number and the whole hotel layout. Units are metres and seconds.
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

export const BOUNDS = { x0: -20, x1: 20, z0: -14, z1: 14 };
export const WALL_H = 6.4;
export const DOOR_H = 4.1;

export const ROOMS = [
  { id: 'lobby', x0: -20, x1: -8, z0: -14, z1: 4 },
  { id: 'ballroom', x0: -8, x1: 12, z0: -14, z1: 4 },
  { id: 'kitchen', x0: 12, x1: 20, z0: -14, z1: 4 },
  { id: 'laundry', x0: -20, x1: -6, z0: 4, z1: 14 },
  { id: 'hall', x0: -6, x1: 8, z0: 4, z1: 14 },
  { id: 'pantry', x0: 8, x1: 20, z0: 4, z1: 14 },
];

// Inner walls: axis 'x' = wall at constant x running along z, axis 'z' = the reverse.
// doors are the centres of 2.6 m gaps along the wall.
export const DOOR_W = 2.6;
export const WALL_T = 0.4;
export const WALLS = [
  { axis: 'x', at: -8, from: -14, to: 4, doors: [-9, 0] },
  { axis: 'x', at: 12, from: -14, to: 4, doors: [-9.5, 0] },
  { axis: 'z', at: 4, from: -20, to: 20, doors: [-14, 1, 16] },
  { axis: 'x', at: -6, from: 4, to: 14, doors: [9] },
  { axis: 'x', at: 8, from: 4, to: 14, doors: [9] },
];

// Furniture. r = round, w/d = box. low = rats can run underneath, only Gus is blocked.
export const PROPS = [
  { kind: 'table', x: -4, z: -10, r: 1.3, low: true },
  { kind: 'table', x: -4, z: -4.8, r: 1.3, low: true },
  { kind: 'table', x: -3.6, z: 0.4, r: 1.3, low: true },
  { kind: 'table', x: 8, z: -10, r: 1.3, low: true },
  { kind: 'table', x: 8, z: -4.8, r: 1.3, low: true },
  { kind: 'table', x: 7.6, z: 0.4, r: 1.3, low: true },
  { kind: 'stage', x: 2, z: -12.7, w: 7, d: 2.2 },
  { kind: 'counter', x: 19.2, z: -5.5, w: 1.2, d: 9 },
  { kind: 'stove', x: 16.4, z: -13.3, w: 5, d: 1.1 },
  { kind: 'island', x: 15.6, z: -5, w: 1.8, d: 4.6, low: true },
  { kind: 'desk', x: -14, z: -11.6, w: 6, d: 1.1 },
  { kind: 'sofa', x: -19, z: -5, w: 1.4, d: 4 },
  { kind: 'coffee', x: -15.8, z: -5, w: 1.8, d: 2.6, low: true },
  { kind: 'plant', x: -9, z: -13, r: 0.5 },
  { kind: 'plant', x: -19, z: 3, r: 0.5 },
  { kind: 'clock', x: -19.35, z: -12.6, r: 0.55 },
  { kind: 'washers', x: -13, z: 13.3, w: 8, d: 1.1 },
  { kind: 'folding', x: -13, z: 9, w: 4, d: 1.7, low: true },
  { kind: 'basket', x: -7.5, z: 5.4, r: 0.7 },
  { kind: 'basket', x: -18.6, z: 5.6, r: 0.7 },
  { kind: 'plant', x: 7.2, z: 13.2, r: 0.5 },
  { kind: 'plant', x: -5.2, z: 4.9, r: 0.5 },
  { kind: 'bench', x: 2, z: 13.2, w: 3.4, d: 0.9, low: true },
  { kind: 'shelf', x: 14, z: 7, w: 5, d: 0.9 },
  { kind: 'shelf', x: 14, z: 10.6, w: 5, d: 0.9 },
  { kind: 'barrel', x: 8.9, z: 4.9, r: 0.6 },
  { kind: 'barrel', x: 10.2, z: 4.9, r: 0.6 },
  { kind: 'barrel', x: 19.2, z: 4.9, r: 0.6 },
];

// Two rat holes at opposite ends, so Gus cannot win by standing in front of one.
export const HOMES = [{ x: 19, z: 12.6, r: 1.4 }, { x: -19, z: 12.4, r: 1.4 }];
// Seconds a dropped player keeps their place (phones lock, Wi-Fi blinks).
export const GRACE = 20;
export const CAKE_START = { x: 2, z: -5 };
export const GUS_START = { x: 1, z: 7 };
export const CAGE_SPOTS = [{ x: -18.4, z: -8.5 }, { x: -8.8, z: 7.9 }, { x: -3.8, z: 12.4 }];
export const TUNNELS = [
  { a: { x: -19.4, z: -1 }, b: { x: 8.7, z: 13.3 } },
  { a: { x: -7.3, z: -13.4 }, b: { x: -6.8, z: 13.3 } },
  { a: { x: 12.7, z: -13.4 }, b: { x: 7.3, z: 5 } },
];
export const TUNNEL_RANGE = 1.0;
export const LOOT_SPOTS = [
  { x: -6.5, z: -7.5 }, { x: 10.6, z: -7.4 }, { x: 10.6, z: 2.8 }, { x: -6.5, z: 2.7 },
  { x: 13.4, z: -2.4 }, { x: 17.2, z: -1.2 }, { x: 17.4, z: -11.4 },
  { x: -12, z: -9.4 }, { x: -17, z: 0.6 }, { x: -10, z: -5 },
  { x: -18.4, z: 8 }, { x: -9.4, z: 11.4 }, { x: -11.5, z: 5.6 },
  { x: -3.4, z: 7 }, { x: 5.4, z: 11.2 },
];
export const RAT_SPAWNS = [
  { x: 18, z: 9 }, { x: 17.4, z: 12.4 }, { x: 10.4, z: 12.4 }, { x: 13, z: 12.6 },
  { x: 14, z: 8.8 }, { x: 10, z: 8.8 }, { x: 15.4, z: 12.6 }, { x: 18.4, z: 7 },
];

// Bit flags on each rat in a snapshot. GHOST and up are power-ups and are never sent to Gus.
export const F = { RUN: 1, CARRY: 2, CAGED: 4, DAZED: 8, HIDDEN: 16, GHOST: 32, ZOOM: 64, MIGHTY: 128, FLUNG: 256 };
export const PUBLIC_FLAGS = 31 | 256;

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

// Where the windows are: x, z and the direction they face into the room, in degrees.
export const WINDOWS = [[-5.2, -14, 0], [9.4, -14, 0], [-16, -14, 0], [-11.4, -14, 0], [-20, -8.8, 90], [-20, 0.8, 90], [-20, 9, 90], [-9.6, 14, 180], [-16.4, 14, 180], [2, 14, 180], [20, -8, -90], [20, -3, -90], [20, 8, -90]];
