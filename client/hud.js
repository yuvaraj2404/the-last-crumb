import * as THREE from 'three';
import { LOOT, POWERS, TWISTS, HATS } from '../shared/config.js';
import { buildLoot, buildPower } from './loot.js';
import { prepare } from './assets.js';
import { buildHat, buildCage, Rat } from './chars.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export const $ = (s) => document.querySelector(s);
const el = (tag, cls, text) => Object.assign(document.createElement(tag), { className: cls ?? '', textContent: text ?? '' });

/** Draws every item once with a throwaway renderer, so the icons are the real models. */
export async function makeIcons() {
  const r = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  r.setSize(128, 128);
  r.toneMapping = THREE.ACESFilmicToneMapping;
  r.toneMappingExposure = 0.8;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(28, 1, 0.1, 50), sun = new THREE.DirectionalLight(0xffffff, 2);
  sun.position.set(2, 4, 3);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xb89a8a, 0.6), sun);
  scene.environment = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture;
  const shot = (obj) => {
    scene.add(obj);
    const b = new THREE.Box3().setFromObject(obj), c = b.getCenter(new THREE.Vector3()), size = b.getSize(new THREE.Vector3()).length();
    cam.position.set(c.x + size * 0.9, c.y + size * 0.75, c.z + size * 1.35);
    cam.lookAt(c);
    r.render(scene, cam);
    scene.remove(obj);
    return r.domElement.toDataURL();
  };
  const icons = {};
  const models = { cage: buildCage() };
  for (const k in LOOT) models[k] = buildLoot(k);
  for (const k in POWERS) models[k] = buildPower(k);
  for (const k of HATS) models['hat-' + k] = buildHat(k);
  scene.add(...Object.values(models));
  await prepare(r, scene, cam);
  scene.remove(...Object.values(models));
  for (const k in models) icons[k] = shot(models[k]);
  // Family portraits for the hotel's picture frames
  const paper = document.createElement('canvas');
  [paper.width, paper.height] = [2, 256];
  const g = paper.getContext('2d'), fade = g.createLinearGradient(0, 0, 0, 256);
  ['#2b221a', '#4a3a2a', '#120d0a'].forEach((c, i) => fade.addColorStop(i / 2, c));
  g.fillStyle = fade;
  g.fillRect(0, 0, 2, 256);
  scene.background = new THREE.CanvasTexture(paper);
  scene.background.colorSpace = THREE.SRGBColorSpace;
  r.setSize(480, 368);
  cam.aspect = 480 / 368;
  cam.fov = 24;
  cam.updateProjectionMatrix();
  r.toneMappingExposure = 0.6;
  icons.portraits = ['top', 'crown', 'flower', 'cowboy'].map((h, i) => {
    const rat = new Rat(i * 3 + 1);
    rat.wear(h);
    rat.update(0, 0, 0, 1, false, true);
    rat.group.rotation.y = i % 2 ? 0.55 : -0.55;
    scene.add(rat.group);
    cam.position.set(0, 0.34, 1.75);
    cam.lookAt(0, 0.2, 0.05);
    r.render(scene, cam);
    scene.remove(rat.group);
    rat.dispose();
    return r.domElement.toDataURL('image/jpeg', 0.9);
  });
  r.dispose();
  r.forceContextLoss();
  return icons;
}

export function createHud(icons) {
  const loot = $('#loot'), markers = $('#markers'), pool = new Map();
  let alertTimer, last = {};
  // Touch the page only when a value really changed.
  const once = (key, value, fn) => {
    if (last[key] === value) return;
    last[key] = value;
    fn(value);
  };

  return {
    reset(round) {
      last = {};
      $('#toasts').replaceChildren();
      markers.replaceChildren();
      pool.clear();
      loot.replaceChildren(...round.loot.map((kind) => {
        const li = el('li'), img = el('img'), span = el('span', '', LOOT[kind].name), small = el('small');
        img.src = icons[kind];
        img.alt = LOOT[kind].name;
        const text = el('div');
        text.append(span, small);
        li.append(img, text);
        return li;
      }));
      document.body.classList.toggle('as-rat', round.role === 'rat');
      document.body.classList.toggle('as-gus', round.role === 'gus');
      this.power(round.power);
      if ($('#say')) this.say('');
      this.alert('');
    },
    card(title, text, note) {
      const c = $('#card');
      c.hidden = true;
      void c.offsetWidth; // restarts the animation
      c.children[0].textContent = title;
      c.children[1].textContent = text;
      c.children[2].textContent = note ?? '';
      c.hidden = false;
    },
    time(left, total) {
      once('time', left, () => {
        $('#time').textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
        $('#clock b').style.width = `${(1 - left / total) * 100}%`;
        $('#clock').classList.toggle('late', left <= 30);
      });
    },
    loot(items, round) {
      items.forEach(([, , , state, carriers], i) => {
        const worth = LOOT[round.loot[i]].need, need = Math.min(worth, round.mode === 'rivals' ? Math.ceil(round.rats / 2) : round.rats);
        once('loot' + i, `${state}${carriers}`, () => {
          const li = loot.children[i];
          li.className = state === 2 ? 'home' : state === 0 ? 'locked' : carriers ? 'moving' : '';
          li.querySelector('small').textContent = state === 2 ? (round.mode === 'feast' ? 'More is coming' : 'Home') : state === 0 ? 'Comes last' : carriers ? `${carriers} of ${need} pulling` : (round.mode === 'feast' ? `Worth ${worth}. ` : '') + (need > 1 ? `Needs ${need} rats` : 'One rat');
        });
      });
    },
    /** How the game stands: [text, 0..1]. */
    goal([text, share]) {
      once('goal', text, () => {
        $('#goal').hidden = !text;
        $('#goal span').textContent = text;
        $('#goal b').style.width = `${Math.min(1, share) * 100}%`;
      });
    },
    power(kind) {
      const b = $('#power');
      b.className = kind ? 'ready' : 'empty';
      kind ? (b.firstElementChild.src = icons[kind]) : b.firstElementChild.removeAttribute('src');
      b.children[1].textContent = kind ? POWERS[kind].name : 'Power-up';
    },
    whistle(seconds) {
      once('whistle', seconds, () => {
        const b = $('#power');
        b.className = seconds ? 'empty' : 'ready';
        b.firstElementChild.removeAttribute('src');
        b.children[1].textContent = seconds ? `Whistle in ${seconds}` : 'Blow whistle';
      });
    },
    prompt(key, text) {
      once('prompt', key + text, () => {
        const p = $('#prompt');
        p.replaceChildren(...(text ? [el('kbd', '', key), text] : []));
      });
    },
    action(label) {
      once('act', label, () => ($('#act').textContent = label));
    },
    stamina(v) {
      once('stamina', Math.round(v * 50), () => {
        $('#stamina b').style.width = `${v * 100}%`;
        $('#stamina').classList.toggle('low', v < 0.25);
      });
    },
    caged(show, text, progress) {
      once('caged', show, () => ($('#caged').hidden = !show));
      if (!show) return;
      once('cagedText', text, () => ($('#caged p').textContent = text));
      $('#caged b').style.width = `${progress * 100}%`;
    },
    wobble(show, v) {
      once('wobbling', show, () => ($('#wobble').hidden = !show));
      if (!show) return;
      $('#wobble b').style.width = `${v * 100}%`;
      $('#wobble').classList.toggle('high', v > 0.6);
    },
    danger(v) {
      once('danger', Math.round(v * 20), () => ($('#vignette').style.opacity = v));
    },
    toast(text) {
      const p = el('p', '', text);
      const box = $('#toasts');
      box.append(p);
      while (box.children.length > 3) box.firstChild.remove();
      setTimeout(() => p.remove(), 3600);
    },
    /** What Gus says into the telephone, for everybody who is near him. */
    say(text) {
      let p = $('#say');
      if (!p) $('#hud').append((p = el('p'))), (p.id = 'say');
      p.textContent = text ? `“${text}”` : '';
      clearTimeout(this.saying);
      if (text) this.saying = setTimeout(() => this.say(''), 2200 + text.length * 55);
    },
    alert(text, danger, ms = 1600) {
      clearTimeout(alertTimer);
      const a = $('#alert');
      a.textContent = text;
      a.classList.toggle('danger', !!danger);
      if (text) alertTimer = setTimeout(() => (a.textContent = ''), ms);
    },
    /** Signs floating over things in the world. list = [{ id, x, y, z, icon, text, edge }] */
    markers(list, camera, lowest) {
      const seen = new Set(), placed = [], w = innerWidth, h = innerHeight, v = new THREE.Vector3();
      for (const m of list) {
        v.set(m.x, m.y, m.z).applyMatrix4(camera.matrixWorldInverse);
        const behind = v.z > -0.1;
        v.applyMatrix4(camera.projectionMatrix);
        if (behind) (v.x = -v.x * 10), (v.y = -Math.abs(v.y) * 10);
        const off = behind || Math.abs(v.x) > 0.92 || Math.abs(v.y) > 0.86;
        if (off && !m.edge) continue;
        if (off) {
          const k = Math.min(0.9 / Math.abs(v.x || 1e-6), 0.62 / Math.abs(v.y || 1e-6));
          (v.x *= k), (v.y = Math.max(lowest, v.y * k));
        }
        seen.add(m.id);
        let d = pool.get(m.id);
        if (!d) {
          d = el('div', m.icon ? 'spot' : 'name');
          if (m.icon) d.append(Object.assign(el('img'), { src: icons[m.icon], alt: '' }));
          d.append(el('span'));
          markers.append(d);
          pool.set(m.id, d);
        }
        d.classList.toggle('edge', off);
        d.classList.toggle('rival', !!m.rival);
        const span = d.lastChild;
        if (span.textContent !== m.text) span.textContent = m.text;
        const x = ((v.x + 1) / 2) * w;
        let y = ((1 - v.y) / 2) * h;
        if (m.icon) {
          // Signs pushed to the same edge line up instead of covering each other.
          while (placed.some((q) => Math.abs(q[0] - x) < 46 && Math.abs(q[1] - y) < 54)) y += 18;
          placed.push([x, y]);
        }
        d.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`;
      }
      for (const [id, d] of pool) if (!seen.has(id)) d.remove(), pool.delete(id);
    },
    twistNote: (t) => (t ? `${TWISTS[t].name}: ${TWISTS[t].hint}` : ''),
  };
}
