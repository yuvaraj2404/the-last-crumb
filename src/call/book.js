// The night desk's book: who rang before, and how often today. No telephone number is ever written in it.
// store = { get, put, delete, list } (a Durable Object's storage, or a stand-in in the tests).
import { LIMITS } from '../../shared/call.js';

const DAY = 86400e3;
const hex = (buffer) => [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, '0')).join('');

export class Book {
  constructor(store, now = Date.now) {
    Object.assign(this, { store, now });
  }

  /** A secret of this book alone. Without it a hash of a phone number could be guessed by trying all numbers. */
  async salt() {
    if (this.key) return this.key;
    let salt = await this.store.get('salt');
    if (!salt) await this.store.put('salt', (salt = hex(crypto.getRandomValues(new Uint8Array(32)).buffer)));
    return (this.key = await crypto.subtle.importKey('raw', new TextEncoder().encode(salt), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']));
  }
  async hash(from) {
    return hex(await crypto.subtle.sign('HMAC', await this.salt(), new TextEncoder().encode(String(from)))).slice(0, 32);
  }

  today() {
    return Math.floor(this.now() / DAY);
  }
  async count(name, add = 0) {
    const day = this.today(), c = await this.store.get(`count:${name}`), n = c?.day === day ? c.n : 0;
    if (add) await this.store.put(`count:${name}`, { day, n: n + add });
    return n + add;
  }

  /** Is there room for one more call? kind: relay = Twilio, line = the page's own. One more may be counted with it. */
  async mayCall(id, kind, count) {
    const all = kind === 'line' ? ['calls:line', LIMITS.pagePerDay] : ['calls', LIMITS.perDay];
    if ((await this.count(all[0])) >= all[1] || (await this.count(`c:${id}`)) >= LIMITS.perCaller) return false;
    if (count) await this.count(all[0], 1), await this.count(`c:${id}`, 1);
    return true;
  }
  /** Browser passes: counted by a hash of the address they are asked from. */
  async mayAsk(from) {
    const name = `c:${await this.hash(from)}`;
    if ((await this.count('calls')) >= LIMITS.perDay || (await this.count(name)) >= LIMITS.perCaller * 2) return false;
    await this.count(name, 1);
    return true;
  }
  /** Takes one reply of the language model from today's allowance. */
  async mayThink(kind) {
    if ((await this.count('model')) >= LIMITS.modelTurns * (kind === 'line' ? LIMITS.pageShare : 1)) return false;
    await this.count('model', 1);
    return true;
  }

  /** Counts the call and gives back what is known: { id, memory } or null when it is too much for today. */
  async open(from, kind = 'relay') {
    const id = await this.hash(from);
    if (!(await this.mayCall(id, kind, true))) return null;
    let memory = await this.store.get(`who:${id}`);
    if (memory && this.now() - memory.last > LIMITS.keepDays * DAY) await this.forget(id), (memory = null);
    await this.sweep();
    return { id, memory: memory ?? null };
  }
  /** note = { name, lies, truths, seconds, why, told, stolen } of the call that just ended. */
  async close(id, note) {
    const old = (await this.store.get(`who:${id}`)) ?? { calls: 0, lies: [], truths: 0, best: 0, told: [], first: this.now() };
    await this.store.put(`who:${id}`, {
      ...old, calls: old.calls + 1, last: this.now(), name: note.name ?? old.name ?? null, lies: [...old.lies, ...note.lies].slice(-6), truths: old.truths + note.truths,
      best: Math.max(old.best, note.seconds), lastSeconds: note.seconds, why: note.why, told: note.told,
    });
  }
  async forget(id) {
    await this.store.delete(`who:${id}`);
  }

  /** Once a day: old callers and old counts go. */
  async sweep() {
    if ((await this.store.get('swept')) === this.today()) return;
    await this.store.put('swept', this.today());
    for (const [key, v] of await this.store.list({ prefix: 'who:' })) if (this.now() - v.last > LIMITS.keepDays * DAY) await this.store.delete(key);
    for (const [key, v] of await this.store.list({ prefix: 'count:c:' })) if (v.day !== this.today()) await this.store.delete(key);
    for (const [key, v] of await this.store.list({ prefix: 'room:' })) if (this.now() - v.at > DAY / 4) await this.store.delete(key);
  }

  // ---------- rooms by keypad: the four letters of a room code as four digits ----------
  async list(code) {
    await this.store.put(`room:${digits(code)}`, { code, at: this.now() });
  }
  async room(keys) {
    const r = /^\d{4}$/.test(keys) && (await this.store.get(`room:${keys}`));
    return r && this.now() - r.at < DAY / 4 ? r.code : null;
  }
}

const PAD = 'ABC2DEF3GHI4JKL5MNO6PQRS7TUV8WXYZ9';
/** The key on a telephone that carries each letter. */
export const digits = (code) => [...code.toUpperCase()].map((c) => PAD.slice(PAD.indexOf(c)).match(/\d/)[0]).join('');

/** One sentence for the language model about earlier calls. */
export function past(m) {
  if (!m) return '';
  const lies = m.lies.slice(-2).map((l) => `${l.claim} in the ${l.place}`);
  return [`rang ${m.calls} time${m.calls > 1 ? 's' : ''} before`, m.name && `as ${m.name}`, lies.length && `and lied about ${lies.join(' and ')}`, m.truths && 'and gave a good tip once'].filter(Boolean).join(' ') + `. Longest call ${m.best} seconds.`;
}
