import {
  ROUND_TIME, MAX_PLAYERS, NPC_COUNT, RAT, GUS, DRAG, CAGE, SWAY, BODY, FLING, LOOT, GRACE, TUNNEL_RANGE, BOT, nightFor, POWERS, CRUMBS, WHISTLE, LOCKPICK, TWISTS, GAMES, HATS, F, PUBLIC_FLAGS,
} from '../shared/config.js';
import { arena } from '../shared/collide.js';
import { MAPS } from '../shared/maps.js';
import { RULES } from './modes.js';
import { steerRat } from './ratbot.js';
import { rand, pick, dist, angleDiff, randomSpot, makeNpc, scare, stepNpc, makeGus, stepBotGus, fly } from './bots.js';

const INTRO = 8; // Gus is frozen this long so rats can read their role and spread out
const TUNNEL_TIME = 0.7;
const LOAD_WAIT = 25; // the round starts without those who still fetch the map after this
const COUSINS = ['Cousin Nibs', 'Cousin Truffle', 'Cousin Pesto'];
const round2 = (n) => Math.round(n * 100) / 100;
const shuffle = (list) => list.map((v) => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map((p) => p[1]);
const num = (v, max) => (Number.isFinite(v) ? Math.max(-max, Math.min(max, v)) : 0);

/**
 * How fast `count` rats drag loot that wants `need` rats: 0 = stuck, 1 = full speed.
 * TODO(human): this decides how much the game rewards teamwork. The line below is a working default; make it yours.
 */
export function dragStrength(count, need) {
  return Math.min(1, (count / need) ** 1.5);
}

export class Game {
  constructor(send) {
    this.send = send;
    this.players = new Map();
    this.phase = 'lobby';
    this.bots = new Map(); // rats without a person
    this.options = { bot: false, level: 'normal', map: 'hotel', mode: 'heist' };
    this.map = arena(this.options.map);
    this.rules = RULES.heist;
    this.scores = new Map(); // survives a dropped connection
    this.gusTurns = new Map();
    this.twist = null;
    this.rounds = 0;
    this.clock = 0;
    this.seats = 0;
    this.line = null; // Gus on the telephone (src/call/body.js)
    this.watch = null; // hears everything rats hear, without playing
  }

  // ---------- people ----------

  join(id, name, hat) {
    const old = this.players.get(id);
    if (old) {
      // Same person on a new connection: keep their role and place in the round.
      Object.assign(old, { name, hat, awayUntil: null, epoch: old.epoch + 1 });
      this.send(id, { t: 'welcome', id: old.seat });
      if (this.phase === 'play') this.sendRound();
      this.lobby();
      return true;
    }
    if (this.players.size >= MAX_PLAYERS) return false;
    // id is the player's secret key; everybody else only ever sees the seat number.
    const seat = ++this.seats;
    this.players.set(id, { id, seat, name, hat, role: null, epoch: 0, flags: 0 });
    this.send(id, { t: 'welcome', id: seat });
    if (this.phase === 'play') {
      this.spawnRat(this.players.get(id), pick(this.map.homes));
      const p = this.players.get(id);
      p.held = 0;
      if (this.tally) p.team = this.rats().filter((r) => r !== p && r.team).length * 2 > this.rats().length - 1 ? 0 : 1;
      this.sendRound();
    }
    this.lobby();
    return true;
  }

  /** Connection lost: keep the seat warm for a while. A bot stands in for an absent Gus. */
  away(id) {
    const p = this.players.get(id);
    if (!p) return;
    p.awayUntil = this.clock + GRACE;
    this.lobby();
  }

  leave(id) {
    const p = this.players.get(id);
    if (!p) return;
    this.players.delete(id);
    if (this.phase === 'play') {
      if (p.role === 'gus') Object.assign(this.gus, { pid: null, goal: null, target: null });
      else this.letGo(p), this.rules.lost?.(this, p);
      if (!this.rats().some((r) => !r.bot)) this.phase = 'lobby';
      else this.sendRound();
    }
    this.lobby();
  }

  host() {
    return this.players.keys().next().value;
  }

  /** People and bot rats. */
  everyone() {
    return [...this.players.values(), ...this.bots.values()];
  }

  rats() {
    return this.everyone().filter((p) => p.role === 'rat');
  }

  addBot(team) {
    const n = this.bots.size, id = 'bot' + n;
    const p = { id, seat: -1 - n, name: COUSINS[n % COUSINS.length], hat: pick(HATS), bot: true, epoch: 0, flags: 0 };
    this.bots.set(id, p);
    this.spawnRat(p, pick(this.map.spawns));
    p.team = team;
    return p;
  }

  all(msg) {
    for (const id of this.players.keys()) this.send(id, msg);
    this.watch?.(msg);
  }

  event(k, at, extra) {
    this.line?.heard(k, at, extra);
    this.all({ t: 'ev', k, x: round2(at.x), z: round2(at.z), ...extra });
  }

  /** For things that would tell Gus which rats are players. */
  ratEvent(k, at, extra) {
    for (const p of this.rats()) this.send(p.id, { t: 'ev', k, x: round2(at.x), z: round2(at.z), ...extra });
    this.watch?.({ t: 'ev', k, x: round2(at.x), z: round2(at.z), ...extra });
  }

  lobby() {
    this.all({
      t: 'lobby', phase: this.phase, host: this.players.get(this.host())?.seat, ...this.options,
      players: [...this.players.values()].map((p) => ({ id: p.seat, name: p.name, hat: p.hat, away: !!p.awayUntil, score: this.scores.get(p.id) ?? 0 })),
    });
  }

  message(id, m) {
    const p = this.players.get(id);
    if (!p) return;
    if (m.t === 'busy') return void ((p.busy = !!m.v), this.tryStart()); // still fetching the map
    const playing = this.phase === 'play' && p.role;
    if (m.t === 'm' && playing) this.steer(p, m);
    else if (m.t === 'a' && playing) p.role === 'gus' ? this.swing() : this.ratAction(p);
    else if (m.t === 'u' && playing) p.role === 'gus' ? this.whistle() : this.usePower(p);
    else if (m.t === 'sq' && playing) {
      if (this.time - (p.lastSqueak ?? -9) > 0.4) this.event('squeak', p.role === 'gus' ? this.gus : p, { gus: p.role === 'gus' });
      p.lastSqueak = this.time;
    } else if (id === this.host() && this.phase !== 'play') {
      if (m.t === 'opt') {
        if (typeof m.bot === 'boolean') this.options.bot = m.bot;
        if (Object.hasOwn(BOT, m.level)) this.options.level = m.level;
        if (Object.hasOwn(MAPS, m.map)) this.options.map = m.map;
        if (Object.hasOwn(GAMES, m.mode)) this.options.mode = m.mode;
        this.lobby();
      } else if (m.t === 'start' && !this.starting) this.starting = LOAD_WAIT, this.tryStart();
    }
  }

  // ---------- round setup ----------

  /** Starts as soon as everybody has the map, or when the wait is over. */
  tryStart() {
    if (!this.starting) return;
    const waiting = [...this.players.values()].filter((p) => p.busy && !p.awayUntil);
    if (waiting.length && this.starting > 0.01) return this.all({ t: 'wait', names: waiting.map((p) => p.name) });
    this.start();
  }

  start() {
    this.starting = 0;
    this.bots.clear();
    this.map = arena(this.options.map);
    this.mode = this.options.mode;
    this.rules = { ...RULES[this.mode], ...this.options.rules }; // a night of the one-player campaign brings its own (portal/nights.js)
    this.tally = this.crown = null;
    const people = [...this.players.values()];
    this.phase = 'play';
    this.stage = 'steal';
    this.time = 0;
    this.cage = pick(this.map.cages);
    this.rescue = 0;
    this.catches = 0;
    this.sway = { x: 0, z: 0, vx: 0, vz: 0 };
    this.splat = 0;
    this.butter = [];
    this.crumbs = [];
    this.nextCrumb = 0;
    this.freeze = 0; // counts down from warn + hold
    this.whistleIn = INTRO + 6;
    if (this.options.twist !== undefined) this.twist = this.options.twist;
    else if (this.rounds++) this.twist = pick(Object.keys(TWISTS).filter((t) => t !== this.twist));
    this.eids = shuffle(Array.from({ length: 200 }, (_, i) => i + 1));

    // The Gus role goes to whoever has had it least; small groups get the bot.
    const turns = (p) => this.gusTurns.get(p.id) ?? 0;
    const human = this.options.bot || people.length < 3 ? null : shuffle(people).sort((a, b) => turns(a) - turns(b))[0];
    this.gus = { ...makeGus(this.map.gus), stun: INTRO, pid: human?.id ?? null };
    const spawns = shuffle(this.map.spawns);
    people.forEach((p, i) => {
      if (p !== human) return this.spawnRat(p, spawns[i]);
      this.gusTurns.set(p.id, turns(p) + 1);
      Object.assign(p, { role: 'gus', epoch: p.epoch + 1, budget: 0, flags: 0, stats: newStats() });
    });
    // A few ordinary rats start beside the players, the rest are spread over the hotel.
    this.npcs = Array.from({ length: NPC_COUNT * (this.twist === 'convention' ? 2 : 1) }, (_, i) => makeNpc(this.eids.pop(), spawns[people.length + i] ?? randomSpot(this.map)));

    this.items = this.rules.items(this, this.rats().length);
    this.rules.start?.(this);
    const seconds = human ? ROUND_TIME : nightFor(this.options.level, people.length);
    this.night = this.left = this.rules.night?.(seconds, this.rats().length) ?? seconds;
    if (this.twist === 'crumbs') for (const p of this.rats()) this.givePower(p);
    this.sendRound();
    this.lobby();
  }

  makeItem(kind, at) {
    return { kind, ...LOOT[kind], x: at.x, z: at.z, yaw: rand(0, 6.28), vx: 0, vz: 0, spin: 0, state: 'free', carriers: [] };
  }

  spawnRat(p, at) {
    Object.assign(p, {
      role: 'rat', eid: this.eids.pop(), x: at.x, z: at.z, yaw: 0, state: 'free', carry: null, dx: 0, dz: 0, run: false,
      safe: 0, power: null, fx: {}, budget: 1, flags: 0, epoch: p.epoch + 1, stats: newStats(), team: null, held: 0, heardFor: 0,
    });
  }

  sendRound() {
    const rats = this.rats();
    const friends = Object.fromEntries(rats.map((p) => [p.eid, { name: p.name, hat: p.hat, ...(p.team === null ? {} : { team: p.team }) }]));
    const gus = this.gus.pid ? this.players.get(this.gus.pid).name : null;
    for (const p of this.players.values()) {
      const me = p.role === 'gus' ? this.gus : p;
      this.send(p.id, {
        t: 'round', role: p.role, gus, eid: p.eid, e: p.epoch, x: me.x, z: me.z, yaw: me.yaw, cage: this.cage,
        loot: this.items.map((i) => i.kind), rats: rats.length, night: this.night, map: this.map.id, mode: this.mode, team: p.team ?? null, level: this.gus.pid ? null : this.options.level,
        // Gus must not learn which rats are players, so only rats get this list.
        friends: p.role === 'rat' ? friends : null, power: p.power ?? null, twist: this.twist,
      });
    }
    this.watch?.({ t: 'round', role: 'watch', cage: this.cage, loot: this.items.map((i) => i.kind), rats: rats.length, night: this.night, map: this.map.id, mode: this.mode, friends, twist: this.twist });
  }

  /** A bot rat walks here on the server; people walk on their own screens. */
  moveBot(p, dt) {
    if (p.role !== 'rat') return;
    steerRat(this, p, dt);
    if (this.phase !== 'play' || p.state !== 'free' || p.carry) return;
    const v = (p.run ? RAT.run * (p.fx.zoom ? POWERS.zoom.speed : 1) : RAT.walk) * dt;
    Object.assign(p, this.map.move(p.x, p.z, p.dx * v, p.dz * v, RAT.r));
    if (Math.hypot(p.dx, p.dz) > 0.1) p.yaw = Math.atan2(p.dx, p.dz);
  }

  // ---------- player input ----------

  steer(p, m) {
    p.heard = this.time;
    p.dx = num(m.dx, 1);
    p.dz = num(m.dz, 1);
    p.run = !!m.run;
    const body = p.role === 'gus' ? this.gus : p;
    if (m.e !== p.epoch) return; // sent before the last teleport
    body.yaw = num(m.yaw, 1000);
    if (p.role === 'rat' && (p.state !== 'free' || p.carry)) return;
    const x = num(m.x, 50), z = num(m.z, 50);
    const d = Math.hypot(x - body.x, z - body.z);
    if (d < 0.001) return;
    const step = Math.min(d, p.budget);
    const at = this.map.move(body.x, body.z, ((x - body.x) / d) * step, ((z - body.z) / d) * step, p.role === 'gus' ? GUS.r : RAT.r, p.role === 'gus');
    p.budget -= step;
    body.x = at.x;
    body.z = at.z;
    if (Math.hypot(x - at.x, z - at.z) > 0.8) this.teleport(p, body);
  }

  /** Moves a player's own character from the server side; older client positions are then ignored. */
  teleport(p, at) {
    const body = p.role === 'gus' ? this.gus : p;
    body.x = at.x;
    body.z = at.z;
    p.epoch++;
    this.send(p.id, { t: 'fix', e: p.epoch, x: round2(at.x), z: round2(at.z) });
  }

  ratAction(p) {
    if (p.state === 'caged' && this.time - (p.lastPick ?? -9) >= 1 / LOCKPICK.maxPerSecond) {
      p.lastPick = this.time;
      this.rescue += LOCKPICK.perPress;
    }
    if (p.state !== 'free') return;
    if (p.carry) return this.letGo(p);
    if (this.rules.act?.(this, p)) return;
    const item = this.items
      .filter((i) => i.state === 'free' && !(i.kind === 'cake' && this.splat > 0) && dist(p, i) < i.r + DRAG.grabRange && this.map.open(p.x, p.z, i.x, i.z))
      .sort((a, b) => dist(p, a) - dist(p, b))[0];
    if (item) {
      p.carry = item;
      p.slot = Math.atan2(p.x - item.x, p.z - item.z) - item.yaw; // the paws stay on this side of it
      p.gap = dist(p, item);
      item.carriers.push(p);
      return this.event('grab', item);
    }
    for (const { a, b } of this.map.tunnels) {
      const [from, to] = dist(p, a) < TUNNEL_RANGE ? [a, b] : dist(p, b) < TUNNEL_RANGE ? [b, a] : [];
      if (!from) continue;
      p.state = 'hidden';
      p.exit = { at: to, t: TUNNEL_TIME };
      return this.event('tunnel', from);
    }
  }

  // ---------- power-ups ----------

  givePower(p, kind = pick(Object.keys(POWERS))) {
    if (p.power) return;
    p.power = kind;
    this.send(p.id, { t: 'power', kind });
  }

  usePower(p) {
    const kind = p.power;
    if (!kind || p.state !== 'free') return;
    p.power = null;
    const { time } = POWERS[kind];
    if (kind === 'butter') this.butter.push({ x: p.x, z: p.z, t: time });
    else if (kind === 'decoy') {
      const n = makeNpc(this.eids.pop(), { x: p.x, z: p.z });
      Object.assign(n, { decoy: time, run: time, bait: true, wait: 0, yaw: p.yaw });
      this.npcs.push(n);
    } else p.fx[kind] = time;
    this.send(p.id, { t: 'power', kind: null, used: kind });
    this.ratEvent('power', p, { kind });
  }

  runPowers(dt, rats) {
    for (const p of rats) for (const k in p.fx) if ((p.fx[k] -= dt) <= 0) delete p.fx[k];
    this.npcs = this.npcs.filter((n) => {
      if (n.decoy === undefined) return true;
      n.decoy -= dt;
      n.run = n.decoy;
      if (n.decoy > 0 || n.dazed > 0) return true;
      this.ratEvent('poof', n);
      return false;
    });
    const g = this.gus;
    this.butter = this.butter.filter((b) => {
      b.t -= dt;
      if (g.stun <= 0 && dist(g, b) < POWERS.butter.r) {
        this.stunGus(POWERS.butter.slip);
        return false;
      }
      return b.t > 0;
    });
    this.nextCrumb -= dt;
    const party = this.twist === 'crumbs' ? 2.5 : 1, wait = CRUMBS.respawn / party;
    if (this.crumbs.length < CRUMBS.count * party && this.nextCrumb <= 0) {
      let spot = randomSpot(this.map);
      for (let i = 0; i < 20 && rats.some((r) => dist(r, spot) < 5); i++) spot = randomSpot(this.map);
      this.crumbs.push(spot);
      this.nextCrumb = this.time < 1 ? 0 : wait;
    }
    this.crumbs = this.crumbs.filter((c) => {
      const p = rats.find((r) => r.state === 'free' && !r.power && dist(r, c) < CRUMBS.range);
      if (!p) return true;
      this.nextCrumb = Math.max(this.nextCrumb, wait);
      this.ratEvent('crumb', c);
      this.givePower(p);
      return false;
    });
  }

  letGo(p) {
    const item = p.carry;
    if (!item) return;
    p.carry = null;
    item.carriers = item.carriers.filter((c) => c !== p);
    this.teleport(p, p);
    this.event('drop', item);
  }

  // ---------- Gus ----------

  swing() {
    const g = this.gus;
    if (g.stun > 0 || g.cooldown > 0) return;
    g.cooldown = GUS.cooldown;
    g.swing = 0.35;
    this.event('swing', g);
    const off = (r) => Math.abs(angleDiff(Math.atan2(r.x - g.x, r.z - g.z), g.yaw));
    const hit = this.targets()
      .filter((r) => dist(g, r) < GUS.reach && (off(r) < GUS.arc || dist(g, r) < 0.8) && this.map.open(g.x, g.z, r.x, r.z))
      .sort((a, b) => off(a) + dist(g, a) * 0.4 - off(b) - dist(g, b) * 0.4)[0];
    for (const n of this.npcs) if (n !== hit && !(n.dazed > 0) && dist(g, n) < 5) scare(n, g);
    if (!hit) return;
    this.event('whack', hit);
    const away = Math.atan2(hit.x - g.x, hit.z - g.z) + rand(-0.3, 0.3);
    hit.fly = { vx: Math.sin(away) * FLING.speed, vz: Math.cos(away) * FLING.speed, spin: rand(-14, 14), t: FLING.time };
    if (hit.npc) {
      hit.dazed = 3.5;
      return this.stunGus(g.pid ? GUS.slip : BOT[this.options.level].slip);
    }
    this.letGo(hit);
    this.rules.lost?.(this, hit);
    hit.state = 'flung';
  }

  whistle() {
    if (this.gus.stun > 0 || this.whistleIn > 0) return;
    this.whistleIn = WHISTLE.cooldown;
    this.freeze = WHISTLE.warn + WHISTLE.hold;
    this.event('whistle', this.gus);
  }

  /** Catches a family of one or two can still survive; null for bigger ones. */
  livesLeft() {
    const lives = CAGE.lives[this.rats().length];
    return lives ? Math.max(0, lives - this.catches) : null;
  }

  stunGus(seconds) {
    const g = this.gus;
    g.stun = seconds;
    g.target = null;
    if (g.pid) this.teleport(this.players.get(g.pid), g);
    this.event('slip', g);
  }

  /** Every rat Gus could hit right now, players and ordinary ones alike. */
  targets() {
    return [...this.rats().filter((p) => p.state === 'free' && p.safe <= 0 && !p.fx.ghost), ...this.npcs.filter((n) => !(n.dazed > 0))];
  }

  capture(p) {
    this.letGo(p);
    p.fly = null;
    p.state = 'caged';
    p.fx = {};
    p.cagedFor = 0;
    p.stats.caught++;
    if (this.gus.pid) this.players.get(this.gus.pid).stats.catches++;
    this.teleport(p, { x: this.cage.x + rand(-0.4, 0.4), z: this.cage.z + rand(-0.4, 0.4) });
    this.catches++;
    const rats = this.rats(), left = this.livesLeft();
    this.event('caught', this.cage, { name: p.name, left });
    if (rats.every((r) => r.state === 'caged') && !(left > 0)) this.end('gus', 'caged');
  }

  // ---------- simulation ----------

  tick(dt) {
    this.clock += dt;
    for (const p of [...this.players.values()]) if (p.awayUntil && this.clock > p.awayUntil) this.leave(p.id);
    if (this.starting) (this.starting = Math.max(0.01, this.starting - dt)), this.tryStart();
    if (this.phase !== 'play') return;
    this.time += dt;
    this.left -= dt;
    const g = this.gus, rats = this.rats();

    for (const p of this.bots.values()) this.moveBot(p, dt);
    if (this.phase !== 'play') return;
    for (const p of this.everyone()) {
      // No news from a player means hands off, not "keep pulling".
      if (this.time - (p.heard ?? 0) > 0.6) Object.assign(p, { dx: 0, dz: 0, run: false });
      const speed = p.role === 'gus' ? (g.stun > 0 ? 0 : GUS.speed) : RAT.run * (p.fx.zoom ? POWERS.zoom.speed : 1);
      p.budget = Math.min(4, p.budget + speed * 1.2 * dt); // spare budget absorbs network hiccups
    }
    for (const p of rats) {
      p.safe -= dt;
      if (p.state === 'flung' && !fly(this.map, p, dt)) {
        this.capture(p);
        if (this.phase !== 'play') return;
      }
      if (p.state === 'hidden' && (p.exit.t -= dt) <= 0) {
        p.state = 'free';
        this.teleport(p, p.exit.at);
        this.event('tunnel', p);
      }
      const moving = Math.hypot(p.dx, p.dz) > 0.1;
      p.spotted = p.heardFor > 0 || (moving && p.state === 'free' && this.freeze > 0 && this.freeze < WHISTLE.hold - 0.4);
      p.flags = (p.run && moving && !p.carry && p.state === 'free' ? F.RUN : 0) | (p.carry ? F.CARRY : 0) |
        (p.state === 'caged' ? F.CAGED : 0) | (p.state === 'hidden' ? F.HIDDEN : 0) | (p.state === 'flung' ? F.FLUNG | F.DAZED : 0) |
        (p.fx.ghost ? F.GHOST : 0) | (p.fx.zoom ? F.ZOOM : 0) | (p.fx.mighty ? F.MIGHTY : 0) | (this.rules.flags?.(this, p) ?? 0);
    }
    this.whistleIn -= dt;
    this.freeze -= dt;
    const frozen = this.freeze > 0 && this.freeze < WHISTLE.hold;
    for (const n of this.npcs) {
      if (!frozen || n.dazed > 0 || n.decoy) stepNpc(this.map, n, dt);
      else n.flags = 0;
    }
    if (!frozen) this.spreadOut(dt, rats);
    this.runPowers(dt, rats);

    g.stun -= dt;
    g.cooldown -= dt;
    g.swing -= dt;
    if ((!g.pid || this.players.get(g.pid).awayUntil) && g.stun <= 0 && !this.line?.step(dt)) {
      const places = [...this.items.filter((i) => i.state === 'free'), ...(rats.some((r) => r.state === 'caged') ? [this.cage] : [])];
      const level = BOT[this.options.level];
      const eyes = this.twist === 'blackout' ? { ...level, sight: level.sight * 0.6 } : level;
      if (stepBotGus(this.map, g, eyes, this.targets(), places, dt, rats.length)) this.swing();
      if (!g.target && this.whistleIn < -level.whistle) this.whistle();
    }

    this.dragItems(dt, rats.length);
    if (this.phase === 'play') this.runCage(dt, rats);
    if (this.phase === 'play') this.rules.tick?.(this, dt, rats);
    if (this.phase === 'play' && this.left <= 0) this.rules.sunrise ? this.rules.sunrise(this) : this.end('gus', 'sunrise');
    if (this.phase === 'play') this.snapshot();
  }

  /** Ordinary rats step aside instead of standing inside other rats. */
  spreadOut(dt, rats) {
    const all = [...this.npcs, ...rats.filter((r) => r.state === 'free')];
    for (const n of this.npcs) for (const r of all) {
      const d = dist(n, r);
      if (r === n || d > 0.55 || n.dazed > 0) continue;
      const a = d > 0.01 ? Math.atan2(n.x - r.x, n.z - r.z) : n.eid;
      Object.assign(n, this.map.move(n.x, n.z, Math.sin(a) * dt * 1.2, Math.cos(a) * dt * 1.2, RAT.r));
    }
    for (const n of this.npcs) for (const i of this.items) {
      const d = dist(n, i), gap = i.r + 0.2;
      if (i.state === 'home' || d > gap || d < 0.01 || n.fly) continue;
      Object.assign(n, this.map.move(n.x, n.z, ((n.x - i.x) / d) * (gap - d), ((n.z - i.z) / d) * (gap - d), RAT.r));
    }
  }

  /** Loot is a sliding, turning body: rats pull on it where they hold it, weight and friction do the rest. */
  dragItems(dt, ratCount) {
    const { move, homes } = this.map;
    this.splat -= dt;
    const loose = this.items.filter((i) => i.state !== 'home');
    for (const item of loose) {
      const n = item.carriers.length, cake = item.kind === 'cake', weight = this.rules.weight?.(this, item) ?? Math.min(item.need, ratCount);
      const v0x = item.vx, v0z = item.vz;
      let rush = false, idle = true;
      if (n) {
        const pull = item.carriers.reduce((s, p) => s + (p.fx.mighty ? POWERS.mighty.pull : 1), 0);
        const zoom = item.carriers.some((p) => p.fx.zoom) ? POWERS.zoom.drag : 1;
        rush = cake && item.carriers.some((p) => p.run && Math.hypot(p.dx, p.dz) > 0.3);
        const top = (cake ? DRAG.cakeSpeed : DRAG.speed) * dragStrength(pull, weight) * (rush ? 1.6 : 1) * zoom;
        const grip = 1 - Math.exp(-dt / (BODY.lag * item.need * (cake ? 1.6 : 1)));
        let fx = 0, fz = 0, torque = 0;
        for (const p of item.carriers) {
          const len = Math.max(1, Math.hypot(p.dx, p.dz)), dx = p.dx / len, dz = p.dz / len, a = item.yaw + p.slot;
          fx += dx / n;
          fz += dz / n;
          // Sideways part of the pull, seen from the middle. A rat that pushes from behind steers to stay behind.
          const behind = Math.sin(a) * dx + Math.cos(a) * dz < -0.5 * Math.hypot(dx, dz);
          torque += ((Math.cos(a) * dx - Math.sin(a) * dz) * (behind ? -1 : 1)) / n;
        }
        item.vx += (fx * top - item.vx) * grip;
        item.vz += (fz * top - item.vz) * grip;
        item.spin += (torque * BODY.turn - item.spin * BODY.turnDamp) * dt / Math.sqrt(item.need);
        idle = Math.hypot(fx, fz) < 0.1;
      }
      if (idle) {
        const v = Math.hypot(item.vx, item.vz), k = v ? Math.max(0, v - (cake ? BODY.roll : BODY.slide) * dt) / v : 0;
        item.vx *= k;
        item.vz *= k;
        item.spin *= Math.exp(-dt * 6);
      }
      const to = move(item.x, item.z, item.vx * dt, item.vz * dt, item.r * 0.75, item.tall);
      // Whatever a wall took away comes back as a small bounce.
      const lostX = item.vx - (to.x - item.x) / dt, lostZ = item.vz - (to.z - item.z) / dt;
      if (Math.hypot(lostX, lostZ) > 0.15) {
        item.vx -= lostX * (1 + BODY.bounce);
        item.vz -= lostZ * (1 + BODY.bounce);
        if (Math.hypot(lostX, lostZ) > 1.2) this.event('bump', item);
      }
      item.x = to.x;
      item.z = to.z;
      item.yaw += item.spin * dt;
      for (const other of loose) this.collide(item, other);
      for (const p of item.carriers) {
        p.gap += Math.max(-BODY.reach * dt, Math.min(BODY.reach * dt, item.r + 0.3 - p.gap));
        const a = item.yaw + p.slot, sx = Math.sin(a), sz = Math.cos(a), paws = () => move(item.x, item.z, sx * p.gap, sz * p.gap, RAT.r * 0.5);
        let at = paws();
        // A rat caught between the loot and a wall holds the loot off. Rats at its sides squeeze past instead, or doors would be too narrow.
        const ox = at.x - item.x - sx * p.gap, oz = at.z - item.z - sz * p.gap, o = Math.hypot(ox, oz);
        if (o > 0.01 && Math.abs(sx * item.vx + sz * item.vz) > 0.7 * Math.hypot(item.vx, item.vz)) {
          Object.assign(item, move(item.x, item.z, ox, oz, item.r * 0.75, item.tall));
          const into = Math.min(0, (item.vx * ox + item.vz * oz) / o);
          item.vx -= (into * ox) / o;
          item.vz -= (into * oz) / o;
          at = paws();
        }
        p.x = at.x;
        p.z = at.z;
        p.yaw = Math.atan2(item.x - at.x, item.z - at.z);
      }
      if (cake) this.swayCake(item, (item.vx - v0x) / dt, (item.vz - v0z) / dt, rush, dt);
      const home = item.state === 'free' && homes.find((h) => dist(item, h) < h.r + item.r * 0.4);
      if (home) {
        this.deliver(item, home);
        if (this.phase !== 'play') return;
      }
    }
  }

  /** Two pieces of loot that touch push each other apart, the lighter one more. */
  collide(a, b) {
    const { move } = this.map;
    const d = dist(a, b), gap = (a.r + b.r) * 0.8;
    if (a === b || d >= gap || d < 0.001) return;
    const nx = (b.x - a.x) / d, nz = (b.z - a.z) / d, share = a.need / (a.need + b.need), closing = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
    Object.assign(b, move(b.x, b.z, nx * (gap - d) * share, nz * (gap - d) * share, b.r * 0.75, b.tall));
    Object.assign(a, move(a.x, a.z, -nx * (gap - d) * (1 - share), -nz * (gap - d) * (1 - share), a.r * 0.75, a.tall));
    if (closing <= 0) return;
    b.vx += nx * closing * share * 1.2;
    b.vz += nz * closing * share * 1.2;
    a.vx -= nx * closing * (1 - share) * 1.2;
    a.vz -= nz * closing * (1 - share) * 1.2;
  }

  /** The tower leans against every push of the trolley and springs back. Past the limit it falls. */
  swayCake(cake, ax, az, rush, dt) {
    const s = this.sway, v = Math.hypot(cake.vx, cake.vz);
    if (this.splat > 0) return void Object.assign(s, { x: 0, z: 0, vx: 0, vz: 0 });
    if (rush && v > 0.4) {
      const push = Math.sin(this.time * Math.sqrt(SWAY.stiff)) * SWAY.gallop;
      ax += (cake.vx / v) * push;
      az += (cake.vz / v) * push;
    }
    const cap = (a) => Math.max(-14, Math.min(14, a));
    s.vx += (-SWAY.stiff * s.x - SWAY.damp * s.vx - cap(ax)) * dt;
    s.vz += (-SWAY.stiff * s.z - SWAY.damp * s.vz - cap(az)) * dt;
    s.x += s.vx * dt;
    s.z += s.vz * dt;
    if (Math.hypot(s.x, s.z) < SWAY.limit) return;
    this.splat = SWAY.splat;
    for (const p of [...cake.carriers]) this.letGo(p);
    this.event('splat', cake, { dx: round2(s.x), dz: round2(s.z) });
  }

  deliver(item, home) {
    for (const p of [...item.carriers]) {
      p.stats.delivered++;
      this.letGo(p);
      if (item.kind !== 'cake') this.givePower(p);
    }
    item.state = 'home';
    if (item.kind !== 'cake') this.event('deliver', home, { kind: item.kind });
    this.rules.home(this, item, home);
  }

  runCage(dt, rats) {
    const caged = rats.filter((p) => p.state === 'caged');
    const helpers = rats.filter((p) => p.state === 'free' && !p.carry && dist(p, this.cage) < CAGE.rescueRange);
    if (!caged.length) return void (this.rescue = 0);
    const picking = caged.some((p) => this.time - (p.lastPick ?? -9) < 0.6);
    this.rescue = Math.max(0, this.rescue + (helpers.length || (picking ? 0 : -0.5)) * dt);
    for (const p of caged) p.cagedFor += dt;
    // With nobody left to help, a small family wriggles out by itself.
    const alone = caged.length === rats.length && caged.every((p) => p.cagedFor > CAGE.soloEscape);
    if (this.rescue < CAGE.rescueTime && !alone) return;
    this.rescue = 0;
    for (const h of helpers) h.stats.rescues += caged.length;
    for (const p of caged) {
      p.state = 'free';
      p.safe = 2;
      const a = rand(0, 6.28);
      this.teleport(p, this.map.move(this.cage.x, this.cage.z, Math.sin(a) * 1.5, Math.cos(a) * 1.5, RAT.r));
    }
    this.event('free', this.cage);
  }

  snapshot() {
    const g = this.gus;
    const rats = [...this.rats(), ...this.npcs].sort((a, b) => a.eid - b.eid);
    const base = {
      t: 's', T: Math.round(this.time * 1000), left: Math.ceil(this.left), ph: this.stage,
      g: [round2(g.x), round2(g.z), round2(g.yaw), g.stun > 0 ? round2(g.stun) : 0, g.swing > 0 ? 1 : 0],
      it: this.items.map((i) => [round2(i.x), round2(i.z), round2(i.yaw), i.state === 'free' ? 1 : i.state === 'home' ? 2 : 0, i.carriers.length]),
      cr: round2(this.rescue / CAGE.rescueTime), w: round2(Math.hypot(this.sway.x, this.sway.z) / SWAY.limit), tl: [round2(this.sway.x), round2(this.sway.z)], sp: this.splat > 0 ? 1 : 0,
      fz: this.freeze > 0 ? round2(this.freeze) : 0,
      b: this.butter.map((b) => [round2(b.x), round2(b.z)]),
      m: this.rules.view?.(this) ?? null,
      ...(this.line && { cl: this.line.view() }),
    };
    const row = (r, mask) => [r.eid, round2(r.x), round2(r.z), round2(r.yaw), r.flags & mask];
    const forRats = { ...base, r: rats.map((r) => row(r, 1023)), c: this.crumbs.map((c) => [round2(c.x), round2(c.z)]) };
    const forGus = { ...base, m: this.rules.view?.(this, true) ?? null, wh: Math.max(0, Math.ceil(this.whistleIn)), r: rats.filter((r) => !(r.flags & (F.GHOST | F.HIDDEN))).map((r) => row(r, PUBLIC_FLAGS)), c: [] };
    for (const p of this.players.values()) this.send(p.id, p.role === 'gus' ? forGus : forRats);
    this.watch?.(forRats);
  }

  /** champion: the one rat that won (King Rat). team: the family that won (Rival Families). */
  end(winner, why, champion = null, team = null) {
    this.phase = 'end';
    this.line?.over(winner, why);
    const won = (p) => (p.role === 'gus') === (winner === 'gus') && (!champion || p === champion) && (team === null || p.team === team);
    for (const p of this.players.values()) {
      if (won(p)) this.scores.set(p.id, (this.scores.get(p.id) ?? 0) + 1);
    }
    const stats = this.everyone().filter((p) => p.role).map((p) => ({ name: p.name, role: p.role, team: p.team ?? null, held: Math.floor(p.held ?? 0), won: won(p), ...p.stats }));
    for (const p of this.players.values()) this.send(p.id, { t: 'end', winner, why, mode: this.mode, won: won(p), champion: champion?.name ?? null, team, left: Math.max(0, Math.ceil(this.left)), stats });
    this.watch?.({ t: 'end', winner, why, mode: this.mode, left: Math.max(0, Math.ceil(this.left)) });
    this.lobby();
  }
}

const newStats = () => ({ delivered: 0, rescues: 0, caught: 0, catches: 0 });
