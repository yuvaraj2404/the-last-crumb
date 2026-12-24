// The telephone side of one room: who watches, who is on the line, and a hotel that keeps itself going when nobody plays.
import { Call } from './call.js';
import { Line } from './body.js';
import { createBrain } from './brain.js';
import { MANAGER } from './lines.js';
import { RULES } from '../modes.js';
import { dist } from '../bots.js';
import { LOOT } from '../../shared/config.js';

// A room without players: three cousins with a long list, so that there is time for a conversation. PAUSE = seconds between two nights. MOST = people who may look in at once.
const COUSINS = 3, THINGS = 7, PAUSE = 9, MOST = 20;
const NAP = 22; // seconds a cousin catches its breath after every haul: Gus has to be kept busy for longer than one joke

/** The heist with cousins in it. It uses the same door as the one-player nights: options.rules. */
const SHOW = {
  items(game, rats) {
    const list = RULES.heist.items(game, Math.max(rats, COUSINS)), cake = list.pop(), kinds = Object.keys(LOOT).filter((k) => k !== 'cake' && !list.some((i) => i.kind === k));
    const spots = game.map.loot.filter((s) => list.every((i) => dist(i, s) > 1) && game.map.homes.every((h) => dist(h, s) > 9));
    while (list.length < THINGS && kinds.length && spots.length) list.push(game.makeItem(kinds.splice(Math.floor(Math.random() * kinds.length), 1)[0], spots.splice(Math.floor(Math.random() * spots.length), 1)[0]));
    return [...list, cake];
  },
  start(game) {
    while (game.bots.size < COUSINS) game.addBot(null);
  },
  aim(game, p) {
    if (p.stats.delivered !== p.hauls) (p.nap = p.hauls === undefined ? 0 : game.time + NAP * (0.7 + Math.random() * 0.6)), (p.hauls = p.stats.delivered);
    return p.nap > game.time ? { stay: true } : RULES.heist.aim(game, p);
  },
};

export class Office {
  /** room = { game, start() } of the worker; desk = the book, asked over the wire. */
  constructor(room, env = {}, desk = null) {
    Object.assign(this, { room, env, desk, watchers: new Set(), call: null, news: [], pause: 0, brain: createBrain(env) });
  }
  get busy() {
    return this.watchers.size > 0 || !!this.call;
  }

  tell(msg) {
    const text = JSON.stringify(msg);
    for (const ws of this.watchers) {
      try {
        ws.send(text);
      } catch {}
    }
  }
  show(news) {
    if (news.k === 'start') this.news = [];
    this.news.push(news);
    if (this.news.length > 160) this.news.splice(1, 40);
    this.tell({ t: 'call', ...news });
  }

  /** Makes the room's game carry a telephone. */
  wire() {
    const { game } = this.room;
    if (game.line) return;
    new Line(game);
    // A person who plays Gus must not find out here which rats are players.
    game.watch = (msg) => game.gus?.pid || this.tell(msg);
  }

  /** Somebody looks in without playing. */
  watch(ws) {
    this.wire();
    this.watchers.add(ws);
    this.open();
    const { game } = this.room;
    if (this.watchers.size > MOST) return this.watchers.delete(ws), ws.close(1013, 'full');
    if (game.phase === 'play') {
      // Only the newcomer needs to hear how the night began.
      const { send } = game, before = this.watchers;
      this.watchers = new Set([ws]);
      game.send = () => {};
      game.sendRound();
      Object.assign(game, { send });
      this.watchers = before;
    }
    ws.send(JSON.stringify({ t: 'hello', phase: game.phase, code: this.code, brain: this.brain?.name ?? 'script', people: game.players.size }));
    for (const n of this.call ? this.news : []) ws.send(JSON.stringify({ t: 'call', ...n, old: true }));
    this.room.start();
    const gone = () => this.watchers.delete(ws);
    ws.addEventListener('close', gone);
    ws.addEventListener('error', gone);
  }

  /** Starts a night with bot rats when no people are here to do it. */
  open() {
    const { game } = this.room;
    if (game.phase === 'play' || game.players.size) return;
    Object.assign(game.options, { bot: true, mode: 'heist', rules: SHOW });
    game.start();
    delete game.options.rules; // people who start the next night here get the ordinary games
  }

  /** A telephone at the door: from = who rings (only ever used for the hash). Messages are Conversation Relay's. */
  dial(ws, kind) {
    this.wire();
    let call = null, asked = false, gone = false, second = 0, n = 0;
    const send = (m) => {
      try {
        ws.send(JSON.stringify(m));
      } catch {}
    };
    ws.addEventListener('message', async ({ data }) => {
      const now = Math.floor(Date.now() / 1000);
      if (now !== second) (second = now), (n = 0);
      if (typeof data !== 'string' || data.length > 4000 || ++n > 30) return;
      let m;
      try {
        m = JSON.parse(data);
      } catch {
        return;
      }
      if (call) return call.message(m);
      if (m?.type !== 'setup' || asked) return;
      asked = true;
      call = await this.begin(m, kind, send);
      if (gone) end(); // hung up while the desk was looking in its book
    });
    const end = () => {
      gone = true;
      call?.hangUp('left');
      if (call && this.call === call) this.call = null;
    };
    ws.addEventListener('close', end);
    ws.addEventListener('error', end);
  }

  async begin(m, kind, send) {
    const { game } = this.room, lang = m.customParameters?.lang === 'in' ? 'in' : 'en';
    const no = (why) => {
      send({ type: 'text', token: MANAGER.en[why], last: true, interruptible: false });
      this.show({ k: 'refused', text: MANAGER.en[why] });
      send({ type: 'end', handoffData: JSON.stringify({ why }) });
      return null;
    };
    if (this.taken || (this.call && !this.call.ended)) return no('busy');
    this.open();
    this.room.start();
    if (game.phase !== 'play') return no('closed');
    if (game.gus.pid) return no('human');
    // The number itself goes no further than this line: the desk makes a hash of it and forgets it.
    this.taken = true;
    const known = await Promise.resolve(this.desk ? this.desk.open(`${kind}:${m.from ?? 'nobody'}`, kind) : { id: null, memory: null }).finally(() => (this.taken = false));
    if (!known) return no('limit');
    this.call = new Call({
      send, line: game.line, brain: this.brain, book: this.desk, kind, id: known.id, memory: known.memory, lang,
      show: (news) => this.show(news), sound: (name) => (this.host ? `https://${this.host}/call/${name}.wav` : null),
    });
    this.call.start();
    return this.call;
  }

  /** After every tick of the game. */
  tick(dt) {
    const { game } = this.room;
    this.call?.tick(dt);
    if (this.call?.phase === 'live' && game.phase !== 'play') this.call.finish('end.gone'); // the last player left in the middle of it
    if (this.call?.ended) this.call = null;
    if (game.phase === 'play' || !this.watchers.size || game.players.size) return void (this.pause = 0);
    if ((this.pause += dt) > PAUSE && !this.call) (this.pause = 0), this.open();
  }
}
