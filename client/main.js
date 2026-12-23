import { RAT, GUS, MUSCLE, DRAG, CAGE, TUNNEL_RANGE, LOOT, HATS, NPC_COUNT, WHISTLE, POWERS, GAMES, F } from '../shared/config.js';
import { MAPS } from '../shared/maps.js';
import { arena, blocked } from '../shared/collide.js';
import { makeNpc, stepNpc, randomSpot } from '../src/bots.js';
import { connect, session } from './net.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createView } from './view.js';
import { setDetail } from './kit.js';
import { loadAssets, loadMap } from './assets.js';
import { createHud, makeIcons, $ } from './hud.js';

const phone = matchMedia('(pointer: coarse)').matches;
const saved = (k, v) => {
  try {
    if (v === undefined) return localStorage.getItem(k);
    localStorage.setItem(k, v);
  } catch {} // private mode
};
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const mix = (a, b, t) => a + (b - a) * t;
const mixAngle = (a, b, t) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t;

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
let icons, audio, view, hud;
try {
  icons = await makeIcons();
  audio = createAudio();
  view = await createView($('#game'), phone, (...a) => screen === 'game' && audio.play(...a), icons.portraits);
  hud = createHud(icons);
  await view.setMap(map, firstFile);
  firstFile = null;
} catch (e) {
  // No picture: the graphics card is busy, or the browser gave up on it for now.
  giveUp('Your graphics card is busy. Close other tabs or apps, then try again.');
  throw e;
}
const input = createInput({ onAction: act, onSqueak: () => net?.send({ t: 'sq' }), onPower: usePower });

let net = null, code = null, myId = null, lobby = null, round = null, screen = 'home';
let hat = HATS.includes(saved('hat')) ? saved('hat') : HATS[Math.floor(Math.random() * HATS.length)];
const me = { x: 0, z: 0, yaw: 0, vx: 0, vz: 0, e: 0, stamina: 1, tired: false, power: null, zoom: 0, snap: true, fixed: 0, ox: 0, oz: 0, held: false };
/** The server puts me somewhere else. (ox, oz) keeps the picture where it was, then lets it catch up; far moves (tunnel, cage) are instant. */
function correct(x, z) {
  me.ox += me.x - x;
  me.oz += me.z - z;
  if (Math.hypot(me.ox, me.oz) > 2) me.ox = me.oz = 0;
  me.x = x;
  me.z = z;
}

// ---------- menus ----------

function show(name) {
  screen = name;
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
  net = connect(room, { name, hat, map: map.id }, onMessage, onStatus);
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
  net = lobby = round = null;
  session.setItem('room', '');
  history.replaceState(null, '', location.pathname);
  $('#create').textContent = 'Open a room';
  $('#code').value = '';
  view.round(null);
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
for (const b of document.querySelectorAll('[data-bot]')) b.onclick = () => net.send({ t: 'opt', bot: b.dataset.bot === 'true' });
for (const b of document.querySelectorAll('[data-level]')) b.onclick = () => net.send({ t: 'opt', level: b.dataset.level });
for (const id in MAPS) {
  const b = document.createElement('button');
  Object.assign(b, { type: 'button', onclick: () => net.send({ t: 'opt', map: id }) });
  b.dataset.map = id;
  b.setAttribute('role', 'radio');
  b.innerHTML = `<img alt="" src="/icons/map-${id}.jpg"><span>${MAPS[id].name}</span>`;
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
  if (screen !== 'game' || pause.open) return;
  input.release();
  input.enabled = false; // the round goes on; only my hands are off the controls
  pause.showModal();
};
pause.onclose = () => (input.enabled = screen === 'game') && input.capture().catch(() => {});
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
    if (screen === 'game' && !document.hidden) awake ??= await navigator.wakeLock?.request('screen');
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
  const mine = m.won, family = round?.team === m.team ? 'Your family wins' : 'The other family wins';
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

let snaps = [], offset = null, delay = 120, lastSnap = 0, gap = 60; // delay = how far in the past others are drawn, ms

function onStatus(s) {
  const text = { retry: 'Connection lost. Reconnecting…', failed: 'Could not reach the room. Check your internet, then reload.', elsewhere: 'This game is open in another tab.' }[s];
  $('#net').hidden = !text;
  $('#net').textContent = text ?? '';
}

function onMessage(m) {
  if (m.t === 'welcome') {
    myId = m.id;
    if (fetching) net.send({ t: 'busy', v: true });
    history.replaceState(null, '', '#' + code);
    if (screen === 'home') show('room');
  } else if (m.t === 'full') {
    $('#error').textContent = 'That room is full (8 players).';
    show('home');
  } else if (m.t === 'lobby') {
    lobby = m;
    saved('map', m.map);
    drawLobby();
    if (m.phase !== 'play') useMap(m.map);
    if (m.phase === 'lobby' && screen === 'game') show('room');
  } else if (m.t === 'wait') {
    for (const id of ['#wait', '#endwait']) $(id).textContent = `Starting when the place has loaded for ${m.names.join(', ')}.`;
  } else if (m.t === 'round') onRound(m);
  else if (m.t === 's') onSnap(m);
  else if (m.t === 'fix') {
    me.snap = Math.hypot(m.x - me.x, m.z - me.z) > 2;
    correct(m.x, m.z);
    Object.assign(me, { e: m.e, vx: 0, vz: 0, fixed: performance.now(), held: false });
  } else if (m.t === 'power') {
    me.power = m.kind;
    hud.power(m.kind);
    if (m.kind) hud.toast(`${POWERS[m.kind].name}: ${POWERS[m.kind].hint}`), audio.play('crumb');
    if (m.used === 'zoom') me.zoom = POWERS.zoom.time;
  } else if (m.t === 'ev') onEvent(m);
  else if (m.t === 'end') {
    drawEnd(m);
    show('end');
    setTimeout(() => screen !== 'game' && view.round(null), 0);
  }
}

let fetching = false, wanted = map.id;
/** Swaps the building. The newest wish wins when somebody clicks through the maps. */
async function useMap(id) {
  wanted = id;
  if (fetching || (id === map.id && view.ready)) return;
  fetching = true;
  net?.send({ t: 'busy', v: true });
  $('#loading').hidden = false;
  for (let tries = 0; wanted !== map.id || !view.ready; ) {
    const now = wanted, name = MAPS[now].name;
    try {
      const file = await loadMap(now, (p) => ($('#loading span').textContent = `${name} ${Math.round(p * 100)}%`), phone);
      if (now !== wanted) continue;
      $('#loading span').textContent = 'Lighting the candles…';
      map = arena(now);
      await view.setMap(map, file);
      settle();
    } catch (e) {
      console.error(e);
      if (++tries > 3) return void ($('#loading span').textContent = 'This place could not load. Check your connection and reload.');
      await new Promise((go) => setTimeout(go, tries * 2000));
    }
  }
  fetching = false;
  $('#loading').hidden = true;
  net?.send({ t: 'busy', v: false });
  if (screen === 'game' && round) startView();
}

/** The direction with the most open floor in front and room for the camera behind. */
function openView(x, z) {
  const solids = [...map.boxes, ...map.props], { bounds } = map, free = (a, far) => {
    const dx = Math.sin(a) * far, dz = Math.cos(a) * far;
    let t = blocked(x, z, x + dx, z + dz, solids, 0.25);
    for (const [o, d, lo, hi] of [[x, dx, bounds.x0, bounds.x1], [z, dz, bounds.z0, bounds.z1]]) if (Math.abs(d) > 0.001) t = Math.min(t, ((d > 0 ? hi - 0.45 : lo + 0.45) - o) / d);
    return Math.max(0, t);
  };
  let best = 0, score = -1;
  for (let a = 0; a < Math.PI * 2; a += Math.PI / 12) {
    const s = 0.8 * free(a + Math.PI, 2.4) + free(a, 7);
    if (s > score) (score = s), (best = a);
  }
  return best;
}

function onRound(m) {
  const fresh = !round || screen !== 'game' || m.role !== round.role || m.eid !== round.eid;
  round = m;
  Object.assign(me, { x: m.x, z: m.z, e: m.e, power: m.power, vx: 0, vz: 0 });
  if (!fresh) return; // somebody joined or left; only the friends list changed
  Object.assign(me, { yaw: m.yaw, stamina: 1, tired: false, zoom: 0, snap: true, ox: 0, oz: 0, held: false });
  snaps = [];
  offset = null;
  lastSnap = 0;
  if (m.map !== map.id || !view.ready) useMap(m.map);
  else startView();
  hud.reset(m);
  $('#squeak').textContent = m.role === 'gus' ? 'Shout' : 'Squeak';
  show('game');
  const twist = hud.twistNote(m.twist);
  const game = GAMES[m.mode];
  if (m.role === 'gus') hud.card('You are Gus', `${game.gus} Hit an ordinary rat and you slip. Your whistle makes ordinary rats freeze.`, twist);
  else hud.card(game.name, `${game.rat} ${m.gus ? `${m.gus} is Gus and` : 'Gus'} wakes up in 8 seconds.`, twist);
}
/** Everything that needs the building to stand. */
function startView() {
  input.yaw = round.role === 'gus' ? round.yaw : openView(me.x, me.z);
  if (round.role !== 'gus') me.yaw = input.yaw;
  input.pitch = round.role === 'gus' ? -0.4 : -0.2;
  me.snap = true;
  view.round(round);
}

function onSnap(m) {
  if (!round) return;
  const now = performance.now(), lead = m.T - now;
  // On a bumpy connection, wait a little longer so that there is always a next position to glide to.
  if (lastSnap) gap = Math.max(now - lastSnap, gap * 0.97);
  lastSnap = now;
  delay += (Math.max(110, Math.min(260, gap + 50)) - delay) * 0.05;
  // Follow the fastest packets, so a late one does not shift the clock.
  offset = offset === null || lead > offset ? lead : offset + (lead - offset) * 0.02;
  m.rat = new Map(m.r.map((r) => [r[0], r]));
  snaps.push(m);
  if (snaps.length > 30) snaps.shift();
}

const KICK = { whack: 0.9, splat: 0.9, slip: 0.7 }; // how hard an event shakes the camera
const CONFETTI = [0xffd94a, 0xe23b57, 0x3fa9d8, 0x7cc24e, 0xffffff];
function onEvent({ k, x, z, name, kind, gus, left, hunt }) {
  if (screen !== 'game' || !view.ready) return;
  const rat = round.role === 'rat';
  audio.play(k === 'squeak' && gus ? 'grumble' : k, x, z);
  if (KICK[k]) view.kick(KICK[k], x, z);
  if (k === 'swing') view.debris.sweep(x, z, round.role === 'gus' ? input.yaw : latest().g[2]);
  if (k === 'whack') view.burst(x, 0.5, z, [0xffd94a, 0xffffff], 12, 2.6), view.puff(x, 0.15, z, 0xc9b79c, 7, 0.8, 0.45);
  if (k === 'tunnel' || k === 'poof') view.burst(x, 0.3, z, [0xb8a690, 0x8f7c68], 8, 1.4, 0.014), view.puff(x, 0.2, z, k === 'poof' ? 0xf4efe6 : 0xb8a690, 12, 0.9, 0.7);
  if (k === 'splat') view.burst(x, 1.2, z, [0xffffff, 0xf59ab5, 0xffe4ea], 60, 3.4, 0.05), view.puff(x, 0.6, z, 0xfff3ea, 8, 1.2, 0.4), hud.toast('The cake toppled! Wait for it to be rebuilt.');
  if (k === 'crumb') view.burst(x, 0.3, z, [0xffd98a, 0xf0b554], 12, 1.8, 0.022);
  if (k === 'power') view.burst(x, 0.4, z, [0xffffff, 0xffd94a], 12, 2);
  if (k === 'slip') hud.toast(rat ? 'Gus is down! Go, go, go!' : 'You slipped!');
  if (k === 'caught') {
    hud.toast(`${name} was caught.${left === null ? '' : left ? ` ${left} ${left === 1 ? 'life' : 'lives'} left.` : ' No lives left!'}`);
  }
  if (k === 'free') view.burst(x, 1, z, CONFETTI, 16, 2.4, 0.04, true), hud.toast('The cage is open!');
  if (k === 'deliver') view.burst(x, 0.8, z, CONFETTI, 30, 3, 0.04, true), hud.toast(`${LOOT[kind].name} is home`);
  if (k === 'cake') view.burst(x, 2, z, CONFETTI, 50, 4, 0.045, true), hud.alert(rat ? 'Now get the cake!' : 'Guard the cake!', !rat, 2600);
  if (k === 'squeak' && hunt) {
    view.burst(x, 0.5, z, [0xffe9a8, 0xffffff], 10, 1.6, 0.02);
    if (!rat) view.puff(x, 0.4, z, 0xffd98a, 5, 0.7, 0.5);
  }
  if (k === 'crown') hud.toast(name === round.friends?.[round.eid]?.name ? 'You are king! Keep running.' : `${name} has the crown.`), view.burst(x, 0.6, z, [0xffd94a, 0xfff2b0], 20, 2.2, 0.03);
  if (k === 'crownlost') hud.toast('The crown is up for grabs.');
  if (k === 'whistle') hud.alert(rat ? 'Whistle! Freeze!' : 'Watch who moves', rat, (WHISTLE.warn + WHISTLE.hold) * 1000);
}

// ---------- playing ----------

const latest = () => snaps.at(-1);
const myFlags = () => (round?.role === 'rat' ? latest()?.rat.get(round.eid)?.[4] ?? 0 : 0);

function sendMove() {
  const c = Math.cos(input.yaw), s = Math.sin(input.yaw);
  net.send({
    t: 'm', e: me.e, x: +me.x.toFixed(3), z: +me.z.toFixed(3), yaw: +(round.role === 'gus' ? input.yaw : me.yaw).toFixed(3), run: me.running,
    dx: +(s * input.my - c * input.mx).toFixed(3), dz: +(c * input.my + s * input.mx).toFixed(3),
  });
}

function act() {
  if (!latest()) return;
  sendMove(); // so that the server swings where I am looking right now
  net.send({ t: 'a' });
}

function usePower() {
  if (round.role === 'rat' && !me.power) return hud.toast('Find a golden crumb first');
  if (round.role === 'gus') sendMove();
  net.send({ t: 'u' });
}

/** Everyone else is drawn a little in the past, between two known positions. */
function sample() {
  const t = performance.now() + offset - delay;
  let i = snaps.length - 1;
  while (i > 0 && snaps[i].T > t) i--;
  const a = snaps[i], b = snaps[Math.min(i + 1, snaps.length - 1)];
  const k = b.T > a.T ? Math.max(0, Math.min(1, (t - a.T) / (b.T - a.T))) : 0;
  const rats = b.r.map((r) => {
    const o = a.rat.get(r[0]) ?? r, jump = Math.hypot(r[1] - o[1], r[2] - o[2]) > 1.5; // tunnel or cage
    return jump ? { eid: r[0], x: r[1], z: r[2], yaw: r[3], flags: r[4] } : { eid: r[0], x: mix(o[1], r[1], k), z: mix(o[2], r[2], k), yaw: mixAngle(o[3], r[3], k), flags: r[4] };
  });
  const items = b.it.map((r, j) => ({ x: mix(a.it[j][0], r[0], k), z: mix(a.it[j][1], r[1], k), yaw: mixAngle(a.it[j][2], r[2], k), state: r[3], carriers: r[4] }));
  return { rats, items, gus: { x: mix(a.g[0], b.g[0], k), z: mix(a.g[1], b.g[1], k), yaw: mixAngle(a.g[2], b.g[2], k), stun: b.g[3], swing: b.g[4] } };
}

function moveMe(dt, flags, stun, now) {
  const isGus = round.role === 'gus';
  me.zoom = Math.max(0, me.zoom - dt);
  me.ox *= Math.exp(-dt * 10);
  me.oz *= Math.exp(-dt * 10);
  const wants = input.run && !isGus && Math.hypot(input.mx, input.my) > 0.2;
  if (me.tired && me.stamina > 0.3) me.tired = false;
  const held = flags & (F.CAGED | F.HIDDEN | F.CARRY | F.FLUNG);
  me.running = wants && (flags & F.CARRY ? true : me.zoom > 0 || !me.tired);
  if (me.running && !held && !me.zoom) me.stamina -= dt / RAT.stamina;
  else me.stamina += (dt * RAT.regen) / RAT.stamina;
  me.stamina = Math.max(0, Math.min(1, me.stamina));
  if (!me.stamina) me.tired = true;

  if (held || stun > 0) {
    me.vx = me.vz = 0;
    if (!held) return;
    // The server moves me while I drag, hide or sit in the cage.
    const s = now.rats.find((r) => r.eid === round.eid);
    // Just after a teleport the delayed picture still shows the old place.
    if (s && (dist(s, me) < 1.5 || performance.now() - me.fixed > 400)) {
      if (me.held) Object.assign(me, { x: s.x, z: s.z });
      else correct(s.x, s.z); // the delayed picture is a step behind where I was
      me.held = true;
      me.yaw = mixAngle(me.yaw, s.yaw, 1 - Math.exp(-dt * 14));
    }
    return;
  }
  me.held = false;
  const top = isGus ? GUS.speed : me.running ? RAT.run * (me.zoom ? POWERS.zoom.speed : 1) : RAT.walk;
  const s = Math.sin(input.yaw), c = Math.cos(input.yaw);
  // A half-pushed thumb stick must not walk slower than ordinary rats do: Gus would notice.
  const tilt = Math.hypot(input.mx, input.my), full = !isGus && tilt > 0.15 ? 1 / tilt : 1;
  const tx = (s * input.my - c * input.mx) * top * full, tz = (c * input.my + s * input.mx) * top * full;
  // Legs can only push so hard: that is the weight you feel when starting, turning and stopping.
  const push = (isGus ? MUSCLE.gus : MUSCLE.rat) * (round.twist === 'wax' ? MUSCLE.wax : 1) * dt, need = Math.hypot(tx - me.vx, tz - me.vz) || 1;
  const k = Math.min(1, push / need);
  me.vx += (tx - me.vx) * k;
  me.vz += (tz - me.vz) * k;
  const p = map.move(me.x, me.z, me.vx * dt, me.vz * dt, isGus ? GUS.r : RAT.r, isGus);
  if (dt > 0) (me.vx = (p.x - me.x) / dt), (me.vz = (p.z - me.z) / dt);
  me.x = p.x;
  me.z = p.z;
  if (!isGus && Math.hypot(tx, tz) > 0.3) me.yaw = mixAngle(me.yaw, Math.atan2(tx, tz), 1 - Math.exp(-dt * 13));
}

/** What the action button would do right now. */
function hint(flags, now) {
  if (round.role === 'gus') return ['Swing', ''];
  if (flags & F.CAGED) return ['Pick', ''];
  if (flags & F.CARRY) return ['Drop', 'Let go'];
  if (flags & F.FLUNG) return ['Grab', ''];
  const c = round.mode === 'crown' && latest().m, king = c?.who && c.who !== round.eid && now.rats.find((r) => r.eid === c.who);
  if (king && dist(me, king) < GAMES.crown.reach) return ['Steal', 'Steal the crown'];
  const i = now.items.findIndex((it, j) => it.state === 1 && dist(me, it) < LOOT[round.loot[j]].r + DRAG.grabRange);
  if (i >= 0) return ['Grab', `Grab the ${LOOT[round.loot[i]].name}`];
  if (map.tunnels.some((t) => dist(me, t.a) < TUNNEL_RANGE || dist(me, t.b) < TUNNEL_RANGE)) return ['Tunnel', 'Use the tunnel'];
  return ['Grab', ''];
}

let sendIn = 0, lastLeft = 0;
function play(dt) {
  const s = latest(), flags = myFlags(), isGus = round.role === 'gus', stun = isGus ? s.g[3] : 0;
  const now = sample();
  moveMe(dt, flags, stun, now);
  if ((sendIn -= dt) <= 0) (sendIn = Math.max(0, sendIn + 0.05)), sendMove();

  // characters
  const body = { x: me.x + me.ox, z: me.z + me.oz };
  const step = (r) => audio.play('step', r.x, r.z);
  const crowned = (r, hat) => (r.flags & F.CROWN ? 'crown' : hat);
  if (isGus) view.rats(dt, now.rats.map((r) => ({ ...r, hat: crowned(r) })), step);
  else {
    const list = now.rats.map((r) => ({ ...r, hat: crowned(r, round.friends[r.eid]?.hat) }));
    const mine = list.find((r) => r.eid === round.eid);
    if (mine) Object.assign(mine, body, { yaw: me.yaw });
    view.rats(dt, list, step);
  }
  const g = isGus ? { x: me.x, z: me.z, yaw: input.yaw, stun, swing: s.g[4] } : now.gus;
  if (view.moveGus(dt, g, !isGus)) audio.play('thud', g.x, g.z), !isGus && view.kick(0.5, g.x, g.z); // a rat feels him coming
  view.items(dt, now.items, s.tl, s.sp, !isGus);
  view.physics(dt, [...now.rats.filter((r) => !(r.flags & (F.HIDDEN | F.CAGED | F.FLUNG))).map((r) => ({ id: r.eid, ...(r.eid === round.eid ? body : { x: r.x, z: r.z }), r: 0.2 })), { id: 'gus', x: g.x, z: g.z, r: 0.42 }, ...now.items.map((it, i) => ({ id: 'i' + i, x: it.x, z: it.z, r: LOOT[round.loot[i]].r * 0.8, state: it.state })).filter((it) => it.state !== 2)]);
  view.ground(s.c, s.b);
  view.crown(round.mode === 'crown' && !s.m.who ? [s.m.x, s.m.z] : null);

  // camera and light
  if (isGus) view.gusEyes(dt, me, input.yaw, input.pitch, stun > 0, s.g[4]);
  else view.followRat(dt, body, input.yaw, input.pitch, me.snap, flags & F.CARRY ? 1.1 : 0);
  view.open(dt);
  me.snap = false;
  view.torch(g.x, 2.8, g.z, g.yaw, isGus ? input.pitch : -0.28, !isGus);
  view.world.update(dt, 1 - s.left / round.night, round.twist !== 'blackout' ? 0 : isGus ? 1 : 0.86, me); // rats see better in the dark
  audio.listener(me.x, me.z, input.yaw);

  // display
  const near = isGus ? 99 : dist(me, now.gus), caged = !!(flags & F.CAGED);
  hud.time(s.left, round.night);
  if (s.left !== lastLeft && s.left <= 10) audio.play('tick');
  lastLeft = s.left;
  hud.loot(s.it, round);
  hud.goal(goalText(s.m), round);
  hud.danger(caged || near > 7 ? 0 : (1 - near / 7) * 0.9);
  const [button, text] = hint(flags, now);
  hud.action(button);
  hud.prompt('E', text);
  if (isGus) hud.whistle(s.wh);
  else hud.stamina(me.zoom ? 1 : me.stamina);
  const press = input.touch ? 'Tap PICK' : 'Mash E';
  hud.caged(caged || (s.cr > 0 && !isGus && dist(me, round.cage) < CAGE.rescueRange), caged ? (latest().r.every((r) => !(round.friends[r[0]] && !(r[4] & F.CAGED))) ? 'You are wriggling out…' : `${press}, or wait for a friend.`) : 'Freeing your friend…', s.cr);
  $('#caged h3').textContent = caged ? 'Caged!' : 'Hold on';
  hud.wobble(s.w > 0.02, s.w);
  hud.markers(isGus || caged || view.opening ? [] : signs(now), view.camera, input.touch ? 0.3 : -0.62);
  audio.music(s.ph === 'cake' ? 'cake' : near < (audio.mode === 'chase' ? 9 : 6.5) && !caged ? 'chase' : 'sneak');
}

/** The line under the clock: how the game stands. */
function goalText(m) {
  if (round.mode === 'feast') return [`Larder ${m.points} of ${m.target}`, m.points / m.target];
  if (round.mode === 'hide') return [`${m.out} of ${m.of} free${m.of > 1 ? `, ${m.need} needed` : ''}. Next squeak in ${m.squeak}`, m.out / m.of];
  if (round.mode === 'rivals') {
    const [us, them] = round.team === 1 ? [1, 0] : [0, 1];
    return [round.team === null ? `Families ${m.tally[0]} : ${m.tally[1]}, first to ${m.need}` : `You ${m.tally[us]} : ${m.tally[them]} Rivals, first to ${m.need}`, m.tally[us] / m.need];
  }
  if (round.mode === 'crown') {
    if (!m.held) return [`Best king: ${m.best} of ${m.target} seconds`, m.best / m.target];
    const mine = m.held.find((h) => h[0] === round.eid)?.[1] ?? 0, best = m.held.filter((h) => h[0] !== round.eid).sort((a, b) => b[1] - a[1])[0];
    return [`You ${mine} of ${m.target}${best ? `, ${round.friends[best[0]]?.name} ${best[1]}` : ''}`, mine / m.target];
  }
  return ['', 0];
}

function signs(now) {
  const list = [], far = (p) => `${Math.round(dist(me, p))} m`;
  const mine = latest().rat.get(round.eid)?.[4] ?? 0;
  if (mine & F.CARRY) map.homes.forEach((h, i) => (round.team === null || i === round.team) && list.push({ id: 'home' + i, x: h.x, y: 2.2, z: h.z, icon: 'mighty', text: 'Home ' + far(h), edge: true }));
  else now.items.forEach((it, i) => it.state === 1 && dist(me, it) > 2 && list.push({ id: 'i' + i, x: it.x, y: round.loot[i] === 'cake' ? 2.6 : 1.2, z: it.z, icon: round.loot[i], text: far(it), edge: true }));
  const c = round.mode === 'crown' && latest().m;
  if (c && c.who !== round.eid) {
    const king = c.who ? now.rats.find((r) => r.eid === c.who) : c;
    if (king) list.push({ id: 'crown', x: king.x, y: 1, z: king.z, icon: 'hat-crown', text: far(king), edge: true });
  }
  if (now.rats.some((r) => r.flags & F.CAGED) && !(mine & F.CAGED)) list.push({ id: 'cage', ...round.cage, y: 2.4, icon: 'cage', text: 'Help! ' + far(round.cage), edge: true });
  for (const r of now.rats) {
    const f = round.friends[r.eid];
    if (f && r.eid !== round.eid && !(r.flags & F.HIDDEN)) list.push({ id: 'f' + r.eid, x: r.x, y: 0.62, z: r.z, text: f.name, rival: round.team !== null && f.team !== round.team });
  }
  return list;
}

// Ordinary rats keep the hotel alive behind the menus.
let extras = [];
function settle() {
  const { x, z } = map.cake;
  extras = Array.from({ length: Math.round(NPC_COUNT * 0.75) }, (_, i) => makeNpc(i + 1, randomSpot(map, { x0: x - 5, x1: x + 5, z0: z - 5, z1: z + 6 })));
}
settle();

let last = performance.now();
function frame(t) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (t - last) / 1000);
  last = t;
  input.poll(dt);
  if (!view.ready) return; // between two maps
  if (screen === 'game' && snaps.length) play(dt);
  else if (screen !== 'game') {
    for (const n of extras) stepNpc(map, n, dt);
    view.rats(dt, extras);
    view.moveGus(dt, { x: 0, z: 0, yaw: 0 }, false);
    view.crown(null);
    view.physics(dt, extras.map((n) => ({ id: n.eid, x: n.x, z: n.z, r: 0.2 })));
    view.tour(dt);
    view.world.update(dt, 0.35, 0, map.cake);
  }
  view.render(dt);
}
view.round(null);
show('home');
if (invited && session.getItem('room') === invited) enter(invited); // the page was refreshed
requestAnimationFrame(frame);
if (new URLSearchParams(location.search).has('debug')) window.game = { me, input, view, get round() { return round; }, get snap() { return latest(); }, net: () => net };
