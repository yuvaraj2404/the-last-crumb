import { BOUNDS, WALLS, PROPS, WALL_T, DOOR_W } from './config.js';

export const WALL_BOXES = WALLS.flatMap(({ axis, at, from, to, doors }) => {
  const cuts = [from, ...doors.flatMap((d) => [d - DOOR_W / 2, d + DOOR_W / 2]), to];
  const boxes = [];
  for (let i = 0; i < cuts.length; i += 2) {
    const mid = (cuts[i] + cuts[i + 1]) / 2, len = cuts[i + 1] - cuts[i];
    boxes.push(axis === 'x' ? { x: at, z: mid, w: WALL_T, d: len } : { x: mid, z: at, w: len, d: WALL_T });
  }
  return boxes;
});

const SOLID_RAT = [...WALL_BOXES, ...PROPS.filter((p) => !p.low)];
const SOLID_GUS = [...WALL_BOXES, ...PROPS];
const TALL = [...WALL_BOXES, ...PROPS.filter((p) => ['shelf', 'desk', 'counter'].includes(p.kind))];

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function pushOut(p, r, s) {
  const dx = p.x - s.x, dz = p.z - s.z;
  if (s.r) {
    const d = Math.hypot(dx, dz), min = s.r + r;
    if (d >= min) return;
    p.x = s.x + (d ? dx / d : 1) * min;
    p.z = s.z + (d ? dz / d : 0) * min;
    return;
  }
  const hw = s.w / 2, hd = s.d / 2;
  const ex = dx - clamp(dx, -hw, hw), ez = dz - clamp(dz, -hd, hd);
  const d = Math.hypot(ex, ez);
  if (d >= r) return;
  if (d > 0) {
    p.x += (ex / d) * (r - d);
    p.z += (ez / d) * (r - d);
  } else if (hw - Math.abs(dx) < hd - Math.abs(dz)) p.x = s.x + (dx < 0 ? -1 : 1) * (hw + r);
  else p.z = s.z + (dz < 0 ? -1 : 1) * (hd + r);
}

export function resolve(x, z, r, isGus) {
  const p = { x, z };
  for (let i = 0; i < 3; i++) {
    for (const s of isGus ? SOLID_GUS : SOLID_RAT) pushOut(p, r, s);
    p.x = clamp(p.x, BOUNDS.x0 + r, BOUNDS.x1 - r);
    p.z = clamp(p.z, BOUNDS.z0 + r, BOUNDS.z1 - r);
  }
  return p;
}

// Sub-steps keep fast movers from skipping through thin walls.
export function move(x, z, dx, dz, r, isGus) {
  const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / (r * 0.5)));
  let p = { x, z };
  for (let i = 0; i < n; i++) p = resolve(p.x + dx / n, p.z + dz / n, r, isGus);
  return p;
}

function hitBox(x, z, dx, dz, s, pad) {
  let t0 = 0, t1 = 1;
  for (const [o, d, h] of [[x - s.x, dx, s.w / 2 + pad], [z - s.z, dz, s.d / 2 + pad]]) {
    if (Math.abs(d) < 1e-9) {
      if (Math.abs(o) >= h) return 1;
      continue;
    }
    const a = (-h - o) / d, b = (h - o) / d;
    t0 = Math.max(t0, Math.min(a, b));
    t1 = Math.min(t1, Math.max(a, b));
  }
  return t0 < t1 ? t0 : 1;
}

function hitCircle(x, z, dx, dz, s, pad) {
  const ox = x - s.x, oz = z - s.z, R = s.r + pad;
  const c = ox * ox + oz * oz - R * R;
  if (c < 0) return 0;
  const a = dx * dx + dz * dz, b = ox * dx + oz * dz, q = b * b - a * c;
  if (a === 0 || q < 0) return 1;
  const t = (-b - Math.sqrt(q)) / a;
  return t >= 0 && t <= 1 ? t : 1;
}

/** Fraction of the segment that is clear: 1 = nothing in the way. */
export function blocked(x0, z0, x1, z1, solids = WALL_BOXES, pad = 0) {
  let t = 1;
  for (const s of solids) t = Math.min(t, (s.r ? hitCircle : hitBox)(x0, z0, x1 - x0, z1 - z0, s, pad));
  return t;
}

export const sees = (ax, az, bx, bz) => blocked(ax, az, bx, bz, TALL) === 1;
export const clearPath = (ax, az, bx, bz, r, isGus) => blocked(ax, az, bx, bz, isGus ? SOLID_GUS : SOLID_RAT, r) === 1;

export function isFree(x, z, r, isGus) {
  const p = resolve(x, z, r, isGus);
  return Math.hypot(p.x - x, p.z - z) < 0.001;
}
