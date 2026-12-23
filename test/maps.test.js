import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAPS } from '../shared/maps.js';
import { arena } from '../shared/collide.js';
import { GUS, RAT, LOOT, CAGE } from '../shared/config.js';

const STEP = 0.25;
/** Every grid point something of this size can get to from a place. */
function reach(a, from, r, big) {
  const key = (i, j) => i * 1000 + j, i0 = Math.round(from.x / STEP), j0 = Math.round(from.z / STEP), seen = new Map([[key(i0, j0), [i0, j0]]]), todo = [[i0, j0]];
  while (todo.length) {
    const [i, j] = todo.pop();
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const n = [i + di, j + dj], k = key(...n);
      if (seen.has(k) || !a.isFree(n[0] * STEP, n[1] * STEP, r, big)) continue;
      seen.set(k, n);
      todo.push(n);
    }
  }
  return (p, d) => [...seen.values()].some(([i, j]) => Math.hypot(i * STEP - p.x, j * STEP - p.z) <= d);
}

for (const id of Object.keys(MAPS)) {
  test(`map ${id}: everything is standable, reachable and fair`, () => {
    const a = arena(id), bad = [], ok = (good, text) => good || bad.push(text), at = (p) => `${p.x}, ${p.z}`;
    const wallGap = (p) => {
      const q = a.roomAt(p);
      return q ? Math.min(p.x - q.x0, q.x1 - p.x, p.z - q.z0, q.z1 - p.z) : -1;
    };
    const ends = a.tunnels.flatMap((t) => [t.a, t.b]);
    for (const [name, list, r, big] of [['loot', a.loot, 0.6], ['spawn', a.spawns, RAT.r], ['cage', a.cages, 0.5], ['home', a.homes, 0.71, true], ['cake', [a.cake], 1.1, true], ['tunnel', ends, RAT.r], ['gus', [a.gus], GUS.r, true]]) {
      for (const p of list) ok(a.isFree(p.x, p.z, r, big), `${name} spot is blocked: ${at(p)}`);
    }
    const gus = reach(a, a.gus, GUS.r, true), cake = reach(a, a.cake, LOOT.cake.r * 0.75, true), rat = reach(a, a.spawns[0], RAT.r);
    for (const p of a.homes) ok(cake(p, 0.4), `the cake cannot reach home ${at(p)}`), ok(gus(p, 1), `Gus cannot reach home ${at(p)}`);
    for (const p of a.loot) ok(gus(p, 0.8), `big loot is stuck at ${at(p)}`);
    for (const p of [...a.cages, a.cake]) ok(gus(p, 1.2), `Gus cannot reach ${at(p)}`);
    for (const p of [...a.loot, ...a.cages, ...ends, ...a.homes, ...a.spawns]) ok(rat(p, 0.4), `rats cannot reach ${at(p)}`);
    for (const p of ends) ok(wallGap(p) <= 0.9, `tunnel is not at a wall: ${at(p)}`);
    for (const p of a.homes) ok(wallGap(p) <= 1.3, `home is not at a wall: ${at(p)}`);
    for (const [x, z] of a.windows) ok([a.bounds.x0, a.bounds.x1].includes(x) || [a.bounds.z0, a.bounds.z1].includes(z), `window is not in an outer wall: ${x}, ${z}`);
    for (const p of a.cages) for (const q of [...a.loot, a.cake, ...a.homes]) ok(Math.hypot(p.x - q.x, p.z - q.z) > CAGE.r + 0.8, `cage ${at(p)} is on top of ${at(q)}`);
    for (const p of a.loot) for (const h of a.homes) ok(Math.hypot(p.x - h.x, p.z - h.z) > 2.6, `loot ${at(p)} starts at home`);
    for (const [, x, z] of a.debris) ok(a.isFree(x, z, 0.12), `debris inside something: ${x}, ${z}`);
    // Props must not poke through walls or into doors.
    const inRoom = (p) => { const q = a.roomAt(p); return q && p.x - (p.r ?? p.w / 2) >= q.x0 && p.x + (p.r ?? p.w / 2) <= q.x1 && p.z - (p.r ?? p.d / 2) >= q.z0 && p.z + (p.r ?? p.d / 2) <= q.z1; };
    for (const p of a.props) ok(inRoom(p), `${p.kind} at ${at(p)} sticks out of its room`);
    for (const w of a.walls) for (const d of w.doors) for (const p of a.props) {
      const [x, z] = w.axis === 'x' ? [w.at, d] : [d, w.at], hx = p.r ?? p.w / 2, hz = p.r ?? p.d / 2;
      ok(Math.abs(p.x - x) > hx + (w.axis === 'x' ? 0.9 : 1.2) || Math.abs(p.z - z) > hz + (w.axis === 'x' ? 1.2 : 0.9), `${p.kind} at ${at(p)} blocks the door at ${x}, ${z}`);
    }
    for (const r of a.rooms) ok(a.lamps[r.id], `no lamp in ${r.id}`);
    ok(a.loot.filter((p) => a.homes.every((h) => Math.hypot(p.x - h.x, p.z - h.z) > 7)).length >= 10, 'too few loot spots away from the holes');
    const far = Math.hypot(a.homes[0].x - a.homes[1].x, a.homes[0].z - a.homes[1].z);
    ok(far > 25, `homes are only ${far} apart`);
    assert.equal(bad.join('\n'), '');
  });
}
