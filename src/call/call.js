// One telephone call. It speaks the messages of Twilio's Conversation Relay on one side (text, play, language, end) and hears the same ones
// (setup, prompt, interrupt, dtmf) from a real phone or from the page that plays one. On the other side is Gus in the building (body.js).
import { LIMITS, MODEL, SILENCE, PACE, VOICES, EARS, BODY, KEYS } from '../../shared/call.js';
import { LOOT } from '../../shared/config.js';
import { read } from './reading.js';
import { newMind, hear, pull, arrive, spot, silence, drift } from './rules.js';
import { createScript, about, claimWords, placeWords, MANAGER, NIBS } from './lines.js';
import { prompt, createReader, slips } from './brain.js';
import { past } from './book.js';

const count = (text) => text.split(/\s+/).filter(Boolean).length;
const BIG = new Set(['splat', 'deliver', 'slip', 'miss', 'free', 'cake']);
const FAST = new Set(['stay', 'knees', 'cheese', 'broom', 'praise', 'insult', 'fire', 'flood', 'rats', 'guest', 'boss', 'delivery', 'broken', 'noise', 'confess', 'trick', 'forget', 'bye']);

export class Call {
  /** send(message) goes to the telephone, show(news) to everybody who watches. sound(name) = the address of a sound file, or null. */
  constructor({ send, line, brain = null, book = null, kind = 'relay', id = null, memory = null, lang = 'en', show = () => {}, sound = () => null, now = Date.now, random = Math.random }) {
    Object.assign(this, { send, line, brain, book, kind, id, memory, lang, show, sound, now, random });
    this.mind = newMind(memory);
    this.script = createScript(memory?.told, random);
    this.history = []; // { who, text, cut }: what was really said and heard
    this.speech = []; // the lines that may still be sounding: { entry, from, until, hold }
    this.phase = 'open';
    this.live = this.turns = this.lines = this.thinking = 0;
    this.lies = [];
    this.stats = { stolen: 0, rescues: 0, answers: [] };
    this.lastWord = now();
    this.wasHome = this.home();
    line.on = (what, data = {}) => this.body(what, data);
  }

  get rooms() {
    return this.line.game.map.rooms.map((r) => r.id);
  }
  home() {
    return this.line.game.items?.filter((i) => i.state === 'home').length ?? 0;
  }
  words(more = {}) {
    return { name: this.mind.name ?? 'my friend', ...more };
  }

  // ---------- speaking ----------

  /** Anything of his that is still sounding stops here; he only remembers as much as had time to sound. */
  overtake() {
    const t = this.now();
    for (const s of this.speech) {
      if (s.hold || s.until <= t) continue;
      const heard = s.entry.text.split(' ').slice(0, Math.max(0, Math.round(((t - s.from) / 1000) * PACE))).join(' ');
      s.until = t;
      if (heard.length < s.entry.text.length) this.trim(s.entry, heard);
    }
    this.speech = this.speech.filter((s) => s.until > t);
  }
  trim(entry, heard) {
    const lost = entry.text.slice(heard.length);
    if (heard.length < entry.text.length * 0.6) this.script.untold(entry.text);
    Object.assign(entry, { text: heard ? `${heard.trim()}…` : '', cut: true });
    if (entry === this.question && lost.includes('?')) this.mind.asked = null; // nobody can be blamed for a question they never heard
    this.show({ k: 'cut', id: entry.id, heard: entry.text });
  }

  /** hold = this line is spoken to its end, and the next one waits for it. after = wait for the line before. */
  begin(who, { hold = false, after = false } = {}) {
    if (!after) this.overtake();
    const from = Math.max(this.now(), ...this.speech.map((s) => s.until), 0), entry = { id: ++this.lines, who, text: '' };
    const s = { entry, from, until: from, hold };
    this.speech.push(s);
    if (who === 'gus') this.history.push(entry);
    const code = who === 'gus' ? (this.lang === 'in' ? VOICES.desi : VOICES.gus).code : VOICES[who].code;
    let first = true;
    return (token, last = false) => {
      entry.text += token;
      s.until = from + (count(entry.text) / PACE) * 1000 + 350;
      this.lastWord = Math.max(this.lastWord, s.until);
      this.send({ type: 'text', token, last, lang: code, interruptible: true, preemptible: !hold && !after });
      this.show({ k: 'say', id: entry.id, who, token, last, first });
      if (last && who === 'gus') this.line.game.all({ t: 'say', who, text: entry.text });
      first = false;
      return s;
    };
  }
  say(who, text, how) {
    return this.begin(who, how)(text, true);
  }
  gus(key, words, how) {
    return this.say('gus', this.script.line(key, this.lang, this.words(words)), how);
  }
  other(who, key, how) {
    const book = (who === 'nibs' ? NIBS : MANAGER), list = book[this.lang]?.[key] ?? book.en[key];
    return this.say(who, Array.isArray(list) ? list[Math.floor(this.random() * list.length)] : list, how);
  }
  play(name) {
    const source = this.sound(name);
    if (source) this.send({ type: 'play', source, loop: 1, preemptible: false, interruptible: true }); // the next words wait until it has sounded
    this.show({ k: 'sound', name });
  }
  speaking() {
    return this.speech.some((s) => s.until > this.now());
  }

  // ---------- listening ----------

  start() {
    this.show({ k: 'start', lang: this.lang, known: !!this.memory, calls: this.memory?.calls ?? 0, brain: this.brain?.name ?? 'script', keys: KEYS });
    this.play('ring');
    this.other('manager', 'open', { hold: true });
    this.line.ring();
    this.mood();
  }

  message(m) {
    if (this.phase === 'over' || !m || typeof m !== 'object') return;
    if (m.type === 'prompt' && m.last !== false) return this.heard(String(m.voicePrompt ?? ''));
    if (m.type === 'prompt') return this.line.hold(); // half a sentence is enough to make him stop
    if (m.type === 'interrupt') return this.interrupt(String(m.utteranceUntilInterrupt ?? ''));
    if (m.type === 'dtmf') return this.key(String(m.digit ?? ''));
    if (m.type === 'error') this.show({ k: 'note', text: `The line reports: ${String(m.description ?? 'an error').slice(0, 160)}` });
  }

  /** The caller talked over him. heard = how far he had got. */
  interrupt(heard) {
    this.stopThinking();
    const t = this.now(), playing = this.speech.filter((s) => s.until > t - 1500), said = heard.trim().replace(/…$/, '');
    let hit = playing.find((s) => said && s.entry.text.startsWith(said)) ?? playing.find((s) => said && s.entry.text.includes(said)) ?? playing[0];
    for (const s of playing) {
      s.until = Math.min(s.until, t);
      if (s === hit) {
        const at = said ? s.entry.text.indexOf(said) : -1, part = at >= 0 ? s.entry.text.slice(0, at + said.length) : said && said.length < s.entry.text.length ? said : '';
        if (part.length < s.entry.text.length) this.trim(s.entry, part);
        hit = null;
      } else if (!hit && s.from >= t) this.trim(s.entry, '');
    }
    this.history = this.history.filter((h) => h.text);
    this.speech = [];
    this.lastWord = t;
    if (this.line.state === 'spot') this.line.hold(), (this.cutAt = t), this.show({ k: 'note', text: 'The caller cuts in. He stops in the doorway.' });
  }

  async heard(raw) {
    const text = raw.replace(/[\u0000-\u001f<>]/g, ' ').trim().split(/\s+/).slice(0, LIMITS.words).join(' ').slice(0, 400);
    this.lastWord = this.now();
    if (!text) return;
    this.show({ k: 'heard', text });
    if (this.phase === 'open') {
      if (!this.chatted) (this.chatted = true), this.other('manager', 'called', { hold: true });
      return;
    }
    if (this.phase !== 'live') return;
    this.stopThinking();
    this.history.push({ who: 'caller', text });
    this.cutAt = null;
    if (++this.turns > LIMITS.turns) return this.finish('end.time');
    this.line.hold();
    const began = this.now(), urgent = this.line.state === 'spot' || this.line.state === 'hunt', hunting = this.line.state === 'hunt', quick = read(text, this.rooms);
    let done = null;
    const judge = (r) => (done ??= this.act(urgent ? pull(this.mind, r, hunting) : hear(this.mind, r, { here: this.line.here(), rooms: this.rooms }), r));
    // When seconds count, or his memory is at stake, the quick reader decides alone.
    const sure = quick.claim === 'forget' || quick.claim === 'bye' || quick.claim === 'trick' || (urgent && FAST.has(quick.claim));
    const turn = (this.thinking = this.lines + this.turns * 1000);
    const allowed = this.brain && !sure && (!this.book || (await this.book.mayThink(this.kind)));
    if (this.thinking !== turn) return;
    if (allowed && (await this.think(turn, quick, judge, began))) return;
    if (this.thinking !== turn || this.phase !== 'live') return;
    this.thinking = 0;
    const d = judge(quick);
    this.speak(d, {}, ['question', 'other', 'greeting'].includes(d.line) ? about(text) : null);
    this.answered(began, 'script');
  }

  stopThinking() {
    this.thinking = 0;
    this.abort?.abort();
    this.out?.('', true); // a sentence that was cut off still has to be closed, or the next one is glued to it
    this.out = null;
  }

  /** Lets the model read and speak. False = it was too slow, too odd or not there, and the script must do it. */
  async think(turn, quick, judge, began) {
    const abort = (this.abort = new AbortController()), current = () => this.thinking === turn && !abort.signal.aborted;
    let out = null, d = null, text = '';
    const reader = createReader({
      rooms: this.rooms,
      decide: (r) => {
        d = judge({ ...r, claim: quick.claim === 'trick' ? 'trick' : r.claim, place: r.place ?? quick.place, who: r.who ?? quick.who });
        if (['hangup', 'forget', 'bye'].includes(d.act)) return null;
        return d.act === 'go' || d.act === 'talk' || d.act === 'ask' || d.act === 'stay' ? 'yes' : 'no';
      },
      say: (piece) => {
        text += piece;
        if (slips(text)) throw new Error('out of character');
        if (!out) (out = this.out = this.begin('gus')), (this.question = d.act === 'ask' ? this.history.at(-1) : null), this.answered(began, this.brain.name);
        out(piece);
      },
    });
    let clock;
    const slow = new Promise((_, no) => (clock = setTimeout(() => out || no(new Error('slow')), MODEL.firstWord))), quitting = new Promise((stop) => abort.signal.addEventListener('abort', stop, { once: true }));
    try {
      const messages = prompt({ ...this.mind, rooms: this.rooms, here: this.line.here(), lang: this.lang, history: this.history, past: past(this.memory), cheese: quick.claim === 'cheese' && this.script.peek('cheese') });
      const run = (async () => {
        for await (const piece of this.brain.stream(messages, abort.signal)) {
          if (!current()) return;
          reader.feed(piece);
        }
        if (current()) reader.end();
      })();
      await Promise.race([run, quitting, slow]);
      if (abort.signal.aborted) return true;
    } catch (e) {
      if (abort.signal.aborted) return true;
      this.show({ k: 'note', text: e.message === 'slow' ? 'The model took too long, so he speaks from his script.' : e.message === 'out of character' ? 'The model left the character, so he speaks from his script.' : 'The model did not answer, so he speaks from his script.' });
      this.stopThinking();
      this.thinking = turn;
      out = null;
    } finally {
      clearTimeout(clock);
    }
    if (!out) return false;
    this.out = null;
    out('', true);
    if (quick.claim === 'cheese') this.script.line('cheese', this.lang);
    this.thinking = 0;
    return true;
  }

  /** Does with his body what was decided, and shows it with the reason. */
  act(d, r = null) {
    this.show({ k: 'decision', act: d.act, why: d.why, worth: d.worth, reasons: d.reasons, place: d.place, reading: r, trust: d.trust, patience: d.patience });
    if (d.lie) this.lies.push(d.lie);
    if (d.act === 'go') this.line.go(d.place);
    if (d.act === 'stay') this.line.talk(), this.stats.rescues++, this.line.game.event('pulled', this.line.game.gus);
    if (d.line === 'pull.no') (this.refused = true), this.line.state === 'spot' && (this.line.t = 0.4);
    this.mood();
    return d;
  }
  /** The script's words for a decision. */
  speak(d, more = {}, key = null) {
    if (d.act === 'forget') return this.forget();
    if (d.act === 'bye' || d.act === 'hangup') return this.finish(d.line);
    const s = this.gus(key ?? d.line, { place: d.place ? placeWords(d.place) : placeWords(this.line.here() ?? 'corridor'), was: d.was, claim: claimWords(this.mind.pending), ...more });
    if (d.act === 'ask') this.question = s.entry;
    return s;
  }
  mood() {
    this.show({ k: 'mood', trust: Math.round(this.mind.trust), patience: Math.round(this.mind.patience), name: this.mind.name, state: this.line.state });
  }
  answered(began, by) {
    const ms = Math.round(this.now() - began);
    this.stats.answers.push(ms);
    this.show({ k: 'answered', ms, by });
  }

  // ---------- the building ----------

  body(what, data) {
    if (this.phase === 'over') return;
    if (what === 'answer') return this.answer();
    if (what === 'over') return this.finish(data.winner === 'rats' ? 'end.stolen' : data.why === 'caged' ? 'end.caged' : 'end.sunrise');
    if (this.phase !== 'live') return;
    if (what === 'arrive') {
      if (data.place === this.tray) return ((this.tray = null), void this.gus('empty.tray', { place: placeWords(data.place) }));
      const d = this.act(arrive(this.mind, data.place, data.found));
      if (d.act === 'leave') this.line.hunt();
      return void this.speak(d);
    }
    if (what === 'back') return this.mood(), void this.gus(data.caught ? 'hunt.caught' : 'hunt.back');
    if (what === 'window') return this.show({ k: 'note', text: `${this.refused ? 'That did not hold him.' : 'Nobody cut in.'} He is after the rat, with the telephone in his hand.` }), (this.refused = false), this.mood();
    if (what === 'spot') {
      if (this.now() - this.began < 9000) return; // let people say hello first
      const d = this.act(spot(this.mind));
      if (d.act === 'shrug') return void (this.speaking() || this.speak(d));
      this.stopThinking();
      const s = this.speak(d, { loot: data.loot.toLowerCase() });
      if (this.phase === 'live') this.line.leave(((s.until - this.now()) / 1000) * 0.5 + BODY.window), this.mood();
      return;
    }
    if (what === 'noise') this.noise(data);
  }

  answer() {
    this.phase = 'live';
    this.began = this.now();
    this.play('pickup');
    const m = this.memory, lie = m?.lies.at(-1);
    const key = !m ? 'new' : !m.name ? 'again' : lie && m.calls % 2 ? 'liar' : m.best > 60 ? 'best' : 'back';
    this.gus(`hello.${key}`, { lie: lie && `${claimWords(lie.claim).toLowerCase()} in the ${placeWords(lie.place)}`, n: m?.best }, { after: true });
    this.mood();
  }

  /** The game breaks into the conversation. Small things wait for a gap, big things do not. */
  noise({ k, loot, place }) {
    const home = this.home();
    if (home > this.wasHome) (this.stats.stolen += home - this.wasHome), (this.wasHome = home);
    const last = this.speech.at(-1);
    if (!BIG.has(k) && (this.thinking || this.mind.absorbed > 0 || (last && this.now() - last.from < 1500))) return;
    if (k === 'splat' || k === 'deliver') this.play(k === 'splat' ? 'splat' : 'crash');
    this.gus(`ev.${k}`, { loot: loot?.toLowerCase(), place }, { after: !!this.thinking });
    if (k === 'splat' && this.line.state === 'talk') {
      // He wants to run to the cake: the caller can still hold him.
      this.show({ k: 'decision', act: 'leave', why: 'The cake is on the floor. He wants to run to it.' });
      this.line.thief = this.line.game.rats().find((p) => p.state === 'free');
      this.line.leave(BODY.window + 2);
      this.mood();
    }
  }

  async forget() {
    if (this.id) await this.book?.forget(this.id);
    Object.assign(this, { memory: null, private: true, lies: [] });
    Object.assign(this.mind, { name: null, names: [], oldLies: [] });
    this.history = [];
    this.show({ k: 'forgot' });
    this.gus('forget');
    this.mood();
  }

  // ---------- keys ----------

  key(digit) {
    this.lastWord = this.now();
    this.show({ k: 'key', digit, means: KEYS[digit] ?? 'Nothing' });
    if (digit === '#') return this.phase === 'live' ? this.finish('bye') : this.hangUp('bye');
    if (digit === '0') return void this.other('manager', 'keys', { hold: true });
    if (digit === '1') return this.play('hiss'), void this.say('nibs', this.whisper(), { hold: true });
    if (digit === '2') {
      this.lang = this.lang === 'in' ? 'en' : 'in';
      this.send({ type: 'language', ttsLanguage: (this.lang === 'in' ? VOICES.desi : VOICES.gus).code, transcriptionLanguage: EARS[this.lang] });
      this.show({ k: 'language', lang: this.lang });
      return void this.other('manager', 'language', { hold: true });
    }
    if (digit === '3') return void this.other('manager', 'called', { hold: true });
    if (digit === '9') return void this.act({ act: 'forget', why: 'Key 9: the caller wants to be forgotten.' }), this.forget();
    if (digit === '6') {
      const last = this.history.findLast((h) => h.who === 'gus' && h.text);
      return void (last && this.say('gus', last.text));
    }
    if (digit === '4' && this.phase === 'live') this.dropTray();
  }

  /** A phone caller's own trick: a real noise, far from the friends. */
  dropTray() {
    if (this.dropped) return void this.other('manager', 'noTray', { hold: true });
    this.dropped = true;
    const { game } = this.line, far = (id) => {
      const p = this.line.pointOf(id);
      return Math.min(...game.rats().map((r) => Math.hypot(r.x - p.x, r.z - p.z)), 99);
    };
    const place = this.rooms.filter((id) => id !== this.line.here()).sort((a, b) => far(b) - far(a))[0];
    this.tray = place;
    this.play('crash');
    game.event('tray', this.line.pointOf(place));
    this.act({ act: 'go', place, why: `A real crash in the ${placeWords(place)}. He does not need convincing.` });
    this.gus('ev.tray', { place: placeWords(place) });
  }

  /** What a friend at a screen would see, in one breath. Made for people who only have the telephone. */
  whisper() {
    const { game } = this.line, t = NIBS[this.lang], rats = game.rats?.() ?? [], fill = (s, w) => s.replace(/\{(\w+)\}/g, (_, k) => w[k]);
    const caged = rats.filter((p) => p.state === 'caged').length, moving = game.items.find((i) => i.carriers.length), left = game.items.filter((i) => i.kind !== 'cake' && i.state !== 'home').length;
    const parts = [t.base, moving && fill(t.carry, { loot: LOOT[moving.kind].name.toLowerCase() }), caged && fill(t.cage, { n: caged }), game.stage === 'cake' ? t.cake : left ? fill(t.left, { n: left }) : null];
    if (this.line.here() && this.phase === 'live') parts.push(fill(t.gus, { place: placeWords(this.line.here()) }));
    if (!moving && !caged) parts.push(t.none);
    parts.push(t.tip[Math.floor(this.random() * t.tip.length)]);
    return parts.filter(Boolean).join(' ');
  }

  // ---------- time ----------

  tick(dt) {
    const t = this.now();
    if (this.phase === 'over') return void (t > this.endAt && this.hangUp(this.why));
    if ((this.age = (this.age ?? 0) + dt) > 60 && this.phase === 'open') return this.finish('end.gone'); // he never got to the telephone
    if (this.phase !== 'live') return;
    this.live += dt;
    if (this.live > LIMITS.seconds) return this.finish('end.time');
    if (this.live > LIMITS.seconds - 30 && !this.warned && !this.thinking) (this.warned = true), this.gus('late', {}, { after: true });
    if (this.line.state === 'talk') {
      const d = drift(this.mind, dt);
      if (d) return this.act(d), this.finish(d.line);
    }
    if (this.cutAt && this.line.state === 'spot' && t - this.cutAt > 2500) (this.cutAt = null), this.gus('held');
    if (((this.beat = (this.beat ?? 0) + dt) > 2)) (this.beat = 0), this.mood();
    if (this.line.state === 'hunt' || this.line.state === 'spot' || this.thinking || this.speaking()) return;
    if ((t - this.lastWord) / 1000 < SILENCE[Math.min(this.mind.quiet, 2)]) return;
    this.lastWord = t;
    this.speak(this.act(silence(this.mind)));
  }

  /** The last line, then the end of the call. */
  finish(key) {
    if (this.phase === 'over') return;
    this.stopThinking();
    const s = this.phase === 'live' ? this.gus(key, {}, { hold: true }) : this.other('manager', 'closed', { hold: true });
    this.phase = 'over';
    this.why = key;
    this.endAt = s.until + (this.kind === 'line' ? 300 : 1800); // on a real line his last words take a little longer than we can know
  }

  /** Puts the phone down, on either side. */
  hangUp(why = 'left') {
    if (this.ended) return;
    this.ended = true;
    this.phase = 'over';
    this.stopThinking();
    this.play('hangup');
    this.line.hangUp();
    this.line.on = () => {};
    const home = this.home(), seconds = Math.round(this.live), { answers } = this.stats;
    this.stats.stolen += Math.max(0, home - this.wasHome);
    const result = { why, seconds, stolen: this.stats.stolen, rescues: this.stats.rescues, best: Math.max(seconds, this.memory?.best ?? 0), forgotten: !!this.private };
    this.show({ k: 'end', ...result, answers: answers.length });
    this.send({ type: 'end', handoffData: JSON.stringify(result) });
    if (this.id && !this.private && this.live > 1) return this.book?.close(this.id, { name: this.mind.name, lies: this.lies, truths: this.mind.truths, seconds, why, told: this.script.told });
  }
}
