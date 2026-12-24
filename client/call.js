// The page for ringing Gus: the live hotel, the call, and every decision with its reason.
// What it shows of the call always comes from the room, whether the caller uses this page's line, Twilio in the browser, or a real phone.
import { KEYS } from '../shared/call.js';
import { arena } from '../shared/collide.js';
import { createAudio } from './audio.js';
import { createView } from './view.js';
import { setDetail } from './kit.js';
import { loadAssets, loadMap } from './assets.js';
import { createHud, makeIcons, $ } from './hud.js';
import { createWatch } from './watch.js';
import { openLine, createEars } from './line.js';

const phone = matchMedia('(pointer: coarse)').matches, narrow = matchMedia('(max-width: 760px)');
const el = (tag, cls, text) => Object.assign(document.createElement(tag), { className: cls ?? '', textContent: text ?? '' });
const keep = (k, make) => {
  try {
    return localStorage.getItem(k) ?? (localStorage.setItem(k, make()), localStorage.getItem(k));
  } catch {
    return make(); // private mode: he will not know this caller again
  }
};
const visitor = keep('visitor', () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join(''));
const code = /^#[A-Za-z]{4}$/.test(location.hash) ? location.hash.slice(1).toUpperCase() : Array.from({ length: 4 }, () => 'BCDFGHJKLMNPQRSTVWXZ'[Math.floor(Math.random() * 20)]).join('');
history.replaceState(null, '', '#' + code);

let line = null, real = null, info = {}, lang = 'en', sound = true, watch = null, audio = null, ws = null, tries = 0, inCall = false, over = false;

// ---------- the conversation ----------

const talk = $('#talk'), rows = new Map(), speeds = [];
const down = () => (talk.scrollTop = talk.scrollHeight);
function row(cls, who, text = '') {
  const li = el('li', cls);
  if (who) li.append(el('span', 'who', who));
  li.append(el('p', '', text));
  talk.append(li);
  while (talk.children.length > 120) talk.firstChild.remove();
  down();
  return li;
}
const NAMES = { gus: 'Gus', manager: 'Night manager', nibs: 'Cousin Nibs, whispering' };
const DOES = { ring: 'He is walking to the telephone.', talk: 'He is talking, not hunting.', spot: 'He has seen a rat!', hunt: 'He is after a rat, telephone in hand.', look: 'He is looking round.', idle: 'He is hunting.' };
const VERDICT = { go: 'He goes', talk: 'He listens', doubt: 'He doubts it', ask: 'He asks', leave: 'He wants to go', shrug: 'He saw nothing', stay: 'He stays', forget: 'Forgotten', bye: 'He says goodbye', hangup: 'He hangs up' };

function slip(m) {
  const li = el('li', `slip ${['doubt', 'hangup', 'leave'].includes(m.act) ? 'no' : ''}`), top = el(m.reasons?.length ? 'summary' : 'p'), change = [m.trust && `trust ${m.trust > 0 ? '+' : ''}${m.trust}`, m.patience && `patience ${m.patience > 0 ? '+' : ''}${m.patience}`].filter(Boolean).join(', ');
  top.append(el('strong', '', `${VERDICT[m.act] ?? m.act}. `), m.why ?? '', change ? ` (${change})` : '');
  if (m.reasons?.length) {
    const d = el('details'), ul = el('ul');
    for (const [n, text] of m.reasons) {
      const r = el('li');
      r.append(el('b', '', (n > 0 ? '+' : '') + n), text);
      ul.append(r);
    }
    d.append(top, ul);
    li.append(d);
  } else li.append(top);
  talk.append(li);
  down();
}

function news(m) {
  if (m.k === 'start') {
    talk.replaceChildren();
    rows.clear();
    speeds.length = 0;
    $('#speed').textContent = 'Answer time: nothing measured yet.';
    phase(true);
    row('note', '', m.known ? `He knows this caller: ${m.calls} ${m.calls === 1 ? 'call' : 'calls'} before.` : 'He has never heard this caller before.');
    row('note', '', m.brain === 'script' ? 'No language model on this copy: Gus speaks from his script. The rules are the same.' : `His words are written by ${m.brain}. What he does is decided by the rules.`);
  } else if (m.k === 'say') {
    let r = rows.get(m.id);
    if (!r) rows.set(m.id, (r = row(m.who, NAMES[m.who])));
    r.lastChild.textContent += m.token;
    down();
  } else if (m.k === 'cut') {
    const p = rows.get(m.id)?.lastChild;
    if (!p || p.querySelector('s')) return;
    const all = p.textContent, heard = m.heard.replace(/…$/, '');
    p.replaceChildren(heard, el('s', '', all.slice(heard.length)));
    p.title = 'He only remembers what was heard.';
  } else if (m.k === 'heard') row('me', '', m.text);
  else if (m.k === 'decision') slip(m);
  else if (m.k === 'note') row('note', '', m.text);
  else if (m.k === 'key') row('note', '', `Key ${m.digit}: ${m.means}.`);
  else if (m.k === 'forgot') row('note', '', 'Everything about this caller is deleted, and nothing of this call will be kept.');
  else if (m.k === 'refused') row('manager', NAMES.manager, m.text);
  else if (m.k === 'mood') {
    for (const k of ['trust', 'patience']) {
      $('#' + k).style.width = `${m[k]}%`;
      $('#' + k).classList.toggle('low', m[k] < 25);
      $(`#${k}n`).textContent = m[k];
    }
  } else if (m.k === 'answered') {
    speeds.push(m.ms);
    const sorted = [...speeds].sort((a, b) => a - b), model = m.by === 'script' ? 'from the script' : `from ${m.by}`;
    $('#speed').textContent = `Answer time ${m.ms} ms, ${model}. Middle of ${speeds.length}: ${sorted[Math.floor((speeds.length - 1) / 2)]} ms.`;
    $('#speed').title = 'Measured on the server, from the moment the words arrive to the first word sent back. Speech recognition and the voice itself come on top.';
  } else if (m.k === 'end') finished(m);
}

function finished(m) {
  phase(false);
  const good = m.why === 'end.stolen', box = $('#result');
  box.hidden = false;
  box.firstElementChild.textContent = good ? 'The rats got the cake' : m.seconds < 5 ? 'That was quick' : `You kept him for ${m.seconds} seconds`;
  box.lastElementChild.textContent = [good && `You kept him for ${m.seconds} seconds.`, `The rats took ${m.stolen} ${m.stolen === 1 ? 'thing' : 'things'} while he talked.`, m.rescues && `You pulled him back ${m.rescues === 1 ? 'once' : `${m.rescues} times`}.`, m.best > m.seconds && `Your best is ${m.best} seconds.`].filter(Boolean).join(' ');
}

/** Before a call, or in one. */
function phase(calling) {
  inCall = calling;
  document.body.classList.toggle('calling', calling);
  $('#before').hidden = calling;
  $('#during').hidden = $('#mood').hidden = !calling;
  if (calling) $('#result').hidden = true;
  else (line = real = null), ($('#ring').textContent = 'Ring Gus again'), ($('#keypad').hidden = true), $('#keys').setAttribute('aria-expanded', false);
  for (const id of ['#type', '#ideas', '#mic', '#sound']) $(id).hidden = calling && !line;
  $('#ring').disabled = !watch;
  ideas();
}

// ---------- ideas for people who do not know what to say ----------

const TOPICS = { en: ['How are your knees tonight?', 'What happened in 1987?', 'Tell me about Deborah, your broom.', 'You are the best caretaker in the city.'], in: ['Aapke ghutne kaise hain?', '1987 mein kya hua tha?', 'Deborah kaisi hai, aapki jhadu?', 'Aap mahaan ho, Gus ji!'] };
const LURES = { en: ['There is water in the {p}!', 'I heard a noise in the {p}.', 'Someone is locked in the {p}!', 'Help! Fire in the {p}!'], in: ['{p} mein paani aa raha hai!', '{p} mein kuch awaaz aayi.', '{p} mein koi mehmaan ro raha hai!', 'Jaldi! {p} mein aag lagi hai!'] };
const HOLD = { en: ['Wait! What about 1987?', 'Gus, stop! Your knees!', 'Hold on, how is Deborah?'], in: ['Ruko! 1987 mein kya hua tha?', 'Mat jao! Aapke ghutne!', 'Suniye, Deborah kaisi hai?'] };
let shown = '', turn = 0, rooms = [];
function ideas() {
  const spot = watch?.state?.st === 'spot', key = `${inCall}${spot}${turn}${lang}`;
  if (key === shown) return;
  shown = key;
  const lure = (i) => LURES[lang][(turn + i) % 4].replace('{p}', rooms[(turn * 2 + i) % rooms.length] ?? 'pantry');
  const list = spot ? HOLD[lang] : [lure(0), TOPICS[lang][turn % 4], lure(1), TOPICS[lang][(turn + 1) % 4]];
  $('#ideas').replaceChildren(...list.map((text) => Object.assign(el('button', '', text), { type: 'button', onclick: () => say(text) })));
}
function say(text) {
  if (!line || !text.trim()) return;
  line.say(text.trim());
  turn++;
  ideas();
}

// ---------- ringing ----------

const close = (why) => {
  line = real = null;
  if (why === 'lost') $('#trouble').textContent = 'The line went dead. Ring again.';
  setTimeout(() => inCall && !line && !real && phase(false), 1500); // the room usually says so first
};
function ringPage() {
  audio.unlock();
  window.speechSynthesis?.getVoices();
  $('#trouble').textContent = '';
  $('#ring').disabled = true;
  line = openLine({
    code, visitor, lang, sound,
    on: { open: () => phase(true), speaking: () => {}, firstSound: (ms) => row('note', '', `Heard after ${Math.round(ms)} ms, measured in this browser from your last word to his first sound.`), close },
  });
}
async function ringReal() {
  audio.unlock();
  $('#trouble').textContent = '';
  $('#ring').disabled = true;
  $('#ring').textContent = 'Asking for a line…';
  try {
    const r = await fetch('/phone/token', { method: 'POST', body: JSON.stringify({ visitor }) });
    if (!r.ok) throw new Error(r.status === 429 ? 'You have used today’s calls. The page’s own line still works.' : 'The phone company does not answer.');
    const { token } = await r.json(), voice = '/voice.js', { ring } = await import(voice);
    real = await ring({ token, room: code, lang, on: { ringing() {}, open: () => phase(true), close, error: (text) => (($('#trouble').textContent = text), close()) } });
  } catch (e) {
    $('#trouble').textContent = e.message;
    phase(false);
  }
}

$('#ring').onclick = () => (info.browser ? ringReal() : ringPage());
$('#ringpage').onclick = ringPage;
$('#hang').onclick = () => (line ?? real)?.hangUp();
$('#type').onsubmit = (e) => (e.preventDefault(), say($('#words').value), ($('#words').value = ''));
$('#help').onclick = () => $('#guide').showModal();
$('#sound').onclick = () => {
  sound = !sound;
  if (line) line.sound = sound;
  $('#sound').setAttribute('aria-pressed', sound);
  $('#sound').textContent = sound ? 'Voices on' : 'Voices off';
};
$('#keys').onclick = () => (($('#keypad').hidden = !$('#keypad').hidden), $('#keys').setAttribute('aria-expanded', !$('#keypad').hidden), down());
for (const k in KEYS) {
  const b = Object.assign(el('button'), { type: 'button', onclick: () => (line ?? real)?.key(k) });
  b.append(el('b', '', k), KEYS[k]);
  $('#keypad').append(b);
}
for (const b of document.querySelectorAll('[data-lang]')) b.onclick = () => {
  lang = b.dataset.lang;
  for (const o of document.querySelectorAll('[data-lang]')) o.setAttribute('aria-checked', o === b);
};
for (const b of document.querySelectorAll('[data-look]')) b.onclick = () => {
  watch?.look(b.dataset.look);
  for (const o of document.querySelectorAll('[data-look]')) o.setAttribute('aria-checked', o === b);
};

const ears = createEars({
  lang: () => lang,
  heard(text, last) {
    $('#words').value = last ? '' : text;
    if (last) say(text);
  },
  error: (why) => row('note', '', why === 'not-allowed' ? 'The browser may not use the microphone. Typing works just as well.' : 'The browser did not understand. Typing works just as well.'),
});
if (!ears) $('#mic').disabled = true, ($('#mic').textContent = 'No microphone'), ($('#mic').title = 'This browser cannot turn speech into text. Typing works just as well.');
else {
  const on = () => line && (line.cutIn(), ears.start(), $('#mic').classList.add('on')), off = () => $('#mic').classList.contains('on') && (ears.stop(), $('#mic').classList.remove('on'));
  $('#mic').onpointerdown = (e) => (e.currentTarget.setPointerCapture(e.pointerId), on());
  $('#mic').onpointerup = $('#mic').onpointercancel = off;
  $('#mic').onkeydown = (e) => (e.key === ' ' || e.key === 'Enter') && !e.repeat && (e.preventDefault(), on());
  $('#mic').onkeyup = off;
}

// ---------- the room ----------

function connect() {
  ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/phone/watch/${code}`);
  ws.onmessage = ({ data }) => {
    const m = JSON.parse(data);
    tries = 0;
    if (m.t === 'call') return news(m);
    if (m.t === 'round' && m.map !== watch.map) return location.reload(); // friends in the room chose another place
    if (m.t === 'round') over = false;
    if (m.t === 'end') over = true;
    watch.onMessage(m);
  };
  ws.onclose = () => setTimeout(connect, Math.min(8000, 500 * 2 ** tries++));
}

let wasSpot = 0;
setInterval(() => {
  const s = watch?.state;
  if (!s) return;
  const spot = s.st === 'spot' && inCall;
  $('#leaving').hidden = !spot;
  document.body.classList.toggle('late', spot);
  if (spot) (wasSpot = Math.max(wasSpot, s.t)), ($('#leaving b').style.width = `${(s.t / wasSpot) * 100}%`);
  else wasSpot = 0;
  const text = over ? 'The night is over.' : s.st === 'go' ? `He is on his way to the ${s.place}.` : DOES[s.st] ?? '';
  if ($('#doing').textContent !== text) $('#doing').textContent = text;
  ideas();
}, 150);

async function begin() {
  if (phone) setDetail(0.6);
  fetch(`/phone/info/${code}`).then((r) => r.json()).then((i) => {
    info = i;
    $('#ringpage').hidden = !i.browser;
    $('#how').textContent = i.browser ? `Uses your microphone.${i.number ? ` Or ring ${i.number} from any phone and press ${[...i.keys].join(' ')}.` : ''}` : 'This rings over the page’s own line: type, or hold the microphone button. The same code answers real calls.';
  }).catch(() => {});
  const id = (await fetch(`/ws/${code}`).then((r) => r.json()).catch(() => null))?.map, map = arena(id), done = [0, 0];
  const show = (i) => (p) => ((done[i] = p), ($('#ring').textContent = `Opening the hotel… ${Math.round((done[0] * 0.25 + done[1] * 0.75) * 100)}%`));
  const [, file] = await Promise.all([loadAssets(show(0), phone), loadMap(map.id, show(1), phone)]);
  $('#ring').textContent = 'Lighting the candles…';
  const icons = await makeIcons();
  audio = createAudio();
  const view = await createView($('#game'), phone, (...a) => audio.play(...a), icons.portraits), hud = createHud(icons);
  // The hotel's middle belongs in the part of the picture that the desk leaves free.
  const shift = () => {
    const w = innerWidth, h = innerHeight, desk = $('#desk').getBoundingClientRect();
    if (narrow.matches) view.camera.setViewOffset(w, h, 0, Math.round((h - desk.top) / 2), w, h);
    else view.camera.setViewOffset(w, h, Math.round(desk.width / 2), 0, w, h);
  };
  addEventListener('resize', shift);
  await view.setMap(map, file);
  shift();
  watch = createWatch({ map, view, audio, hud });
  watch.map = map.id;
  rooms = map.rooms.map((r) => r.id);
  if (new URLSearchParams(location.search).has('debug')) window.game = { view, watch, get line() { return line; } };
  $('#room').replaceChildren(`Hotel ${code}. `, Object.assign(el('a', '', 'Join it as a rat'), { href: `/#${code}`, target: '_blank', rel: 'noopener' }), ', or send that link to friends.');
  $('#ring').textContent = 'Ring Gus';
  $('#ring').disabled = false;
  connect();
  for (const t of ['pointerdown', 'pointerup']) addEventListener(t, () => audio.unlock(), { passive: true });
}
begin().catch((e) => {
  console.error(e);
  $('#trouble').textContent = 'The hotel could not open. Your graphics card may be busy: close other tabs, then reload.';
});
