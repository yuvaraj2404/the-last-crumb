import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { LOOT, POWERS, F } from '../shared/config.js';
import { blocked } from '../shared/collide.js';
import { createWorld, shine, blank } from './world.js';
import { Rat, Gus, buildCage, buildHat, buildHandBroom, fur } from './chars.js';
import { buildLoot, buildCrumb } from './loot.js';
import { A, freeCopies, prepare } from './assets.js';
import { buildTelephone } from './telephone.js';
import { createDebris } from './debris.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { createEffects, LENS } from './effects.js';

// AgX rolls bright colours off like film but comes out flat, so give it back some contrast and colour.
const LOOK = 'color = AgXOutsetMatrix * color;';
if (!THREE.ShaderChunk.tonemapping_pars_fragment.includes(LOOK)) throw new Error('three.js changed its AgX shader');
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace(LOOK, `color = pow(max(color, 0.0), vec3(1.26));
	color = max(vec3(0.0), mix(vec3(dot(color, vec3(0.2126, 0.7152, 0.0722))), color, 1.1));
	${LOOK}`);

const damp = (rate, dt) => 1 - Math.exp(-rate * dt);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

export async function createView(canvas, phone, play, portraits) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: phone, powerPreference: 'high-performance' });
  renderer.userData = { phone };
  renderer.toneMapping = THREE.AgXToneMapping;
  renderer.toneMappingExposure = 1.9;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, 1, 0.06, 80);
  scene.background = new THREE.Color(0x2c2017);
  const effects = createEffects(scene, phone);
  let map = null, world = null, debris = null;

  // ---------- picture quality ----------
  let ratio = Math.min(devicePixelRatio, 1.5), composer = null, lensPass = null, mirror = null;
  if (!phone) {
    composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }));
    composer.addPass(new RenderPass(scene, camera));
    composer.addPass(new UnrealBloomPass(new THREE.Vector2(1, 1), 0.14, 0.5, 1.6));
    composer.addPass(new OutputPass());
    composer.addPass((lensPass = new ShaderPass(LENS)));
    mirror = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  }
  function resize() {
    const w = innerWidth, h = innerHeight;
    renderer.setPixelRatio(ratio);
    renderer.setSize(w, h, false);
    composer?.setPixelRatio(ratio);
    composer?.setSize(w, h);
    lensPass?.uniforms.uPixel.value.set(1 / (w * ratio), 1 / (h * ratio));
    mirror?.setSize(Math.ceil((w * ratio) / 2), Math.ceil((h * ratio) / 2));
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  addEventListener('resize', resize);
  resize();
  if (phone) fur.amount = 0.6;
  let slow = 0, frames = 0, spent = 0;
  /** Drops the floor mirror, thins the fur, lowers the resolution, then drops the glow, on machines that cannot keep up. */
  function adapt(dt) {
    if (document.hidden || dt > 0.2) return;
    spent += dt;
    if (++frames < 60) return;
    slow = spent / frames > 1 / 42 ? slow + 1 : 0;
    frames = spent = 0;
    if (slow < 2) return;
    slow = 0;
    if (mirror) (mirror.dispose(), (mirror = null), (shine.uMirrorOn.value = 0), (shine.uMirror.value = blank));
    else if (fur.amount > 0.3) fur.amount *= 0.6;
    else if (ratio > 0.8) ratio = Math.max(0.75, ratio * 0.8);
    else if (composer) (composer.dispose(), (composer = null));
    else return;
    resize();
  }

  // ---------- things that move ----------
  const rats = new Map(), gus = new Gus(), cage = buildCage(), items = [], crumbs = [], puddles = [];
  const hand = new THREE.Group();
  hand.add(buildHandBroom());
  hand.position.set(0.5, -0.45, -1);
  hand.rotation.set(-0.35, 0.2, 0.22);
  hand.scale.setScalar(0.72);
  hand.visible = false;
  camera.add(hand);
  scene.add(camera, gus.group, cage);
  // Layer 1 is what the floor mirror leaves out.
  camera.layers.enable(1);
  for (const o of [hand, ...effects.unseen]) o.traverse((m) => m.layers.set(1));
  gus.group.visible = cage.visible = false;

  // The crown of King Rat, floating where nobody wears it.
  const crown = new THREE.Group().add(buildHat('crown'));
  crown.scale.setScalar(1.6);
  crown.visible = false;
  scene.add(crown);

  let telephone = null; // only built where somebody may ring

  const ringGeo = new THREE.RingGeometry(0.85, 1, 40).rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xffd272, transparent: true, opacity: 0.8, depthWrite: false, toneMapped: false });

  // Confetti, dust, stars and cream all come from this one pool.
  const COUNT = 160, bits = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ roughness: 0.45 }), COUNT);
  const bit = Array.from({ length: COUNT }, () => ({ life: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), size: 0 }));
  bits.frustumCulled = false;
  for (let i = 0; i < COUNT; i++) bits.setColorAt(i, new THREE.Color(1, 1, 1));
  scene.add(bits);
  let nextBit = 0;
  const mat4 = new THREE.Matrix4(), quat = new THREE.Quaternion(), vec = new THREE.Vector3(), col = new THREE.Color();
  function burst(x, y, z, colors, n = 14, speed = 2.4, size = 0.028, paper = false) {
    for (let i = 0; i < n; i++) {
      const b = bit[nextBit], a = Math.random() * 6.28;
      b.p.set(x, y, z);
      b.v.set(Math.cos(a) * speed * Math.random(), speed * (0.5 + Math.random()), Math.sin(a) * speed * Math.random());
      b.life = 0.6 + Math.random() * 0.6;
      b.size = size * (0.6 + Math.random() * 0.8);
      b.paper = paper;
      bits.setColorAt(nextBit, col.set(colors[i % colors.length]));
      nextBit = (nextBit + 1) % COUNT;
    }
    bits.instanceColor.needsUpdate = true;
  }
  function stepBits(dt) {
    bit.forEach((b, i) => {
      b.life -= dt;
      b.v.y -= (b.paper ? 2.6 : 7) * dt;
      if (b.paper) b.v.multiplyScalar(Math.exp(-1.6 * dt));
      b.p.addScaledVector(b.v, dt);
      if (b.p.y < 0.03) (b.p.y = 0.03), b.v.multiplyScalar(0.4);
      const s = b.life > 0 ? b.size * Math.min(1, b.life * 4) : 0;
      quat.setFromAxisAngle(vec.set(0.6, 0.8, 0), b.life * 9);
      bits.setMatrixAt(i, mat4.compose(b.p, quat, vec.set(s, b.paper ? s * 0.08 : s, b.paper ? s * 0.6 : s)));
    });
    bits.instanceMatrix.needsUpdate = true;
  }

  const pooled = (list, make) => (n) => {
    while (list.length < n) (list.push(make()), scene.add(list.at(-1)));
    list.forEach((o, i) => (o.visible = i < n));
    return list;
  };
  const crumbKit = buildCrumb(), showCrumbs = pooled(crumbs, () => crumbKit.clone());
  // Melted butter: an uneven, slightly domed pool.
  const P = new THREE.LatheGeometry([[0, 0.03], [0.55, 0.029], [0.85, 0.025], [0.95, 0.017], [0.99, 0.007], [1, 0]].map(([x, y]) => new THREE.Vector2(x, y)).reverse(), 72);
  const at = P.attributes.position;
  for (let i = 0; i < at.count; i++) {
    const a = Math.atan2(at.getZ(i), at.getX(i)), r = POWERS.butter.r * (0.9 + 0.09 * Math.sin(a * 3 + 1) + 0.06 * Math.sin(a * 5 + 2) + 0.03 * Math.sin(a * 11));
    at.setXYZ(i, at.getX(i) * r, at.getY(i), at.getZ(i) * r * 0.86);
  }
  P.computeVertexNormals();
  const puddle = new THREE.Mesh(P, new THREE.MeshPhysicalMaterial({ color: 0xe3b30f, roughness: 0.22, transparent: true, opacity: 0.86, clearcoat: 1, clearcoatRoughness: 0.05, side: THREE.DoubleSide }));
  const showPuddles = pooled(puddles, () => puddle.clone());

  /** Gets every material ready side by side, then draws everything once, off screen, so the first look into a room never stutters. */
  async function warmUp(file) {
    const seen = [], rat = new Rat(0);
    rat.wear('top');
    rat.group.traverse((o) => (o.visible = true));
    scene.add(rat.group);
    scene.traverse((o) => {
      if (!o.isMesh) return;
      seen.push([o, o.frustumCulled]);
      o.frustumCulled = false;
    });
    const tiny = new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType });
    for (const target of [tiny, null]) {
      renderer.setRenderTarget(target);
      await prepare(renderer, scene, camera);
    }
    world.reflections();
    for (const target of composer ? [tiny, null] : [null]) {
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
    }
    renderer.setRenderTarget(null);
    for (const [o, was] of seen) o.frustumCulled = was;
    scene.remove(rat.group);
    rat.dispose();
    tiny.dispose();
    freeCopies(renderer, [...Object.values(A).map((f) => f.scene), file.scene]);
  }

  // ---------- floor mirror: the scene once more, seen from under the floor ----------
  const below = new THREE.PerspectiveCamera(), ahead = new THREE.Vector3(), cut = new THREE.Plane(), slab = new THREE.Vector4(), corner = new THREE.Vector4();
  function reflect() {
    const m = camera.matrixWorld.elements;
    below.position.set(m[12], -m[13], m[14]);
    below.up.set(m[4], -m[5], m[6]);
    below.lookAt(ahead.set(m[12] - m[8], -m[13] + m[9], m[14] - m[10]));
    below.updateMatrixWorld();
    below.projectionMatrix.copy(camera.projectionMatrix);
    // Tilt the near plane onto the floor (Lengyel's trick), or the floor's own underside would fill the picture.
    const p = below.projectionMatrix.elements;
    cut.normal.set(0, 1, 0);
    cut.constant = -0.015;
    cut.applyMatrix4(below.matrixWorldInverse);
    slab.set(cut.normal.x, cut.normal.y, cut.normal.z, cut.constant);
    corner.set((Math.sign(slab.x) + p[8]) / p[0], (Math.sign(slab.y) + p[9]) / p[5], -1, (1 + p[10]) / p[14]);
    slab.multiplyScalar(2 / slab.dot(corner));
    p[2] = slab.x;
    p[6] = slab.y;
    p[10] = slab.z + 1;
    p[14] = slab.w;
    below.projectionMatrixInverse.copy(below.projectionMatrix).invert();
    shine.uMirror.value = blank; // a picture cannot be read while it is being drawn
    shine.uMirrorOn.value = 0;
    renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(mirror);
    renderer.render(scene, below);
    renderer.setRenderTarget(null);
    renderer.shadowMap.autoUpdate = true;
    shine.uMirrorAt.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(below.projectionMatrix).multiply(below.matrixWorldInverse);
    shine.uMirror.value = mirror.texture;
    shine.uMirrorOn.value = 1;
  }

  let clock = 0, trauma = 0;
  let opening = 1; // 0..1: a round begins with a look at the cake
  const cam = { dist: 2.2, x: 0, z: 0, under: 0, bulk: 0, up: 0.4, eye: 3.1, roll: 0 };

  return {
    renderer, camera, gus, burst, puff: effects.puff,
    get world() { return world; },
    get debris() { return debris; },
    get ready() { return !!map; },

    /** Swaps the building. next = arena, file = its model and stored light. */
    async setMap(next, file) {
      this.round(null);
      map = null; // nothing is drawn until the new one is ready
      debris?.dispose();
      world?.dispose();
      shine.uMirrorOn.value = 0;
      shine.uMirror.value = blank;
      world = createWorld(scene, renderer, portraits, next, file);
      world.blankReflections();
      debris = createDebris(scene, play, next);
      effects.setMap(next);
      await warmUp(file);
      map = next;
      this.round(null);
    },

    round(info) {
      for (const i of items) scene.remove(i.group);
      items.length = 0;
      for (const kind of info?.loot ?? ['cake']) {
        const group = new THREE.Group(), model = buildLoot(kind), ring = new THREE.Mesh(ringGeo, ringMat);
        ring.position.y = 0.03;
        ring.scale.setScalar(LOOT[kind].r + 0.3);
        group.add(model, ring);
        scene.add(group);
        ring.visible = false;
        if (!info && map) group.position.set(map.cake.x, 0, map.cake.z);
        items.push({ group, model, ring, r: LOOT[kind].r, sway: 0, tip: 0, lift: 0, jolt: 0 });
      }
      for (const [id, r] of rats) scene.remove(r.group), r.dispose(), rats.delete(id);
      cage.visible = gus.group.visible = !!info;
      if (info) cage.position.set(info.cage.x, 0, info.cage.z);
      hand.visible = info?.role === 'gus';
      shine.uWax.value = info?.twist === 'wax' ? 1 : 0;
      trauma = 0;
      opening = info && !calm ? 0 : 1;
      showCrumbs(0);
      showPuddles(0);
      crown.visible = false;
      debris?.reset();
    },

    /** list = [{ eid, x, z, yaw, flags, hat }]. onStep(rat) fires when a running rat's claws hit the floor. */
    rats(dt, list, onStep) {
      const seen = new Set(), away = (r) => Math.hypot(r.x - camera.position.x, camera.position.y, r.z - camera.position.z);
      const close = new Set([...list].sort((a, b) => away(a) - away(b)).slice(0, phone ? 3 : 7).filter((r) => away(r) < (phone ? 3.4 : 6)).map((r) => r.eid));
      for (const r of list) {
        seen.add(r.eid);
        let m = rats.get(r.eid);
        if (!m) {
          m = new Rat(r.eid);
          Object.assign(m, { x: r.x, z: r.z, speed: 0, step: 0 });
          scene.add(m.group);
          rats.set(r.eid, m);
        }
        if (m.hatKind !== r.hat) m.wear((m.hatKind = r.hat));
        const v = Math.hypot(r.x - m.x, r.z - m.z) / Math.max(dt, 0.001);
        if (v > 0.2) m.back = !!(r.flags & F.CARRY) && (r.x - m.x) * Math.sin(r.yaw) + (r.z - m.z) * Math.cos(r.yaw) < 0;
        m.speed += (Math.min(v, 9) - m.speed) * damp(14, dt);
        (m.x = r.x), (m.z = r.z);
        m.group.position.set(r.x, 0, r.z);
        m.group.rotation.y = r.yaw;
        m.update(dt, m.speed, r.flags, away(r), phone, close.has(r.eid));
        if (m.speed > 3.6 && !(r.flags & F.HIDDEN) && (m.step -= dt) <= 0) (m.step = 0.11), onStep?.(r);
      }
      for (const [id, m] of rats) if (!seen.has(id)) scene.remove(m.group), m.dispose(), rats.delete(id);
    },

    moveGus(dt, g, visible) {
      const v = Math.hypot(g.x - gus.x0, g.z - gus.z0) / Math.max(dt, 0.001);
      gus.speed = (gus.speed ?? 0) + (Math.min(v || 0, 6) - (gus.speed ?? 0)) * damp(12, dt);
      (gus.x0 = g.x), (gus.z0 = g.z);
      gus.group.visible = visible;
      const y = gus.group.position.y;
      gus.group.position.set(g.x, y, g.z);
      gus.group.rotation.order = 'YXZ';
      gus.group.rotation.y = g.yaw;
      return gus.update(dt, gus.speed, g.stun > 0, g.swing, g.phone);
    },

    /** Lets the characters nearest to the camera knock loose things about. */
    physics(dt, movers) {
      const far = (m) => (m.x - camera.position.x) ** 2 + (m.z - camera.position.z) ** 2;
      debris.step(dt, movers.sort((a, b) => far(a) - far(b)));
    },

    items(dt, list, lean, toppled, glow) {
      clock += dt;
      ringMat.opacity = 0.45 + Math.sin(clock * 4) * 0.3;
      list.forEach((s, i) => {
        const it = items[i];
        if (!it) return;
        it.group.visible = s.state !== 2;
        const v = Math.hypot(s.x - it.group.position.x, s.z - it.group.position.z) / Math.max(dt, 0.001);
        it.lift += ((s.carriers ? 1 : 0) - it.lift) * damp(10, dt);
        it.jolt += ((s.carriers ? Math.min(1, v / 1.5) : 0) - it.jolt) * damp(10, dt);
        it.group.position.set(s.x, 0, s.z);
        it.model.rotation.y = s.yaw;
        it.ring.visible = glow && s.state === 1 && !s.carriers;
        const tiers = it.model.userData.tiers;
        if (tiers) {
          // Lean of the tower in world directions, turned into the trolley's own.
          if (toppled) it.tip = Math.min(1, it.tip + dt * (0.6 + it.tip * 7)); // falls faster and faster
          else {
            it.tip = Math.max(0, it.tip - dt * 3);
            if (!it.tip) it.lean = lean;
          }
          if (toppled && Math.hypot(...(it.lean ?? [0, 0])) < 0.05) it.lean = [0.1, 0]; // it has to fall somewhere
          const [lx, lz] = it.lean ?? [0, 0], n = Math.hypot(lx, lz), a = toppled || it.tip ? (n * (1 - it.tip) + 1.42 * it.tip) / (n || 1) : 1;
          const c = Math.cos(s.yaw), q = Math.sin(s.yaw), x = (lx * c - lz * q) * a, z = (lx * q + lz * c) * a;
          tiers.rotation.set(z, 0, -x);
        } else it.model.position.y = it.lift * 0.05 + it.jolt * Math.abs(Math.sin(clock * 12)) * 0.03; // it only bumps along while it moves
      });
    },

    /** at = [x, z] while the crown lies on the floor, null otherwise. */
    crown(at) {
      crown.visible = !!at;
      if (!at) return;
      crown.position.set(at[0], 0.45 + Math.sin(clock * 2.4) * 0.08, at[1]);
      crown.rotation.y = clock * 1.3;
    },

    /** at = [x, z] of the telephone table, or nothing where there is none. state = what Gus does with it (src/call/body.js). */
    telephone(at, state) {
      if (!at) return void (telephone && (telephone.visible = false));
      if (!telephone) scene.add((telephone = buildTelephone()));
      telephone.visible = true;
      telephone.position.set(at[0], 0, at[1]);
      const { phone, receiver, rest } = telephone.userData, t = performance.now() / 1000, ringing = state === 'ring' && t % 3 < 1.4;
      receiver.visible = state === 'idle' || state === 'ring';
      phone.rotation.z = ringing ? Math.sin(t * 70) * 0.05 : 0;
      receiver.position.y = rest + (ringing ? Math.abs(Math.sin(t * 45)) * 0.05 : 0);
      receiver.rotation.z = Math.PI / 2 + (ringing ? Math.sin(t * 60) * 0.06 : 0);
    },

    ground(list, butter) {
      showCrumbs(list.length).forEach((o, i) => {
        if (!o.visible) return;
        o.position.set(list[i][0], 0.34 + Math.sin(clock * 3 + i) * 0.07, list[i][1]);
        o.rotation.y = clock * 1.6 + i;
      });
      showPuddles(butter.length).forEach((o, i) => o.visible && o.position.set(butter[i][0], 0, butter[i][1]));
    },

    /** Behind and above the rat; pulled in smoothly by walls and furniture so it never clips. */
    followRat(dt, p, yaw, pitch, snap, bulk) {
      const ease = (rate) => (snap ? 1 : damp(rate, dt));
      cam.x += (p.x - cam.x) * ease(18);
      cam.z += (p.z - cam.z) * ease(18);
      const inside = (s) => (s.r ? Math.hypot(p.x - s.x, p.z - s.z) < s.r + 0.25 : Math.abs(p.x - s.x) < s.w / 2 + 0.25 && Math.abs(p.z - s.z) < s.d / 2 + 0.25);
      cam.under += ((map.props.some((s) => s.low && inside(s)) ? 1 : 0) - cam.under) * ease(7);
      cam.bulk += (bulk - cam.bulk) * ease(4);
      const tilt = Math.max(-1, Math.min(0.3, pitch)), flat = Math.cos(tilt), want = (2.2 + cam.bulk) * (1 - cam.under) + 1.4 * cam.under; // step back to see past what you are dragging
      const solids = [...map.boxes, ...map.props.filter((s) => !inside(s))];
      /** How much of the way back is free, looking `side` radians off the line. */
      const room = (side) => {
        const bx = -Math.sin(yaw + side) * flat * want, bz = -Math.cos(yaw + side) * flat * want;
        let t = blocked(cam.x, cam.z, cam.x + bx, cam.z + bz, solids, 0.2);
        for (const [o, d, lo, hi] of [[cam.x, bx, map.bounds.x0, map.bounds.x1], [cam.z, bz, map.bounds.z0, map.bounds.z1]]) {
          if (d > 0.001) t = Math.min(t, (hi - 0.45 - o) / d); // clear of the curtains
          if (d < -0.001) t = Math.min(t, (lo + 0.45 - o) / d);
        }
        return Math.max(0.16, Math.min(1, t));
      };
      // Feeling to the sides as well means a table leg eases the camera in before it is in the way.
      const straight = room(0), near = Math.min(straight, 0.35 * straight + 0.65 * Math.min(room(-0.3), room(0.3)) + 0.3);
      const far = want * near;
      cam.dist += (far - cam.dist) * ease(far < cam.dist ? 11 : 2.6);
      cam.dist -= Math.max(0, cam.dist - want * straight - 0.3) * ease(16); // hurry when something solid is in the way
      cam.up += (0.4 + cam.bulk * 0.55 - cam.up) * ease(5);
      const lift = cam.up + Math.max(0, 1 - cam.dist / 2.2) * 0.2, top = 4 - cam.under * 3.2;
      camera.position.set(cam.x - Math.sin(yaw) * flat * cam.dist, Math.max(0.16, Math.min(top, lift - Math.sin(tilt) * cam.dist)), cam.z - Math.cos(yaw) * flat * cam.dist);
      camera.lookAt(cam.x, lift, cam.z);
      this.lens(64);
    },

    gusEyes(dt, p, yaw, pitch, stunned, swinging) {
      const down = stunned && !calm ? 1 : 0;
      cam.eye += ((down ? 0.6 : 3.1) - cam.eye) * damp(down ? 9 : 5, dt);
      cam.roll += (down * 0.5 - cam.roll) * damp(7, dt);
      camera.position.set(p.x, cam.eye, p.z);
      camera.rotation.set(pitch, yaw + Math.PI, cam.roll, 'YXZ');
      this.swingT = swinging ? 1 : Math.max(0, (this.swingT ?? 0) - dt * 3.6);
      const s = Math.sin(this.swingT * Math.PI * 0.5);
      hand.rotation.set(-0.35 - s * 1.15, 0.2, 0.22 + s * 0.25);
      const tall = camera.aspect < 1;
      hand.visible = !stunned;
      hand.position.set((tall ? 0.5 : 0.62) - s * 0.45, (tall ? -0.85 : -0.6) - s * 0.02, -1 - s * 0.15);
      this.lens(74);
    },

    /** Slow orbit around the cake behind the menus. */
    tour(dt) {
      clock += dt;
      const a = 0.6 + clock * 0.045, wide = innerWidth > 900 ? 1.25 : 0;
      const { x, z } = map.cake;
      camera.position.set(x + Math.sin(a) * 4.3, 1.15, z + Math.cos(a) * 4.3);
      camera.lookAt(x - Math.cos(a) * wide, 1.4, z + Math.sin(a) * wide);
      hand.visible = false;
      this.lens(60);
    },

    /** The first two seconds of a round: a sweep past the cake, then a cut to your own eyes. */
    open(dt) {
      if (opening >= 1) return;
      opening = Math.min(1, opening + dt / 2);
      const { x, z } = map.cake, a = 0.5 + opening * 0.55;
      camera.position.set(x + Math.sin(a) * 4.6, 2.3 - opening * 1.2, z + Math.cos(a) * 4.6);
      camera.lookAt(x, 1.35, z);
      camera.updateMatrixWorld();
      world.cull(camera.position);
    },
    get opening() { return opening < 1; },

    /** Shakes the camera. strong: 0..1; the farther from (x, z), the weaker. Not for people who asked for less motion. */
    kick(strong, x, z) {
      const d = Math.hypot(x - camera.position.x, z - camera.position.z);
      if (!calm) trauma = Math.max(trauma, strong / (1 + (d / 3.5) ** 2));
    },

    /** Keeps a sensible width of view on tall phone screens. */
    lens(fov) {
      const f = camera.aspect < 1 ? Math.min(88, (Math.atan(Math.tan((fov * Math.PI) / 360) * Math.min(1.7, 0.86 / camera.aspect)) * 360) / Math.PI) : fov;
      if (Math.abs(camera.fov - f) > 0.01) (camera.fov = f), camera.updateProjectionMatrix();
      if (trauma) {
        const s = trauma * trauma, t = performance.now() / 1000;
        camera.rotateX(Math.sin(t * 51) * s * 0.035);
        camera.rotateY(Math.sin(t * 43 + 1) * s * 0.03);
        camera.rotateZ(Math.sin(t * 37 + 2) * s * 0.045);
      }
      camera.updateMatrixWorld();
      world.cull(camera.position);
    },

    /** shown: rats see the beam; Gus, who stands inside it, does not. */
    torch(x, y, z, yaw, pitch, shown) {
      world.torch.userData.power = shown ? 80 : 190; // Gus hunts by this light; in the eyes of a rat it would only be white
      world.torch.position.set(x, y, z);
      world.torch.target.position.set(x + Math.sin(yaw) * 5, y + Math.tan(pitch) * 5, z + Math.cos(yaw) * 5);
      effects.beam(world.torch.position, world.torch.target.position, shown ? (1 - world.lit) * 0.42 : 0);
    },

    render(dt) {
      trauma = Math.max(0, trauma - dt * 1.6);
      stepBits(dt);
      effects.update(dt, camera, world.late, world.lit);
      if (lensPass) lensPass.uniforms.uTime.value += dt;
      if (mirror) reflect();
      composer ? composer.render(dt) : renderer.render(scene, camera);
      adapt(dt);
    },
  };
}
