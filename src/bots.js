import { RAT, GUS, BOT_TOP, F } from '../shared/config.js';

// `a` is the arena: the map with its collision functions (shared/collide.js).

export const rand = (a, b) => a + Math.random() * (b - a);
export const pick = (list) => list[Math.floor(Math.random() * list.length)];
export const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const angleDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const toward = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
const turn = (from, to, max) => from + Math.max(-max, Math.min(max, angleDiff(to, from)));

export function randomSpot(a, room = pick(a.rooms)) {
  for (;;) {
    const x = rand(room.x0 + 0.6, room.x1 - 0.6), z = rand(room.z0 + 0.6, room.z1 - 0.6);
    if (a.isFree(x, z, RAT.r)) return { x, z };
  }
}

/** A rat knocked off its feet: tumbles, bounces off walls and slides to a stop. Returns false when it is over. */
export function fly(a, r, dt) {
  const f = r.fly, p = a.move(r.x, r.z, f.vx * dt, f.vz * dt, RAT.r);
  if (Math.abs(p.x - r.x) < Math.abs(f.vx * dt) * 0.5) f.vx *= -0.45;
  if (Math.abs(p.z - r.z) < Math.abs(f.vz * dt) * 0.5) f.vz *= -0.45;
  const drag = Math.exp(-dt * 2.6);
  f.vx *= drag;
  f.vz *= drag;
  r.x = p.x;
  r.z = p.z;
  r.yaw += f.spin * dt;
  f.t -= dt;
  if (f.t > 0) return true;
  r.fly = null;
  return false;
}

// ---------- ordinary rats ----------

export const makeNpc = (eid, spot) =>
  ({ eid, npc: true, ...spot, yaw: rand(0, 6.28), flags: 0, dazed: 0, run: 0, wait: rand(0, 3), goal: null, bait: false });

function sprint(n, time) {
  n.run = time;
  n.bait = Math.random() < 0.3; // bait = bot Gus may mistake this one for a player
}

export function scare(n, from) {
  sprint(n, rand(1, 2));
  n.wait = 0;
  const a = toward(from, n) + rand(-0.7, 0.7);
  n.goal = { x: n.x + Math.sin(a) * 9, z: n.z + Math.cos(a) * 9 };
}

export function stepNpc(a, n, dt) {
  n.flags = 0;
  if (n.fly) {
    n.flags = F.DAZED | F.FLUNG;
    if (fly(a, n, dt)) return;
  }
  if (n.dazed > 0) {
    n.dazed -= dt;
    n.flags = F.DAZED;
    return;
  }
  n.run = Math.max(0, n.run - dt);
  if (n.wait > 0) {
    n.wait -= dt;
    return;
  }
  if (!n.goal) {
    for (let i = 0; i < 12 && !n.goal; i++) {
      const way = rand(0, 6.28), d = rand(1.5, 10);
      const g = { x: n.x + Math.sin(way) * d, z: n.z + Math.cos(way) * d };
      if (a.isFree(g.x, g.z, RAT.r) && a.clearPath(n.x, n.z, g.x, g.z, RAT.r)) n.goal = g;
    }
    n.goal ??= randomSpot(a);
    // Ordinary rats sprint now and then, so running alone never proves a rat is a player.
    if (Math.random() < 0.07) sprint(n, rand(0.6, 1.4));
  }
  const speed = n.run > 0 ? RAT.run : RAT.walk;
  n.yaw = turn(n.yaw, toward(n, n.goal), 9 * dt);
  const step = Math.min(speed * dt, dist(n, n.goal));
  const p = a.move(n.x, n.z, Math.sin(n.yaw) * step, Math.cos(n.yaw) * step, RAT.r);
  const stuck = dist(n, p) < step * 0.3;
  n.x = p.x;
  n.z = p.z;
  if (n.run > 0) n.flags = F.RUN;
  if (stuck || dist(n, n.goal) < 0.25) {
    n.goal = null;
    n.wait = n.run > 0 || Math.random() < 0.3 ? 0 : rand(0.4, 3.5);
  }
}

// ---------- bot Gus ----------

const CELL = 0.5;
const grids = new Map();
/** The walkable squares of a map for something of radius r. */
function grid(a, r, big) {
  const key = `${a.id} ${r} ${big}`;
  if (grids.has(key)) return grids.get(key);
  const { x0, x1, z0, z1 } = a.bounds, W = Math.round((x1 - x0) / CELL), H = Math.round((z1 - z0) / CELL);
  const centre = (i) => ({ x: x0 + ((i % W) + 0.5) * CELL, z: z0 + (Math.floor(i / W) + 0.5) * CELL });
  const open = new Uint8Array(W * H).map((_, i) => +a.isFree(centre(i).x, centre(i).z, r, big));
  const cells = [...open.keys()].filter((i) => open[i]);
  const own = (p) => Math.floor((p.z - z0) / CELL) * W + Math.floor((p.x - x0) / CELL);
  const g = { W, open, centre, nearest: (p) => open[own(p)] ? own(p) : cells.reduce((best, i) => (dist(centre(i), p) < dist(centre(best), p) ? i : best), cells[0]) };
  grids.set(key, g);
  return g;
}

/** Next point to walk to on the way from one place to another, going around furniture. */
export function nextStep(a, from, to, r = GUS.r, big = true) {
  if (a.clearPath(from.x, from.z, to.x, to.z, r, big)) return to;
  const { W, open, centre, nearest } = grid(a, r, big), start = nearest(from), goal = nearest(to);
  const parent = new Map([[goal, goal]]), queue = [goal];
  for (let q = 0; q < queue.length && !parent.has(start); q++) {
    const i = queue[q], cx = i % W;
    for (const j of [cx > 0 ? i - 1 : -1, cx < W - 1 ? i + 1 : -1, i - W, i + W]) {
      if (!open[j] || parent.has(j)) continue;
      parent.set(j, i);
      queue.push(j);
    }
  }
  let i = start, best = centre(start);
  for (let k = 0; k < 24 && i !== goal && parent.has(i); k++) {
    i = parent.get(i);
    const c = centre(i);
    if (a.clearPath(from.x, from.z, c.x, c.z, r * 0.98, big)) best = c;
  }
  return best;
}

export const makeGus = (spot) => ({ ...spot, yaw: Math.PI, stun: 0, cooldown: 0, swing: 0, think: 0, memory: 0, react: 0, pause: 0, stuck: 0, goal: null, next: null, target: null });

/** Moves the bot and returns true when it wants to swing. `rats` = every rat Gus could hit. */
export function stepBotGus(a, g, level, rats, places, dt, ratCount) {
  g.think -= dt;
  g.memory -= dt;
  g.react -= dt;
  g.pause -= dt;
  const exposed = (r) => r.spotted || r.flags & (F.RUN | F.CARRY | F.CROWN);
  const canSee = (r) =>
    dist(g, r) < level.sight && a.sees(g.x, g.z, r.x, r.z) && (dist(g, r) < 2.5 || Math.abs(angleDiff(toward(g, r), g.yaw)) < 1.3);

  let target = rats.find((r) => r.eid === g.target);
  if (target && canSee(target)) {
    g.memory = level.memory;
    g.goal = { x: target.x, z: target.z };
    // A walking rat that slips in next to another rat can shake him off.
    const mixed = !exposed(target) && rats.some((r) => r !== target && dist(r, target) < 1.3);
    if (mixed && Math.random() < dt * level.fooled) target = null;
  }
  if (g.memory <= 0) target = null;
  if (!target) {
    target = rats
      .filter((r) => exposed(r) && (!r.npc || r.bait) && (canSee(r) || (r.flags & F.RUN && dist(g, r) < level.hear)))
      .sort((p, q) => dist(g, p) - dist(g, q))[0];
    if (target) {
      g.memory = level.memory;
      g.react = level.react;
      g.goal = { x: target.x, z: target.z };
      g.think = 0;
    }
  }
  g.target = target?.eid ?? null;

  if (!g.goal || (!target && dist(g, g.goal) < 1.2)) {
    const p = places.length && Math.random() < 0.55 ? pick(places) : randomSpot(a);
    g.goal = a.resolve(p.x + rand(-2, 2), p.z + rand(-2, 2), GUS.r, true);
    g.think = 0;
    g.pause = rand(0.3, 1.4);
  }
  if (g.react > 0) {
    g.yaw = turn(g.yaw, toward(g, g.goal), 6 * dt);
    return false;
  }
  if (!target && g.pause > 0) {
    g.yaw += Math.sin(g.pause * 5) * dt * 1.5;
    return false;
  }
  if (g.think <= 0) {
    g.next = nextStep(a, g, g.goal);
    g.think = 0.2;
  }
  const near = target && dist(g, target) < GUS.reach * 0.8;
  g.yaw = turn(g.yaw, toward(g, near ? target : g.next), 7 * dt);
  const speed = (target ? Math.min(BOT_TOP, level.chase + level.perRat * ratCount) : 2.6) * (near ? 0.6 : 1);
  const to = toward(g, g.next), step = Math.min(speed * dt, dist(g, g.next));
  const p = a.move(g.x, g.z, Math.sin(to) * step, Math.cos(to) * step, GUS.r, true);
  g.stuck = step > 0.02 && dist(g, p) < step * 0.1 ? g.stuck + dt : 0;
  if (g.stuck > 1) Object.assign(g, { goal: null, target: null, stuck: 0 });
  g.x = p.x;
  g.z = p.z;
  return !!near && Math.abs(angleDiff(toward(g, target), g.yaw)) < 0.5;
}
