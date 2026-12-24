// Gus in the building while he is on the telephone. The usual bot walks him when this one does not.
import { BODY, PHONES } from '../../shared/call.js';
import { GUS, F, LOOT } from '../../shared/config.js';
import { dist, nextStep, angleDiff, pick, rand } from '../bots.js';

const toward = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);

/** Attaches itself to a game as game.line. on(what, data) tells the call: ring, answer, arrive, spot, window, back, noise, over. */
export class Line {
  constructor(game, on = () => {}) {
    Object.assign(this, { game, on, state: 'idle', goal: null, place: null, t: 0, next: null, think: 0, calm: 0, blind: 0, seen: new Set(), text: '', kept: 0 });
    game.line = this;
  }
  get stand() {
    return PHONES[this.game.map.id];
  }
  get spot() {
    const { x, z } = this.stand;
    return this.game.map.resolve(x, z + 0.95, GUS.r, true);
  }
  get busy() {
    return this.state !== 'idle';
  }

  ring() {
    Object.assign(this, { state: 'ring', goal: this.spot, think: 0, t: 0, kept: 0, seen: new Set() });
    this.game.event('ring', this.stand);
  }
  hangUp() {
    if (!this.busy) return;
    const { gus } = this.game;
    if (this.state !== 'ring') this.game.event('hangup', gus);
    Object.assign(this, { state: 'idle', text: '' });
    Object.assign(gus, { goal: null, target: null, think: 0, pause: 0 });
  }

  /** The point he walks to when somebody names a room. */
  pointOf(place) {
    const { map, cage } = this.game;
    if (place === 'cage') return map.resolve(cage.x, cage.z + 1.8, GUS.r, true);
    if (place === 'cake') return map.resolve(map.cake.x, map.cake.z + 1.8, GUS.r, true);
    const r = map.rooms.find((q) => q.id === place);
    return r && map.resolve((r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2, GUS.r, true);
  }
  go(place) {
    Object.assign(this, { state: 'go', place, goal: this.pointOf(place), think: 0, t: 0 });
  }
  /** He has seen one. The caller has a few seconds. */
  leave(seconds = BODY.window) {
    Object.assign(this, { state: 'spot', t: seconds });
  }
  /** Somebody cut in: he stops and listens, but not for long. */
  hold() {
    if (this.state === 'spot') this.t = Math.max(this.t, BODY.held);
  }
  hunt() {
    Object.assign(this, { state: 'hunt', t: BODY.hunt, caught: false });
    if (this.thief) Object.assign(this.game.gus, { goal: { x: this.thief.x, z: this.thief.z }, think: 0, pause: 0, target: this.thief.eid, memory: 2.5, react: 0.2 });
  }
  /** Pulled back, or there is nothing more to do where he went. */
  talk() {
    Object.assign(this, { state: 'talk', goal: null, rest: 3 });
  }

  here() {
    return this.game.map.roomAt(this.game.gus)?.id ?? null;
  }
  thieves(within) {
    const { gus, map } = this.game;
    return this.game.rats().filter((p) => p.state === 'free' && !p.fx.ghost && p.flags & (F.CARRY | F.RUN) && dist(p, gus) < within && map.sees(gus.x, gus.z, p.x, p.z)).sort((a, b) => dist(a, gus) - dist(b, gus));
  }

  /** Returns true when it moved Gus, false when the usual bot should. */
  step(dt) {
    if (!this.busy) return false;
    const g = this.game.gus;
    this.calm -= dt;
    this.blind -= dt;
    if (this.state !== 'hunt') Object.assign(g, { target: null, memory: 0 }), this.kept += dt;
    if (this.state === 'ring') {
      if ((this.t -= dt) <= 0) (this.t = 3), this.game.event('ring', this.stand);
      if (!this.walk(dt)) return true;
      this.game.event('pickup', this.stand);
      this.talk();
      this.on('answer');
      return true;
    }
    if (this.state === 'hunt') {
      if (this.game.gus.target) this.t = Math.max(this.t, 2.5);
      if ((this.t -= dt) > 0 && !this.caught) return false;
      this.talk();
      this.on('back', { caught: this.caught });
      return true;
    }
    if (this.state === 'spot') {
      if (this.thief) g.yaw += angleDiff(toward(g, this.thief), g.yaw) * Math.min(1, dt * 5);
      if ((this.t -= dt) <= 0) this.hunt(), this.on('window');
      return true;
    }
    if (this.state === 'go' && this.walk(dt)) Object.assign(this, { state: 'look', t: BODY.look });
    if (this.state === 'look') {
      g.yaw += dt * 2.2;
      if ((this.t -= dt) <= 0) {
        const place = this.place, rats = this.game.rats().filter((p) => p.state === 'free' && dist(p, g) < BODY.sight && this.game.map.sees(g.x, g.z, p.x, p.z));
        this.thief = rats.sort((a, b) => dist(a, g) - dist(b, g))[0];
        this.talk();
        this.on('arrive', { place, found: rats.length > 0 });
      }
      return true;
    }
    if (this.state === 'talk') this.stroll(dt);
    this.watch();
    return true;
  }

  /** Loot with legs, near enough to see. Each rat and thing catches his eye once in a while, not every tick. */
  watch() {
    if (this.blind > 0) return;
    const p = this.thieves(BODY.sight).find((r) => r.flags & F.CARRY && Math.abs(angleDiff(toward(this.game.gus, r), this.game.gus.yaw)) < 1.5);
    if (!p) return;
    this.blind = BODY.blind;
    this.calm = BODY.calm;
    this.thief = p;
    this.on('spot', { loot: LOOT[p.carry.kind].name });
  }

  /** Nobody stands still on the telephone. A few steps, a look round, a few steps back. */
  stroll(dt) {
    const { map, gus } = this.game;
    if ((this.rest -= dt) > 0) return void (gus.yaw += Math.sin(this.game.time * 0.8) * dt * 0.6);
    if (!this.goal) {
      const near = map.loot.filter((s) => dist(s, gus) > 2 && dist(s, gus) < 12), busy = this.game.rats().find((p) => p.state === 'free' && p.carry);
      // He does not know why, but his feet do.
      if (busy && this.blind <= 0 && Math.random() < BODY.nose) near.sort((a, b) => dist(a, busy) - dist(b, busy)).splice(1);
      this.goal = near.length ? map.resolve(...Object.values(pick(near)), GUS.r, true) : this.spot;
    }
    if (this.walk(dt, BODY.stroll)) Object.assign(this, { goal: null, rest: rand(2, 5) });
  }

  /** One step along the way; true when he is there. */
  walk(dt, speed = BODY.walk) {
    const g = this.game.gus, { map } = this.game;
    if (dist(g, this.goal) < 0.35) return true;
    if ((this.think -= dt) <= 0) (this.next = nextStep(map, g, this.goal)), (this.think = 0.2);
    const to = toward(g, this.next), step = Math.min(speed * dt, dist(g, this.next) || 0.01);
    const p = map.move(g.x, g.z, Math.sin(to) * step, Math.cos(to) * step, GUS.r, true);
    this.stuck = dist(g, p) < step * 0.1 ? (this.stuck ?? 0) + dt : 0;
    g.yaw += angleDiff(to, g.yaw) * Math.min(1, dt * 7);
    g.x = p.x;
    g.z = p.z;
    return this.stuck > 1.5; // furniture won, so this is near enough
  }

  /** Everything that happens in the building passes here; he reacts to what he could hear or see. */
  heard(k, at, extra = {}) {
    if (!this.busy || this.state === 'ring') return;
    const g = this.game.gus;
    if (k === 'whack' && this.state === 'hunt') return;
    if (k === 'caught' && this.state === 'hunt') return void (this.caught = true);
    if (k === 'splat' || k === 'cake' || k === 'free' || k === 'slip') return this.on('noise', { k: k === 'slip' && this.state === 'hunt' ? 'miss' : k });
    if (this.state === 'hunt' || this.state === 'spot' || this.calm > 0) return;
    const near = dist(at, g), item = k === 'deliver' ? extra.kind : at.kind;
    const hears = { deliver: 99, bump: 9, squeak: 9, grab: BODY.ear * 1.6 }[k];
    if (!hears || near > hears || extra.gus) return;
    if (k === 'grab' && this.seen.has(at)) return;
    if (k === 'grab') this.seen.add(at);
    this.calm = BODY.calm;
    this.on('noise', { k, loot: item && LOOT[item].name });
  }

  over(winner, why) {
    if (this.busy) this.on('over', { winner, why });
  }

  /** For the snapshot: what he is doing, where the telephone stands, what he is saying. */
  view() {
    return { st: this.state, at: [this.stand.x, this.stand.z], place: this.state === 'go' || this.state === 'look' ? this.place : null, t: this.state === 'spot' ? Math.round(this.t * 10) / 10 : 0 };
  }
}
