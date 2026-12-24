/** The lobby seen from above, and what a lidar at one spot gets back from it. Units: 140 = 1 meter. */
export const room = { width: 1200, height: 640 } as const;
export const METER = 140;
export const GLASS_X = 800;
export const home = { x: 230, y: 330 } as const;

export const desk = { x: 420, y: 74, width: 220, height: 62 } as const;
export const rounds = [
  { x: 500, y: 510, r: 32 },
  { x: 1015, y: 180, r: 46 },
] as const;

type Point = { x: number; y: number };
const box = (x: number, y: number, w: number, h: number): [Point, Point][] => {
  const p = [{ x, y }, { x: x + w, y }, { x: x + w, y: y + h }, { x, y: y + h }];
  return p.map((a, i) => [a, p[(i + 1) % 4]]);
};
const edges = [...box(0, 0, room.width, room.height), ...box(desk.x, desk.y, desk.width, desk.height)];

/** The first solid thing along a ray. Clear glass does not stop it: that is the whole story. */
export const cast = (from: Point, angle: number): Point => {
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  let best = Infinity;
  for (const [a, b] of edges) {
    const ex = b.x - a.x;
    const ey = b.y - a.y;
    const det = dx * ey - dy * ex;
    if (Math.abs(det) < 1e-9) continue;
    const t = ((a.x - from.x) * ey - (a.y - from.y) * ex) / det;
    const u = ((a.x - from.x) * dy - (a.y - from.y) * dx) / det;
    if (t > 1e-6 && u >= 0 && u <= 1) best = Math.min(best, t);
  }
  for (const c of rounds) {
    const fx = from.x - c.x;
    const fy = from.y - c.y;
    const b = fx * dx + fy * dy;
    const d = b * b - (fx * fx + fy * fy - c.r * c.r);
    if (d > 0 && -b - Math.sqrt(d) > 0) best = Math.min(best, -b - Math.sqrt(d));
  }
  return { x: from.x + dx * best, y: from.y + dy * best };
};

const RAYS = 300;
export const echoes = Array.from({ length: RAYS }, (_, i) => {
  const angle = (i / RAYS) * 2 * Math.PI;
  return { angle, ...cast(home, angle) };
});

/** The floor the robot believes is free: the outline of every echo. */
export const freeFloor = echoes.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");

/** The new route: up to the glass, along it with a gap, and back in lanes. */
export const GAP = 60; // 43 cm, inside the 1 to 2 feet of the rule
const lane = GLASS_X - GAP - 46;
export const route = `M ${home.x} ${home.y} C 380 330 560 300 ${lane - 60} 190 Q ${lane} 128 ${lane} 200 L ${lane} 410 Q ${lane} 476 ${lane - 52} 476 Q ${lane - 104} 476 ${lane - 104} 410 L ${lane - 104} 262`;
export const laneX = lane;
