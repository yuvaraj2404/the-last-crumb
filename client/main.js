import { HATS, POWERS, GAMES } from '../shared/config.js';
import { MAPS } from '../shared/maps.js';
import { arena } from '../shared/collide.js';
import { connect, session } from './net.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createView } from './view.js';
import { setDetail } from './kit.js';
import { loadAssets, loadMap } from './assets.js';
import { createHud, makeIcons, $ } from './hud.js';
import { createPlay } from './play.js';

const phone = matchMedia('(pointer: coarse)').matches;
const saved = (k, v) => {
  try {
    if (v === undefined) return localStorage.getItem(k);
    localStorage.setItem(k, v);
  } catch {} // private mode
};

/** The apps have no reload button, so offer one here. */
function giveUp(text) {
  $('#error').textContent = text;
  Object.assign($('#create'), { type: 'button', textContent: 'Try again', disabled: false, onclick: () => location.reload() });
}

if (phone) setDetail(0.6);
const invited = /^#[A-Za-z]{4}$/.test(location.hash) ? location.hash.slice(1).toUpperCase() : '';
let map = null, firstFile;
try {
  // A guest fetches the map of the room at once, everybody else the one they played last.
  const id = (invited && (await fetch(`/ws/${invited}`).then((r) => r.json()).catch(() => null))?.map) || saved('map');
  map = arena(id);
  const done = [0, 0], show = (i) => (p) => ((done[i] = p), ($('#create').textContent = `Preparing the place… ${Math.round((done[0] * 0.25 + done[1] * 0.75) * 100)}%`));
  [, firstFile] = await Promise.all([loadAssets(show(0), phone), loadMap(map.id, show(1), phone)]);
} catch (e) {
  giveUp('The place could not load. Check your connection.');
  throw e;
}
$('#create').textContent = 'Lighting the candles…';
let icons, audio, view, hud, play;
try {
  icons = await makeIcons();
  audio = createAudio();
  view = await createView($('#game'), phone, (...a) => play?.screen === 'game' && audio.play(...a), icons.portraits);
  hud = createHud(icons);
  await view.setMap(map, firstFile);
  firstFile = null;
} catch (e) {
  // No picture: the graphics card is busy, or the browser gave up on it for now.
  giveUp('Your graphics card is busy. Close other tabs or apps, then try again.');
  throw e;
}
const input = createInput({ onAction: () => play.act(), onSqueak: () => play.squeak(), onPower: () => play.usePower() });
play = createPlay({
  map, phone, input, audio, view, hud, show,
  loading(text) {
    $('#loading').hidden = !text;
    $('#loading span').textContent = text;
  },
});

let net = null, code = null, myId = null, lobby = null;
let hat = HATS.includes(saved('hat')) ? saved('hat') : HATS[Math.floor(Math.random() * HATS.length)];

// ---------- menus ----------

function show(name) {
  play.screen = name;
  for (const s of ['home', 'room', 'end']) $('#' + s).hidden = s !== name;
  $('#hud').hidden = name !== 'game';
  document.body.classList.toggle('menu', name !== 'game');
  input.enabled = name === 'game';
  if (name !== 'game') input.release(), $('#pause').close();
  else stayAwake(), input.capture().catch(() => {});
}

for (const h of HATS) {
  const b = document.createElement('button');
  b.type = 'button';
  b.setAttribute('aria-label', h + ' hat');
  b.setAttribute('aria-pressed', h === hat);
  b.innerHTML = `<img alt="" src="${icons['hat-' + h]}">`;
  b.onclick = () => {
    saved('hat', (hat = h));
    for (const o of $('#hats').children) o.setAttribute('aria-pressed', o === b);
  };
  $('#hats').append(b);
}
$('#name').value ||= saved('name') ?? '';
$('#create').textContent = 'Open a room';
for (const id of ['#create', '#join']) $(id).disabled = false;
if (invited) {
  $('#code').value = invited;
  $('#create').textContent = `Join room ${invited}`;
}

function enter(room) {
  audio.unlock();
  $('#error').textContent = '';
  const name = $('#name').value.trim() || 'Pip';
  saved('name', name);
  code = room;
  net?.close();
  net = connect(room, { name, hat, map: play.map.id }, onMessage, onStatus);
  play.use(net);
  session.setItem('room', room);
}
const typed = () => $('#code').value.trim().toUpperCase();
const join = () => (/^[A-Z]{4}$/.test(typed()) ? enter(typed()) : ($('#error').textContent = 'A room code is four letters.'));
$('#who').onsubmit = (e) => {
  e.preventDefault();
  if (document.activeElement === $('#code') || (invited && typed() === invited)) return join();
  // No vowels, so a random code never spells anything.
  enter(Array.from({ length: 4 }, () => 'BCDFGHJKLMNPQRSTVWXZ'[Math.floor(Math.random() * 20)]).join(''));
};
$('#join').onclick = join;
$('#leave').onclick = () => {
  net.close();
  net = lobby = null;
  play.use(null);
  session.setItem('room', '');
  history.replaceState(null, '', location.pathname);
  $('#create').textContent = 'Open a room';
  $('#code').value = '';
  audio.music('off');
  show('home');
};
$('#invite').onclick = async () => {
  const url = `${location.origin}/#${code}`;
  try {
    if (phone && navigator.share) await navigator.share({ title: 'The Last Crumb', url });
    else await navigator.clipboard.writeText(url);
    $('#invite').textContent = 'Link ready to paste';
  } catch (e) {
    if (e.name !== 'AbortError') $('#invite').textContent = url; // no clipboard on plain http: show it instead
  }
  setTimeout(() => ($('#invite').textContent = 'Copy invite link'), 6000);
};
// Somebody who cannot play can still help: this page lets them ring Gus in this very room.
$('#caller').onclick = async () => {
  const url = `${location.origin}/call#${code}`, info = await fetch(`/phone/info/${code}`).then((r) => r.json()).catch(() => ({}));
  try {
    await navigator.clipboard.writeText(url);
    $('#caller').textContent = info.number ? `They ring ${info.number} and press ${[...info.keys].join(' ')}. Link copied too` : 'Link ready to paste. They can ring while you play';
  } catch {
    $('#caller').textContent = info.number ? `They ring ${info.number} and press ${[...info.keys].join(' ')}` : url;
  }
};
for (const b of document.querySelectorAll('[data-bot]')) b.onclick = () => net.send({ t: 'opt', bot: b.dataset.bot === 'true' });
for (const b of document.querySelectorAll('[data-level]')) b.onclick = () => net.send({ t: 'opt', level: b.dataset.level });
for (const id in MAPS) {
  const b = document.createElement('button');
  Object.assign(b, { type: 'button', onclick: () => net.send({ t: 'opt', map: id }) });
  b.dataset.map = id;
  b.setAttribute('role', 'radio');
  b.innerHTML = `<img alt="" src="icons/map-${id}.jpg"><span>${MAPS[id].name}</span>`;
  $('#maps').append(b);
}
for (const id in GAMES) {
  const b = document.createElement('button');
  Object.assign(b, { type: 'button', textContent: GAMES[id].name, onclick: () => net.send({ t: 'opt', mode: id }) });
  b.dataset.mode = id;
  b.setAttribute('role', 'radio');
  $('#modes').append(b);
}
$('#start').onclick = $('#again').onclick = () => (audio.unlock(), net.send({ t: 'start' }));
$('#lobby').onclick = () => show('room');
// ---------- pause, sleep and lost pictures ----------

const pause = $('#pause'), sense = $('#sense');
$('#menu').onclick = () => {
  if (play.screen !== 'game' || pause.open) return;
  input.release();
  input.enabled = false; // the round goes on; only my hands are off the controls
  pause.showModal();
};
pause.onclose = () => (input.enabled = play.screen === 'game') && input.capture().catch(() => {});
$('#resume').onclick = () => pause.close();
$('#quit').onclick = () => (pause.close(), $('#leave').click());
input.sense = +(saved('sense') ?? 1) || 1;
sense.value = input.sense;
sense.oninput = () => saved('sense', (input.sense = +sense.value));
// Esc frees the mouse, which is the moment people look for a menu.
document.addEventListener('pointerlockchange', () => !document.pointerLockElement && !document.hidden && $('#menu').click());

let awake = null;
async function stayAwake() {
  try {
    if (play.screen === 'game' && !document.hidden) awake ??= await navigator.wakeLock?.request('screen');
    awake?.addEventListener('release', () => (awake = null), { once: true });
  } catch {} // low battery mode refuses; the game still works
}
document.addEventListener('visibilitychange', stayAwake);
// Phones may throw the picture away in the background. Reloading brings it back, and the seat is kept.
$('#game').addEventListener('webglcontextlost', () => {
  const again = () => !document.hidden && location.reload();
  document.addEventListener('visibilitychange', again);
  again();
});

$('#mute').onclick = () => {
  audio.setMuted(!audio.muted);
  $('#mute').setAttribute('aria-pressed', audio.muted);
  $('#mute').blur();
};
// iPhones only allow sound after a finger lifts, and pause it after a call or a lock.
for (const t of ['pointerdown', 'pointerup', 'touchend']) addEventListener(t, () => audio.unlock(), { passive: true });
// Safari has no install button of its own, so say where it is.
$('#install').hidden = navigator.standalone !== false;

function drawLobby() {
  const host = lobby.host === myId, few = lobby.players.length < 3, bot = lobby.bot || few;
  $('#roomcode').textContent = code;
  $('#guests').replaceChildren(...lobby.players.map((p) => {
    const li = document.createElement('li'), img = document.createElement('img'), em = document.createElement('em');
    img.src = icons['hat-' + p.hat] ?? icons['hat-top'];
    img.alt = '';
    em.textContent = [p.away && 'reconnecting', p.id === lobby.host && 'host', p.score && `${p.score} won`].filter(Boolean).join(', ');
    li.append(img, p.id === myId ? `${p.name} (you)` : p.name, em);
    return li;
  }));
  for (const b of document.querySelectorAll('[data-bot]')) {
    b.setAttribute('aria-checked', String(bot) === b.dataset.bot);
    b.disabled = !host || few;
  }
  for (const b of document.querySelectorAll('[data-level]')) {
    b.setAttribute('aria-checked', lobby.level === b.dataset.level);
    b.disabled = !host;
  }
  for (const [key, attr] of [['map', 'data-map'], ['mode', 'data-mode']]) for (const b of document.querySelectorAll(`[${attr}]`)) {
    b.setAttribute('aria-checked', lobby[key] === b.getAttribute(attr));
    b.disabled = !host;
  }
  $('#roomplace').textContent = `${MAPS[lobby.map].name}, room`;
  $('#maphint').textContent = MAPS[lobby.map].hint + '.';
  $('#modename').textContent = GAMES[lobby.mode].name;
  $('#modeplan').replaceChildren(...GAMES[lobby.mode].plan.map((line) => {
    const li = document.createElement('li'), [head, ...rest] = line.split(': ');
    li.append(Object.assign(document.createElement('b'), { textContent: head + '. ' }), rest.join(': '));
    return li;
  }));
  $('#level').hidden = !bot;
  $('#optnote').textContent = few ? 'With one or two of you, the bot plays Gus.' : '';
  for (const id of ['#start', '#again']) $(id).hidden = !host;
  const hostName = lobby.players.find((p) => p.id === lobby.host)?.name;
  for (const id of ['#wait', '#endwait']) $(id).textContent = host ? '' : `Waiting for ${hostName} to start.`;
}

function drawEnd(m) {
  const mine = m.won, round = play.round, family = round?.team === m.team ? 'Your family wins' : 'The other family wins';
  $('#end h2').textContent = m.winner === 'gus' ? 'Gus wins' : { cake: 'The Crumbs got the cake', feast: 'The larder is full', hide: 'The Crumbs survived', crown: `${m.champion} is King Rat`, rivals: round?.role === 'gus' ? 'The rats win' : family }[m.why];
  $('#endwhy').textContent = {
    cake: `With ${m.left} seconds of night left.`, feast: `With ${m.left} seconds of night left.`, crown: 'Long live the king.', rivals: 'That is enough loot for one night.',
    hide: m.winner === 'rats' ? 'The sun is up and enough of you are still free.' : 'Too many of you were in the cage when the sun came up.', caged: 'Every last rat is in the cage.', sunrise: 'The sun came up and the walls are sealed.',
  }[m.why];
  const title = (s) =>
    s.role === 'gus' ? ['Gus', `${s.catches} caught`]
      : [[m.mode === 'crown' && s.held / 8, 'Royal highness', `wore the crown for ${s.held} seconds`], [s.delivered, 'Master thief', `${s.delivered} hauled home`], [s.rescues * 1.1, 'Jail breaker', `${s.rescues} freed`], [s.caught * 0.8, 'Regular guest of the cage', `caught ${s.caught} times`]]
          .sort((a, b) => b[0] - a[0]).filter((t) => t[0] > 0).map((t) => t.slice(1))[0] ?? ['Innocent bystander', 'saw nothing'];
  $('#awards').replaceChildren(...m.stats.map((s) => {
    const li = document.createElement('li'), b = document.createElement('b'), span = document.createElement('span');
    b.textContent = s.name;
    if (s.won) b.className = 'won';
    span.textContent = title(s).join(', ');
    li.append(b, span);
    return li;
  }));
  audio.music('off');
  audio.play(mine ? 'win' : 'lose');
}

// ---------- messages ----------

function onStatus(s) {
  const text = { retry: 'Connection lost. Reconnecting…', failed: 'Could not reach the room. Check your internet, then reload.', elsewhere: 'This game is open in another tab.' }[s];
  $('#net').hidden = !text;
  $('#net').textContent = text ?? '';
}

function onMessage(m) {
  if (play.onMessage(m)) return;
  if (m.t === 'welcome') {
    myId = m.id;
    if (play.fetching) net.send({ t: 'busy', v: true });
    history.replaceState(null, '', '#' + code);
    if (play.screen === 'home') show('room');
  } else if (m.t === 'full') {
    $('#error').textContent = 'That room is full (8 players).';
    show('home');
  } else if (m.t === 'lobby') {
    lobby = m;
    saved('map', m.map);
    drawLobby();
    if (m.phase !== 'play') play.useMap(m.map);
    if (m.phase === 'lobby' && play.screen === 'game') show('room');
  } else if (m.t === 'wait') {
    for (const id of ['#wait', '#endwait']) $(id).textContent = `Starting when the place has loaded for ${m.names.join(', ')}.`;
  } else if (m.t === 'end') {
    drawEnd(m);
    show('end');
    setTimeout(() => play.screen !== 'game' && view.round(null), 0);
  }
}

show('home');
if (invited && session.getItem('room') === invited) enter(invited); // the page was refreshed
if (new URLSearchParams(location.search).has('debug')) window.game = { me: play.me, input, view, get round() { return play.round; }, get snap() { return play.snap; }, net: () => net };
