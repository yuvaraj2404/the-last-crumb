import { MAPS, WALL_T, DOOR_W } from './maps.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function wallBoxes({ walls }) {
  return walls.flatMap(({ axis, at, from, to, doors }) => {
    const cuts = [from, ...doors.flatMap((d) => [d - DOOR_W / 2, d + DOOR_W / 2]), to];
    const boxes = [];
    for (let i = 0; i < cuts.length; i += 2) {
      const mid = (cuts[i] + cuts[i + 1]) / 2, len = cuts[i + 1] - cuts[i];
      boxes.push(axis === 'x' ? { x: at, z: mid, w: WALL_T, d: len } : { x: mid, z: at, w: len, d: WALL_T });
    }
    return boxes;
  });
}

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
export function blocked(x0, z0, x1, z1, solids, pad = 0) {
  let t = 1;
  for (const s of solids) t = Math.min(t, (s.r ? hitCircle : hitBox)(x0, z0, x1 - x0, z1 - z0, s, pad));
  return t;
}

/** A map with everything needed to move about in it. `big` = too tall to go under low furniture: Gus, the cake. */
function build(id) {
  const map = MAPS[id], { bounds, props, rooms } = map, boxes = wallBoxes(map);
  const solids = [boxes.concat(props.filter((p) => !p.low)), boxes.concat(props)], tall = boxes.concat(props.filter((p) => p.sight));

  function resolve(x, z, r, big) {
    const p = { x, z };
    for (let i = 0; i < 3; i++) {
      for (const s of solids[+!!big]) pushOut(p, r, s);
      p.x = clamp(p.x, bounds.x0 + r, bounds.x1 - r);
      p.z = clamp(p.z, bounds.z0 + r, bounds.z1 - r);
    }
    return p;
  }
  // Sub-steps keep fast movers from skipping through thin walls.
  function move(x, z, dx, dz, r, big) {
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / (r * 0.5)));
    let p = { x, z };
    for (let i = 0; i < n; i++) p = resolve(p.x + dx / n, p.z + dz / n, r, big);
    return p;
  }
  return {
    id, ...map, boxes, resolve, move,
    /** Walls only: can something be hit from here? */
    open: (ax, az, bx, bz) => blocked(ax, az, bx, bz, boxes) === 1,
    sees: (ax, az, bx, bz) => blocked(ax, az, bx, bz, tall) === 1,
    clearPath: (ax, az, bx, bz, r, big) => blocked(ax, az, bx, bz, solids[+!!big], r) === 1,
    isFree(x, z, r, big) {
      const p = resolve(x, z, r, big);
      return Math.hypot(p.x - x, p.z - z) < 0.001;
    },
    roomAt: (p) => rooms.find((q) => p.x >= q.x0 && p.x < q.x1 && p.z >= q.z0 && p.z < q.z1),
  };
}

const made = {};
export const arena = (id) => (made[id] ??= build(Object.hasOwn(MAPS, id) ? id : 'hotel'));
