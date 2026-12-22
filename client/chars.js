import * as THREE from 'three';
import { Kit, box, cyl, ball, torus, cone, tube } from './kit.js';
import { A, solid } from './assets.js';
import { broom } from './loot.js';
import { F, CAGE, FLING } from '../shared/config.js';

const HALF = Math.PI / 2, GOLD = 0xf2b640;

// ---------- rats ----------

// The scanned rat has one coat; multiplying it gives the others.
const COATS = [[0.85, 0.85, 0.9], [2.1, 1.55, 1.05], [1.9, 2.05, 2.4], [4.4, 3.9, 3.2], [1.5, 0.95, 0.6]];

let coat = null;
function ratAssets() {
  if (coat) return coat;
  const get = (n) => {
    const o = A.rat.scene.getObjectByName(n), mesh = o.isMesh ? o : o.children[0];
    return { geo: solid(mesh), mat: mesh.material };
  };
  const hi = get('rat_hi');
  return (coat = { hi: hi.geo, mid: get('rat_mid').geo, lo: get('rat_lo').geo, mat: hi.mat });
}

const BEND = `
      vec3 transformed = position;
      float front = smoothstep(-0.02, 0.1, position.z), side = sign(position.x);
      float leg = (1.0 - smoothstep(0.015, 0.125, position.y)) * step(0.022, abs(position.x)) * step(-0.3, position.z);
      // Diagonal pairs step together when walking; running gathers front and back legs into a bound.
      float beat = uPhase + mix(front * 3.1416 + (side > 0.0 ? 3.1416 : 0.0), front * 2.4 + side * 0.35, uFast);
      transformed.z += sin(beat) * mix(0.055, 0.1, uFast) * uGait * leg;
      transformed.y += max(0.0, cos(beat)) * mix(0.028, 0.045, uFast) * uGait * leg;
      float torso = 1.0 - leg;
      transformed.y += torso * uGait * (abs(sin(uPhase)) * 0.008 + uFast * sin(uPhase + position.z * 5.0) * 0.032);
      transformed.x += sin(uPhase + position.z * 6.0) * 0.012 * uGait * (1.0 - 0.6 * leg);
      // Breathing, and a nose that never stops
      transformed.xy += normal.xy * sin(uIdle * 5.5) * 0.0022 * torso * smoothstep(-0.3, -0.1, position.z) * (1.0 - smoothstep(0.1, 0.2, position.z));
      float head = smoothstep(0.14, 0.3, position.z);
      transformed.y += head * (sin(uIdle * 1.1) * 0.014 + sin(uIdle * 17.0) * 0.0022) * (1.0 - uGait * 0.6);
      transformed.x += head * sin(uIdle * 0.7) * 0.022 * (1.0 - uGait);
      float tail = max(0.0, -0.27 - position.z) / 0.61;
      transformed.x += sin(uIdle * 1.6 + tail * 3.2 + uPhase * 0.5) * tail * tail * mix(0.1, 0.16, uGait);
      transformed.y += tail * (0.05 + uFast * 0.1) * (1.0 - tail * 0.4) + tail * tail * 0.03 * sin(uIdle * 1.3);
`;

/** The scan is one frozen mesh, so walking, breathing and the tail are bent into it on the graphics card. */
function furMaterial(tint) {
  const m = ratAssets().mat.clone();
  m.color = new THREE.Color(...tint);
  m.roughness = 1;
  m.envMapIntensity = 0.8;
  const u = (m.userData.u = { uPhase: { value: 0 }, uGait: { value: 0 }, uFast: { value: 0 }, uIdle: { value: 0 } });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uPhase, uGait, uFast, uIdle;').replace('#include <begin_vertex>', BEND);
    s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `
      // Fine hair catches light at the edges.
      float rim = pow(1.0 - saturate(dot(normalize(vViewPosition), normal)), 2.6);
      outgoingLight += rim * 0.55 * diffuseColor.rgb * (irradiance * 0.32 + reflectedLight.directDiffuse * 2.0);
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'skin';
  return m;
}

const SHELLS = 14;
export const fur = { amount: 1 }; // turned down on slow machines
/** Fur: copies of the skin, each a little further out, showing only thin hairs. */
function hairMaterial(skin) {
  const m = skin.clone();
  m.normalMap = null;
  m.userData.u = skin.userData.u;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, skin.userData.u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uPhase, uGait, uFast, uIdle;\nvarying float vShell;\nvarying vec3 vRest;')
      .replace('#include <begin_vertex>', BEND + `
        vShell = (float(gl_InstanceID) + 1.0) / ${SHELLS}.0;
        vRest = position;
        float thick = smoothstep(0.02, 0.09, position.y) * smoothstep(-0.3, -0.2, position.z) * (1.0 - 0.75 * smoothstep(0.17, 0.32, position.z));
        thick *= smoothstep(0.018, 0.034, distance(vec3(abs(position.x), position.yz), vec3(0.036, 0.144, 0.238))); // keep the eyes clear
        float reachOut = vShell * 0.019 * thick;
        transformed += normal * reachOut;
        // Combed towards the tail, and pulled down a little
        transformed.z -= vShell * reachOut * 0.95;
        transformed.y -= vShell * reachOut * 0.25;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying float vShell;
      varying vec3 vRest;
      float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        vec3 raw = texture2D(map, vMapUv).rgb;
        float bare = smoothstep(0.24, 0.42, (raw.r - raw.g) / max(raw.r, 0.02)); // pink skin: ears, nose, feet
        vec3 cell = vRest * vec3(400.0, 400.0, 300.0), id = floor(cell), at = fract(cell) - 0.5;
        float strand = hash(id), width = 0.52 * (1.0 - vShell * 0.72);
        if (bare > 0.35 || strand < vShell * 0.92 || dot(at, at) > width * width) discard;
        // Dark at the roots, lighter at the tips, no two hairs alike
        diffuseColor.rgb *= mix(0.42, 1.55, vShell) * (0.7 + 0.6 * hash(id + 7.0));`);
  };
  m.customProgramCacheKey = () => 'hair';
  return m;
}

const HAT = {
  top(k) {
    k.put('gloss', cyl(0.11, 0.1, 0.17), 0x2a2333, 0, 0.1, 0);
    k.put('gloss', cyl(0.17, 0.17, 0.018), 0x2a2333, 0, 0.015, 0);
    k.put('matte', cyl(0.104, 0.103, 0.04), 0xc8324a, 0, 0.045, 0);
  },
  chef(k) {
    k.put('matte', cyl(0.1, 0.09, 0.1), 0xffffff, 0, 0.05, 0);
    for (let i = 0; i < 6; i++) k.put('matte', ball(0.07, 10), 0xffffff, Math.cos(i * 1.047) * 0.06, 0.14, Math.sin(i * 1.047) * 0.06);
  },
  crown(k) {
    k.put('metal', cyl(0.11, 0.1, 0.07, 20, true), GOLD, 0, 0.04, 0);
    for (let i = 0; i < 6; i++) {
      const a = i * 1.047;
      k.put('metal', cone(0.03, 0.09, 6), GOLD, Math.cos(a) * 0.1, 0.11, Math.sin(a) * 0.1);
      k.put('gloss', ball(0.016, 8), i % 2 ? 0xe23b57 : 0x4bb7e8, Math.cos(a) * 0.112, 0.04, Math.sin(a) * 0.112);
    }
  },
  party(k) {
    k.put('matte', cone(0.1, 0.26, 18), 0x3fa9d8, 0, 0.13, 0);
    for (let i = 0; i < 3; i++) k.put('matte', torus(0.08 - i * 0.027, 0.009, 16), 0xffd94a, 0, 0.05 + i * 0.07, 0, { rx: HALF });
    k.put('matte', ball(0.035, 8), 0xff6b8b, 0, 0.27, 0);
  },
  bow(k) {
    for (const x of [-1, 1]) k.put('gloss', ball(0.075, 10), 0xe0304e, x * 0.085, 0.05, 0, { s: [1.1, 0.75, 0.5], rz: x * 0.35 });
    k.put('gloss', ball(0.035, 8), 0xb51f3a, 0, 0.05, 0.01);
  },
  cowboy(k) {
    k.put('matte', cyl(0.21, 0.21, 0.015, 24), 0x8a5a33, 0, 0.02, 0, { s: [1, 1, 0.8] });
    k.put('matte', cyl(0.075, 0.105, 0.13), 0x8a5a33, 0, 0.08, 0);
    k.put('matte', cyl(0.107, 0.108, 0.025), 0x3a2416, 0, 0.035, 0);
  },
  halo(k) {
    k.put('glow', torus(0.11, 0.013, 26), 0xffe28a, 0, 0.17, 0, { rx: HALF - 0.15, glow: 1.5 });
  },
  flower(k) {
    for (let i = 0; i < 8; i++) k.put('matte', ball(0.045, 8), 0xff9d1f, Math.cos(i * 0.785) * 0.075, 0.05, Math.sin(i * 0.785) * 0.075, { s: [1, 0.5, 1] });
    k.put('matte', ball(0.045, 10), 0x7a3d10, 0, 0.065, 0, { s: [1, 0.6, 1] });
  },
  santa(k) {
    k.put('matte', torus(0.1, 0.032, 18), 0xffffff, 0, 0.03, 0, { rx: HALF });
    k.put('matte', tube([[0, 0.03, 0], [0, 0.14, 0], [0.05, 0.21, -0.02], [0.13, 0.19, -0.03]], 0.05, 10, 10), 0xd3263a);
    k.put('matte', cyl(0.05, 0.1, 0.12), 0xd3263a, 0, 0.09, 0);
    k.put('matte', ball(0.04, 10), 0xffffff, 0.16, 0.17, -0.03);
  },
  propeller(k) {
    k.put('matte', ball(0.11, 16), 0xe23b57, 0, 0.0, 0, { s: [1, 0.75, 1] });
    k.put('matte', box(0.05, 0.02, 0.1, 0.01), 0x3fa9d8, 0, 0.01, 0.12);
    k.put('metal', cyl(0.008, 0.008, 0.06, 6), GOLD, 0, 0.1, 0);
    for (const x of [-1, 1]) k.put('matte', box(0.12, 0.008, 0.035, 0.004), 0xffd94a, x * 0.065, 0.13, 0, { rx: x * 0.35 });
  },
};
const hatKits = new Map();
export function buildHat(kind) {
  if (!HAT[kind]) kind = 'top';
  if (!hatKits.has(kind)) {
    const k = new Kit();
    HAT[kind](k);
    hatKits.set(kind, k.build());
  }
  return hatKits.get(kind).clone();
}

export class Rat {
  constructor(eid) {
    this.mat = furMaterial(COATS[eid % COATS.length]);
    const { hi } = ratAssets();
    this.group = new THREE.Group();
    this.tilt = new THREE.Group();
    this.mesh = new THREE.Mesh(hi, this.mat);
    this.mesh.castShadow = true;
    this.head = new THREE.Group();
    this.hairMat = hairMaterial(this.mat);
    this.hair = new THREE.InstancedMesh(hi, this.hairMat, SHELLS);
    const same = new THREE.Matrix4();
    for (let i = 0; i < SHELLS; i++) this.hair.setMatrixAt(i, same);
    this.hair.frustumCulled = false;
    this.tilt.add(this.mesh, this.hair, this.head);
    this.group.add(this.tilt);
    this.phase = eid * 1.7;
    this.idle = eid * 3.1;
    this.gait = this.fast = 0;
    this.hat = null;
  }

  wear(kind) {
    if (this.hat) this.head.remove(this.hat);
    this.hat = kind ? buildHat(kind) : null;
    if (!this.hat) return;
    this.hat.position.set(0, 0.222, 0.165);
    this.hat.rotation.x = 0.22;
    this.hat.scale.setScalar(0.62);
    this.head.add(this.hat);
  }

  /** far = metres from the camera: distant rats use lighter models. */
  update(dt, speed, flags, far, phone, furry) {
    this.group.visible = !(flags & F.HIDDEN);
    const g = ratAssets(), near = phone ? 4 : 7;
    this.mesh.geometry = far < near ? (phone ? g.mid : g.hi) : far < near * 2 ? g.mid : g.lo;
    this.hair.visible = furry && !(flags & F.GHOST);
    this.hair.count = Math.round(SHELLS * fur.amount);
    this.hair.geometry = phone || far > 2.6 ? g.mid : g.hi;
    const ease = Math.min(1, dt * 10), dazed = flags & F.DAZED;
    this.gait += (Math.min(1, speed / 1.1) - this.gait) * ease;
    this.fast += (Math.max(0, Math.min(1, (speed - 2.9) / 2)) - this.fast) * ease;
    this.phase += dt * (speed * (6.4 - this.fast * 2.6));
    this.idle += dt;
    const u = this.mat.userData.u;
    u.uPhase.value = this.phase;
    u.uGait.value = this.gait;
    u.uFast.value = this.fast;
    u.uIdle.value = this.idle;
    this.head.position.y = this.gait * this.fast * Math.sin(this.phase + 0.8) * 0.032 + Math.sin(this.idle * 1.1) * 0.012 * (1 - this.gait * 0.6);
    // Knocked away: a tumbling arc through the air, then flat on its side.
    this.air = flags & F.FLUNG ? (this.air ?? 0) + dt : 0;
    if (this.air) {
      const t = Math.min(1, this.air / FLING.time);
      this.tilt.position.y = Math.sin(t * Math.PI) * 1.15 + 0.1;
      this.tilt.rotation.z = this.air * 15;
      this.tilt.rotation.x = this.air * 6;
    } else {
      this.tilt.rotation.z %= Math.PI * 2;
      this.tilt.rotation.x *= 1 - Math.min(1, dt * 12);
      this.tilt.rotation.z += ((dazed ? 1.6 : 0) - this.tilt.rotation.z) * Math.min(1, dt * 12);
      this.tilt.position.y = Math.sin(Math.min(1.6, Math.max(0, this.tilt.rotation.z))) * 0.1;
    }
    const big = flags & F.MIGHTY ? 1.35 : 1;
    this.group.scale.setScalar(this.group.scale.x + (big - this.group.scale.x) * Math.min(1, dt * 8));
    const ghost = !!(flags & F.GHOST);
    if (ghost !== this.mat.transparent) {
      Object.assign(this.mat, { transparent: ghost, opacity: ghost ? 0.3 : 1, needsUpdate: true });
      this.mesh.castShadow = !ghost;
    }
  }

  dispose() {
    this.mat.dispose();
    this.hairMat.dispose();
    this.hair.dispose();
  }
}

// ---------- Gus ----------

export class Gus {
  constructor() {
    this.group = new THREE.Group();
    this.body = A.gus.scene;
    this.body.scale.setScalar(2);
    this.body.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = true;
      o.frustumCulled = false; // its box does not follow the animation
      o.material.envMapIntensity = 0.7;
    });
    this.group.add(this.body);
    this.mixer = new THREE.AnimationMixer(this.body);
    // The clips carry the actor across the room; the game moves him, so keep only the up and down.
    for (const a of A.gus.animations) for (const t of a.tracks) if (/^Bip01\.position/.test(t.name)) for (let i = 0; i < t.values.length; i += 3) t.values[i] = t.values[i + 2] = 0;
    this.clips = Object.fromEntries(A.gus.animations.map((a) => [a.name, this.mixer.clipAction(a)]));
    for (const c of Object.values(this.clips)) c.play().setEffectiveWeight(0);
    this.bone = (n) => this.body.getObjectByName('Bip01_' + n) ?? this.body.getObjectByName('Bip01 ' + n);
    [this.arm, this.fore, this.hand, this.larm, this.lfore, this.spine] = ['R_UpperArm', 'R_Forearm', 'R_Hand', 'L_UpperArm', 'L_Forearm', 'Spine1'].map(this.bone);
    this.broom = new THREE.Group().add(broom());
    this.broom.children[0].position.y = -1.5;
    this.group.add(this.broom);
    this.weights = { idle: 1, walk: 0, run: 0 };
    this.swing = this.fall = 0;
    this.stride = 0;
  }

  update(dt, speed, stunned, swinging) {
    const run = Math.max(0, Math.min(1, (speed - 3.2) / 1)), walk = Math.min(1, speed / 0.8) * (1 - run);
    for (const [k, w] of Object.entries({ idle: Math.max(0, 1 - run - walk), walk, run })) {
      this.weights[k] += (w - this.weights[k]) * Math.min(1, dt * 8);
      this.clips[k].setEffectiveWeight(this.weights[k]);
    }
    this.clips.walk.timeScale = Math.max(0.5, speed / 2.9);
    this.clips.run.timeScale = Math.max(0.6, speed / 6.2);
    this.mixer.update(dt);

    this.swing = swinging ? Math.min(1, this.swing + dt * 9) : Math.max(0, this.swing - dt * 3.5);
    this.fall += ((stunned ? 1 : 0) - this.fall) * Math.min(1, dt * (stunned ? 8 : 4));
    this.group.rotation.x = -this.fall * 1.5;
    this.group.position.y = this.fall * 0.32;
    this.hold();

    const before = Math.sin(this.stride);
    this.stride += dt * speed * 1.35;
    return speed > 0.8 && Math.sign(before) !== Math.sign(Math.sin(this.stride));
  }

  /** Both hands on the broom: aims the arm bones at two points on the handle after the clip has played. */
  hold() {
    const s = Math.sin(this.swing * HALF), base = new THREE.Vector3(-0.34, 2.05, 0.62), tip = new THREE.Vector3(0.62, 0.75, 1.15);
    base.lerp(new THREE.Vector3(-0.2, 2.2, 0.75), s);
    tip.lerp(new THREE.Vector3(0.1, 0.2, 2.5), s);
    if (this.swing > 0 && this.swing < 0.5) tip.y += Math.sin(this.swing * Math.PI * 2) * 1.6;
    const dir = tip.clone().sub(base).normalize();
    this.broom.position.copy(base).addScaledVector(dir, 0.62);
    this.broom.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir);
    this.group.updateMatrixWorld(true);
    const at = (d) => this.group.localToWorld(base.clone().addScaledVector(dir, d));
    this.reach(this.arm, this.fore, this.hand, at(0.05), -1);
    this.reach(this.larm, this.lfore, this.bone('L_Hand'), at(0.72), 1);
  }

  /** Two-bone reach: shoulder and elbow bend so that the hand lands on the target. */
  reach(upper, fore, hand, target, side) {
    const S = new THREE.Vector3(), E = new THREE.Vector3(), H = new THREE.Vector3();
    const point = (bone, from, to) => {
      const q = new THREE.Quaternion().setFromUnitVectors(from.normalize(), to.normalize()), pq = new THREE.Quaternion();
      const world = bone.getWorldQuaternion(new THREE.Quaternion()).premultiply(q);
      bone.quaternion.copy(bone.parent.getWorldQuaternion(pq).invert().multiply(world));
      bone.updateMatrixWorld(true);
    };
    upper.getWorldPosition(S);
    fore.getWorldPosition(E);
    hand.getWorldPosition(H);
    const a = S.distanceTo(E), b = E.distanceTo(H), d = Math.min(a + b - 0.01, S.distanceTo(target));
    const line = target.clone().sub(S).normalize();
    const out = new THREE.Vector3(side * 0.7, -1, -0.35).transformDirection(this.group.matrixWorld);
    out.addScaledVector(line, -out.dot(line)).normalize();
    const cos = Math.max(-1, Math.min(1, (a * a + d * d - b * b) / (2 * a * d)));
    const elbow = S.clone().addScaledVector(line, a * cos).addScaledVector(out, a * Math.sqrt(1 - cos * cos));
    point(upper, E.clone().sub(S), elbow.clone().sub(S));
    fore.getWorldPosition(E);
    hand.getWorldPosition(H);
    point(fore, H.sub(E), target.clone().sub(E));
  }
}

/** First-person broom for the player who is Gus. */
export function buildHandBroom() {
  const b = new THREE.Group().add(broom());
  b.children[0].position.y = -1.35;
  b.rotation.z = Math.PI; // bristles up, ready to swing
  b.traverse((o) => (o.castShadow = false));
  return new THREE.Group().add(b);
}

export function buildCage() {
  const k = new Kit(), R = CAGE.r, H = 1.25;
  k.put('metal', cyl(R + 0.06, R + 0.1, 0.08, 32), 0xd89a2b, 0, 0.04, 0);
  for (const y of [0.55, H]) k.put('metal', torus(R, 0.03, 36), 0xd89a2b, 0, y, 0, { rx: HALF });
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2, x = Math.cos(a), z = Math.sin(a);
    k.put('metal', cyl(0.018, 0.018, H, 6), GOLD, x * R, H / 2, z * R);
    if (i % 2) k.put('metal', tube([[x * R, H, z * R], [x * R * 0.8, H + 0.42, z * R * 0.8], [x * R * 0.4, H + 0.68, z * R * 0.4], [0, H + 0.76, 0]], 0.018, 8, 5), GOLD);
  }
  k.put('metal', torus(0.13, 0.03, 18), GOLD, 0, H + 0.9, 0);
  k.put('metal', box(0.24, 0.24, 0.1), 0xb0b6c2, 0, 0.5, R + 0.05);
  k.put('metal', torus(0.08, 0.022, 14, Math.PI), 0xb0b6c2, 0, 0.62, R + 0.05);
  k.put('gloss', cyl(0.028, 0.028, 0.03, 10), 0x17131c, 0, 0.5, R + 0.1, { rx: HALF });
  return k.build();
}
