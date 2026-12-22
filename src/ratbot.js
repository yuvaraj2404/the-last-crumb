// A rat that plays by itself: fills an uneven team, and plays whole rounds in the tests.
import { RAT, DRAG } from '../shared/config.js';
import { dist, nextStep, angleDiff, rand } from './bots.js';

const FEAR = 4.2; // metres at which a rat drops everything and runs

/** Sets the controls of rat p (dx, dz, run) and presses its button when that helps. */
export function steerRat(game, p, dt) {
  const { map, gus } = game;
  p.heard = game.time;
  if (p.state === 'caged') {
    p.press = (p.press ?? 0) - dt;
    if (p.press <= 0) (p.press = 0.2), game.ratAction(p);
    p.dx = p.dz = 0;
    return;
  }
  if (p.state !== 'free') return;
  p.wait = (p.wait ?? 0) - dt;
  p.scared = (p.scared ?? 0) - dt;
  const near = dist(p, gus), danger = gus.stun <= 0 && game.time > 7 && (near < 2.4 || (near < FEAR && map.sees(gus.x, gus.z, p.x, p.z) && Math.abs(angleDiff(Math.atan2(p.x - gus.x, p.z - gus.z), gus.yaw)) < 1.4));
  if (danger && (gus.target === p.eid || near < 2.4 || p.carry)) {
    if (p.scared <= 0) p.refuge = null;
    p.scared = 1.6;
  }
  let want;
  if (p.scared > 0) {
    if (p.carry) game.ratAction(p);
    p.refuge ??= [...map.loot, ...map.spawns].filter((s) => dist(s, p) > 5).sort((a, b) => score(b) - score(a))[0];
    want = { to: p.refuge };
    if (p.power && p.power !== 'mighty') game.usePower(p);
  } else {
    const caged = game.rats().some((r) => r !== p && r.state === 'caged' && r.team === p.team);
    if (caged && !p.carry && dist(gus, game.cage) > 6 && near > 5) want = dist(p, game.cage) > 1.5 ? { to: game.cage } : { stay: true };
    else want = game.rules.aim(game, p);
    if (p.carry && p.power === 'mighty') game.usePower(p);
  }
  function score(s) {
    return dist(gus, s) - dist(p, s) * 0.45;
  }
  if (!want || want.stay) return void (p.dx = p.dz = 0);
  if (want.grab && p.wait <= 0 && dist(p, want.grab) < want.grab.r + DRAG.grabRange * 0.8 && map.open(p.x, p.z, want.grab.x, want.grab.z)) {
    p.wait = 0.5;
    return game.ratAction(p);
  }
  if (want.steal && p.wait <= 0) (p.wait = 0.6), game.ratAction(p);
  p.think = (p.think ?? 0) - dt;
  const body = p.carry ?? p;
  if (p.think <= 0 || !p.next) {
    p.think = 0.25 + rand(0, 0.1);
    // A stuck rat tries another way for a moment.
    const moved = p.last ? dist(body, p.last) : 1;
    p.last = { x: body.x, z: body.z };
    p.jam = moved < 0.12 ? (p.jam ?? 0) + 1 : 0;
    if (p.jam > 6) (p.detour = { x: body.x + rand(-3, 3), z: body.z + rand(-3, 3), t: 0.9 }), (p.jam = 0);
    p.next = nextStep(map, body, want.to, p.carry ? Math.max(RAT.r, p.carry.r * 0.75) : RAT.r, !!p.carry?.tall);
  }
  if (p.detour && (p.detour.t -= dt) <= 0) p.detour = null;
  const goal = p.detour ?? p.next, d = Math.hypot(goal.x - body.x, goal.z - body.z) || 1;
  p.dx = (goal.x - body.x) / d;
  p.dz = (goal.z - body.z) / d;
  // Walk when Gus could see it, hurry when he cannot. The cake is always walked.
  p.breath = Math.max(0, Math.min(RAT.stamina, (p.breath ?? RAT.stamina) + (p.run ? -dt : dt * RAT.regen)));
  if (p.breath <= 0) p.tired = true;
  else if (p.breath > 1) p.tired = false;
  p.run = !p.carry && !p.tired && (p.scared > 0 || near > 13 || gus.stun > 0);
}
