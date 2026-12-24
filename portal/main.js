// The one-player edition for game sites: a campaign of nights, stars, hats and an endless mode around the same rounds.
import './pack.js';
import { HATS, POWERS } from '../shared/config.js';
import { MAPS } from '../shared/maps.js';
import { arena } from '../shared/collide.js';
import { createInput } from '../client/input.js';
import { createView } from '../client/view.js';
import { setDetail } from '../client/kit.js';
import { loadAssets, loadMap } from '../client/assets.js';
import { createHud, makeIcons, $ } from '../client/hud.js';
import { createPlay } from '../client/play.js';
import { createAudio } from './audio.js';
import { createCoach } from './coach.js';
import { createGus } from './gus.js';
import { fetchAhead } from './pack.js';
import { site } from './site.js';
import { startNight } from './solo.js';
import { NIGHTS, PLACES, ENDLESS, goals, starsFor } from './nights.js';

const NEED = { chef: 0, top: 3, party: 6, bow: 10, cowboy: 14, flower: 19, propeller: 25, santa: 32, halo: 42, crown: 56 }; // stars for each hat
const STAR = '<svg viewBox="0 0 24 24" class="star"><path d="m12 2.6 2.9 6.2 6.6.8-4.9 4.6 1.3 6.7-5.9-3.4-5.9 3.4 1.3-6.7L2.5 9.6l6.6-.8z"/></svg>';
const LOCK = '<svg viewBox="0 0 24 24" class="lock"><path d="M7 10V7.5a5 5 0 0 1 10 0V10h1.5v10h-13V10zm2.4 0h5.2V7.5a2.6 2.6 0 0 0-5.2 0z"/></svg>';
const RAT = '<svg viewBox="0 0 24 24"><circle cx="5.5" cy="7" r="4"/><circle cx="18.5" cy="7" r="4"/><path d="M12 6c4.4 0 7 3 7 6.6C19 17 15 21 12 21s-7-4-7-8.4C5 9 7.6 6 12 6z"/></svg>';
const FILM = '<svg viewBox="0 0 24 24" class="film"><path d="M3 5h18v14H3zm7 3.500v7l6-3.500z"/></svg>';
const pickOne = (list) => list[Math.floor(Math.random() * list.length)];
const time = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

// ---------- first picture ----------

const boot = (share, text) => {
  $('#boot b').style.width = `${Math.round(share * 100)}%`;
  if (text) $('#boot p').textContent = text;
  site.progress(share);
};
function giveUp(text) {
  $('#boot p').textContent = text;
  $('#boot').classList.add('stuck');
}

await site.start();
const phone = site.device !== 'desktop';
if (phone) setDetail(0.6);

const save = { v: 1, stars: {}, open: 0, hat: 'chef', best: 0, sense: 1, muted: false, lost: {}, ...(await site.load()) };
const keep = () => site.save(save);
const total = () => Object.values(save.stars).join('').replace(/0/g, '').length;
const earned = (n) => (save.stars[n.id] ?? '000').split('').map((c) => c === '1');
const isOpen = (n) => n.id === 'endless' ? save.open >= 4 : n.id <= save.open;
const nextUp = () => NIGHTS.find((n) => isOpen(n) && !earned(n)[0]) ?? NIGHTS[Math.min(save.open, NIGHTS.length - 1)];

let map = arena(nextUp().map), icons, audio, view, hud, play;
try {
  audio = createAudio();
  audio.setMuted(save.muted);
  const done = [0, 0, 0], show = (i) => (p) => ((done[i] = p), boot(0.05 + 0.8 * (done[0] * 0.3 + done[1] * 0.62 + done[2] * 0.08)));
  const [, first] = await Promise.all([loadAssets(show(0), phone), loadMap(map.id, show(1), phone), audio.load().then(() => show(2)(1), () => {})]);
  boot(0.88, 'Lighting the candles…');
  icons = await makeIcons();
  view = await createView($('#game'), phone, (...a) => play?.screen === 'game' && audio.play(...a), icons.portraits);
  hud = createHud(icons);
  await view.setMap(map, first);
  boot(1);
} catch (e) {
  giveUp('The game could not start. Close other tabs or apps, then reload the page.');
  throw e;
}

let run = null, night = null, coach = null, gus = null, seen = null, tookSecond = false, freed = false;
const input = createInput({ onAction: () => play.act(), onSqueak: () => play.squeak(), onPower: () => play.usePower(), touch: phone });
input.sense = save.sense;
play = createPlay({
  map, phone, input, audio, view, hud, show, lag: 75,
  extra(now) {
    const says = gus?.line(run?.game);
    return says ? [{ id: 'gus', x: now.gus.x, y: 2.7, z: now.gus.z, text: says, says: true, edge: true }] : [];
  },
  loading(text) {
    $('#loading').hidden = !text;
    $('#loading span').textContent = text;
  },
});

// ---------- screens ----------

const SCREENS = ['home', 'nights', 'wardrobe', 'end'];

function show(name) {
  play.screen = name;
  for (const s of SCREENS) $('#' + s).hidden = s !== name;
  $('#hud').hidden = name !== 'game';
  document.body.classList.toggle('menu', name !== 'game');
  input.enabled = name === 'game';
  if (name === 'game') hold(false);
  else {
    release();
    $('#pause').close();
    setTimeout(() => document.querySelector(`#${name} .gold:not([hidden])`)?.focus({ preventScroll: true }), 50);
  }
}
/** Gives the mouse back on purpose, which is not a wish to pause. */
function release() {
  freed = true;
  input.release();
}

function drawHome() {
  const n = nextUp(), all = NIGHTS.length * 3, hats = HATS.filter((h) => total() >= NEED[h]).length, over = NIGHTS.every((k) => earned(k)[0]);
  $('#go strong').textContent = over ? 'Play again' : save.open ? `Play night ${n.id + 1}` : 'Play';
  $('#go span').textContent = n.name;
  $('#tonights span').innerHTML = `${STAR}${total()} of ${all}`;
  $('#tohats span').textContent = `${hats} of ${HATS.length}`;
  $('#endless').disabled = !isOpen(ENDLESS);
  $('#endless span').innerHTML = isOpen(ENDLESS) ? (save.best ? `Best: ${save.best}` : 'New!') : `${LOCK}After night 4`;
  audio.music('lobby');
  show('home');
}

function drawNights() {
  $('#places').replaceChildren(...PLACES.map((id) => {
    const box = document.createElement('section'), list = NIGHTS.filter((n) => n.map === id), open = isOpen(list[0]);
    box.className = open ? '' : 'locked';
    box.innerHTML = `<header><img alt="" src="icons/map-${id}.jpg"><h3>${MAPS[id].name}</h3></header>`;
    for (const n of list) {
      const b = document.createElement('button');
      b.disabled = !isOpen(n);
      b.className = n === nextUp() ? 'now' : '';
      b.innerHTML = `<i>${n.id + 1}</i><b>${n.name}</b><span>${isOpen(n) ? earned(n).map((s) => (s ? STAR.replace('"star"', '"star on"') : STAR)).join('') : LOCK}</span>`;
      b.setAttribute('aria-label', `Night ${n.id + 1}, ${n.name}, ${isOpen(n) ? `${earned(n).filter(Boolean).length} of 3 stars` : 'locked'}`);
      b.onclick = () => go(n);
      box.append(b);
    }
    return box;
  }));
  show('nights');
  $('#places .now')?.scrollIntoView({ block: 'center', inline: 'center' });
}

function drawHats() {
  $('#rack').replaceChildren(...Object.keys(NEED).map((h) => {
    const b = document.createElement('button'), open = total() >= NEED[h];
    b.disabled = !open;
    b.setAttribute('aria-pressed', save.hat === h);
    b.setAttribute('aria-label', open ? `${h} hat` : `${h} hat, needs ${NEED[h]} stars`);
    b.innerHTML = `<img alt="" src="${icons['hat-' + h]}">${open ? '' : `<span>${STAR}${NEED[h]}</span>`}`;
    b.onclick = () => wear(h);
    return b;
  }));
  show('wardrobe');
}
function wear(h) {
  save.hat = h;
  keep();
  audio.play('grab');
  for (const b of $('#rack').children) b.setAttribute('aria-pressed', b.getAttribute('aria-label') === `${h} hat`);
}

// ---------- a night ----------

const label = (n) => ({ world: n.map, level: n.id === 'endless' ? 'endless' : String(n.id + 1) });

async function go(n, power = null) {
  if (play.fetching) return;
  audio.unlock();
  run?.close();
  night = n;
  tookSecond = false;
  for (const s of SCREENS) $('#' + s).hidden = true;
  if (play.map.id !== n.map) {
    site.say('in_game_loading_started');
    await play.useMap(n.map);
    site.say('in_game_loading_stopped');
    if (play.map.id !== n.map) return void setTimeout(() => (($('#loading').hidden = true), drawHome()), 3000); // no connection: back to the menu
  }
  audio.music('sneak');
  // Somebody who lost twice in a row meets a sleepier Gus.
  const ease = Math.min(0.6, Math.max(0, (save.lost[n.id] ?? 0) - 1) * 0.2);
  coach = n.first && !earned(n)[0] ? createCoach(phone) : null;
  $('#coach').hidden = true;
  gus = createGus(audio);
  audio.loadVoice();
  seen = null;
  lives(3 + (n.cousins ? 1 : 0));
  run = startNight(n, { name: 'You', hat: save.hat, ease, power }, onMessage, onLast);
  play.use(run);
  hold(false);
  site.say('level_started', label(n));
  site.say('gameplay_started');
  const after = PLACES[PLACES.indexOf(n.map) + 1];
  if (after && NIGHTS.some((k) => k.map === after && k.id - n.id <= 3)) setTimeout(() => fetchAhead(after), 15000);
}

function lives(n) {
  $('#lives').innerHTML = RAT.repeat(Math.max(0, n));
  $('#lives').setAttribute('aria-label', `${n} lives left`);
}

function onMessage(m) {
  if (m.t === 'ev' && m.k === 'caught' && m.left !== null) lives(m.left);
  if (m.t === 's') seen = m;
  if (run) gus.hear(m, run.game);
  if (play.onMessage(m)) {
    if (m.t === 's') coach?.(play);
    return;
  }
  if (m.t === 'end') finish(m);
}

const LOST = {
  caged: ['Caged!', ['Walk beside other rats. Gus loses you in a crowd.', 'Running and dragging give you away. Wait until he looks elsewhere.', 'Swept up? Mash the grab button in the cage to pick the lock.', 'A butter trap behind you makes Gus slip.']],
  sunrise: ['Too late', ['Take the things nearest to a rat hole first.', 'Both rat holes count. Use the closer one.', 'Run while Gus is far away, walk when he is near.', 'Tunnels are the fastest way across the building.']],
  hide: ['The sun is up', ['You were in the cage at sunrise. Stay near a tunnel for the last seconds.', 'Gus hears your squeak. Move on right after it.']],
  rivals: ['The rivals win', ['You can pull loot out of their paws.', 'Take what lies near your own rat hole first.']],
};
const WON = { cake: 'The cake is ours', list: 'Everything is home', feast: 'The larder is full', hide: 'Not a hair touched', crown: 'Long live the king', rivals: 'Our family wins' };

function finish(m) {
  const n = night, before = total(), old = earned(n), got = n.endless ? [] : starsFor(n, m, seen?.m);
  coach = null;
  $('#coach').hidden = true;
  site.say('gameplay_stopped');
  site.say(m.won ? 'level_completed' : 'level_failed', label(n));
  if (n.endless) return finishEndless(seen?.m.points ?? 0);
  if (m.won) {
    save.stars[n.id] = got.map((s, i) => (s || old[i] ? 1 : 0)).join('');
    save.open = Math.max(save.open, Math.min(NIGHTS.length - 1, n.id + 1));
    delete save.lost[n.id];
  } else save.lost[n.id] = (save.lost[n.id] ?? 0) + 1;
  keep();

  const [title, tips] = LOST[m.why] ?? LOST.caged;
  $('#end h2').textContent = m.won ? (n.id === NIGHTS.length - 1 ? 'Not a crumb left' : WON[m.why]) : title;
  $('#endwhy').textContent = m.won ? (n.mode === 'hide' ? 'The sun is up and you are free.' : `${time(m.left)} of night left.`) : pickOne(tips);
  $('#goals').hidden = false;
  $('#goals').replaceChildren(...goals(n).map((text, i) => {
    const li = document.createElement('li');
    li.innerHTML = STAR;
    li.append(text);
    li.className = got[i] ? 'got' : old[i] ? 'had' : '';
    li.style.setProperty('--at', `${0.25 + i * 0.35}s`);
    return li;
  }));
  if (got.every(Boolean)) site.say('player_got_achievement');
  got.forEach((s, i) => s && setTimeout(() => play.screen === 'end' && audio.play('star'), 300 + i * 350));
  const hat = Object.keys(NEED).find((h) => NEED[h] > before && NEED[h] <= total());
  prize(hat);
  const last = n.id === NIGHTS.length - 1;
  $('#next').textContent = !m.won ? 'Try again' : last ? 'All nights' : `Night ${n.id + 2}: ${NIGHTS[n.id + 1].name}`;
  $('#next').onclick = () => (!m.won ? breakThen(() => go(n)) : last ? drawNights() : breakThen(() => go(NIGHTS[n.id + 1])));
  const lost = save.lost[n.id] ?? 0, power = pickOne(['zoom', 'ghost', 'butter']);
  reward('#boost', !m.won, `Try again with ${POWERS[power].name}`, 'boost', () => go(n, power));
  reward('#skip', !m.won && lost >= 3 && !last, 'Skip this night', 'skip', () => {
    save.open = Math.max(save.open, n.id + 1);
    keep();
    go(NIGHTS[n.id + 1]);
  });
  $('#again').hidden = !m.won;
  over(m.won);
}

function finishEndless(points) {
  const record = points > save.best;
  if (record) (save.best = points), site.score(points);
  keep();
  $('#end h2').textContent = record ? 'A new record' : 'The night is over';
  $('#endwhy').textContent = `You carried home loot worth ${points}. ${record ? '' : `Your best is ${save.best}.`}`;
  $('#goals').hidden = true;
  prize(null);
  $('#next').textContent = 'Play again';
  $('#next').onclick = () => breakThen(() => go(ENDLESS));
  const power = pickOne(['zoom', 'ghost', 'butter']);
  reward('#boost', true, `Start with ${POWERS[power].name}`, 'boost', () => go(ENDLESS, power));
  reward('#skip', false);
  $('#again').hidden = true;
  over(record);
}

function over(won) {
  audio.music('off');
  audio.play(won ? 'win' : 'lose');
  play.use(null);
  run.close();
  run = null;
  show('end');
}

function prize(hat) {
  $('#prize').hidden = !hat;
  if (!hat) return;
  $('#prize img').src = icons['hat-' + hat];
  $('#prize p').textContent = 'A new hat!';
  const b = $('#prize button');
  b.textContent = 'Wear it';
  b.disabled = false;
  b.onclick = () => (wear(hat), (b.textContent = 'Looking good'), (b.disabled = true));
  setTimeout(() => play.screen === 'end' && audio.play('unlock'), 1500);
}

// ---------- ads ----------

const during = (on) => {
  audio.hush('ad', on);
  document.body.classList.toggle('ad', on);
};
/** The pause between two nights: the site may show an ad in it. */
async function breakThen(next) {
  if (breakThen.busy) return;
  breakThen.busy = true;
  audio.unlock();
  await site.interstitial('between_nights', during);
  breakThen.busy = false;
  next();
}
/** A button that gives something for watching an ad. It only shows where the site has such ads. */
function reward(id, wanted, text, placement, give) {
  const b = $(id);
  b.hidden = !wanted || !site.canReward;
  if (b.hidden) return;
  b.disabled = false;
  b.innerHTML = `${FILM}<span>${text}<small>Watch an ad</small></span>`;
  b.onclick = async () => {
    b.disabled = true;
    const got = await site.rewarded(placement, during);
    if (got === true) return give();
    b.disabled = got !== 'early';
    b.querySelector('small').textContent = got ? 'Watch it to the end' : 'No ad right now';
  };
}

/** The night is about to be lost. Once a night there may be another chance. */
function onLast(why) {
  if (tookSecond || !site.canReward || night.endless || why === 'hide' || why === 'rivals') return false;
  tookSecond = true;
  setTimeout(() => {
    play.freeze(true);
    input.enabled = false;
    release();
    const late = why === 'sunrise';
    $('#offertitle').textContent = late ? 'The sun is coming up' : 'Caged three times';
    $('#offer p').textContent = late ? 'Close the curtains and get 45 more seconds?' : 'Slip out of the cage and get one more life?';
    reward('#take', true, late ? 'Close the curtains' : 'Slip out', late ? 'curtains' : 'second_life', () => {
      $('#offer').close('taken');
      run.second();
      if (!late) lives(1);
      hold(false);
    });
    $('#offer').showModal();
  }, why === 'sunrise' ? 300 : 900); // let the cage door slam first
  return true;
}
$('#refuse').onclick = () => $('#offer').close('refused');
$('#offer').onclose = () => {
  if ($('#offer').returnValue === 'taken') return;
  play.freeze(false);
  run?.giveUp();
};
$('#offer').oncancel = () => ($('#offer').returnValue = 'refused');

// ---------- pausing ----------

let held = false;
/** Stops or continues the round, its picture and its sound. */
function hold(on) {
  held = on;
  run?.pause(on);
  play.freeze(on);
  audio.hush('paused', on);
  input.enabled = !on && play.screen === 'game';
  if (on) return release();
  if (play.screen !== 'game') return;
  document.activeElement?.blur(); // or the space bar would press the pause button again
  freed = false;
  input.capture().catch(() => {});
}
function pause() {
  if (play.screen !== 'game' || held || $('#offer').open || !run) return;
  hold(true);
  $('#pause .small').textContent = night.endless ? night.name : `Night ${night.id + 1}: ${night.name}`;
  $('#pause').showModal();
  site.say('level_paused', label(night));
  site.say('gameplay_stopped');
}
function resume() {
  if (!held) return;
  hold(false);
  site.say('level_resumed', label(night));
  site.say('gameplay_started');
}
$('#menu').onclick = pause;
$('#pause').onclose = () => {
  if ($('#pause').returnValue === 'left') return;
  if (play.screen === 'game') resume();
};
$('#resume').onclick = () => $('#pause').close('');
$('#restart').onclick = () => {
  $('#pause').close('left');
  held = false;
  audio.hush('paused', false);
  go(night);
};
$('#quit').onclick = () => {
  $('#pause').close('left');
  held = false;
  run?.close();
  run = null;
  play.use(null);
  play.freeze(false);
  audio.hush('paused', false);
  coach = null;
  site.say('level_failed', label(night));
  drawHome();
};
$('#sense').value = save.sense;
$('#sense').oninput = () => (input.sense = save.sense = +$('#sense').value);
$('#sense').onchange = keep;
// The browser gives the mouse back when somebody presses Escape. That is a pause, not a lost mouse.
document.addEventListener('pointerlockchange', () => !document.pointerLockElement && !freed && pause());
document.addEventListener('visibilitychange', () => {
  audio.hush('hidden', document.hidden);
  if (document.hidden) pause();
});
addEventListener('blur', () => setTimeout(() => !document.hasFocus() && pause(), 150));
addEventListener('keydown', (e) => e.code === 'KeyP' && pause());
site.onPause((on) => (audio.hush('portal', on), on && pause()));
site.onSilence((on) => audio.hush('site', on));

// ---------- buttons ----------

const mute = $('#mute');
mute.setAttribute('aria-pressed', save.muted);
mute.onclick = () => {
  save.muted = !save.muted;
  audio.setMuted(save.muted);
  audio.unlock();
  mute.setAttribute('aria-pressed', save.muted);
  keep();
};
$('#go').onclick = () => go(nextUp());
$('#endless').onclick = () => go(ENDLESS);
$('#tonights').onclick = drawNights;
$('#tohats').onclick = drawHats;
$('#leave').onclick = drawNights;
$('#again').onclick = () => breakThen(() => go(night));
for (const b of document.querySelectorAll('.back')) b.onclick = drawHome;
document.addEventListener('click', (e) => {
  audio.unlock();
  if (e.target.closest('button') && play.screen !== 'game') audio.play('click');
});
addEventListener('contextmenu', (e) => e.preventDefault());

$('#boot').remove();
document.body.classList.remove('booting');
drawHome();
site.say('game_ready');
if (new URLSearchParams(location.search).has('debug')) {
  const { steerRat } = await import('../src/ratbot.js');
  window.game = { play, input, view, save, site, go, audio, NIGHTS, ENDLESS, steerRat, get run() { return run; }, get night() { return night; }, get gus() { return gus; } };
}
