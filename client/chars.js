import * as THREE from 'three';
import { A, solid } from './assets.js';
import { broom } from './loot.js';
import { buildReceiver } from './telephone.js';
import { F, FLING, HATS } from '../shared/config.js';

const HALF = Math.PI / 2;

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

const prop = (name) => {
  const o = A.props.scene.getObjectByName(name).clone();
  o.traverse((m) => m.isMesh && (m.castShadow = true));
  return new THREE.Group().add(o);
};
export const buildHat = (kind) => prop(HATS.includes(kind) ? 'hat_' + kind : 'hat_top');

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
    this.hair.layers.set(1); // the floor mirror shows rats without single hairs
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
    this.hat.position.set(0, 0.226, 0.163);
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
    this.phase += dt * (speed * (6.4 - this.fast * 2.6)) * (this.back ? -1 : 1); // back = walking backwards, pulling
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
    this.receiver = buildReceiver(); // the telephone at his ear, for rooms where somebody may ring
    this.receiver.scale.setScalar(1.25);
    this.receiver.visible = false;
    this.group.add(this.receiver);
    this.call = 0;
    this.weights = { idle: 1, walk: 0, run: 0 };
    this.swing = this.fall = 0;
    this.stride = 0;
  }

  update(dt, speed, stunned, swinging, phone = false) {
    this.call = Math.max(0, Math.min(1, this.call + (phone ? dt : -dt) * 4));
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
    // On the telephone the broom stands beside him in one hand.
    const c = this.call * (1 - s);
    base.lerp(new THREE.Vector3(-0.72, 2.0, 0.5), c);
    tip.lerp(new THREE.Vector3(-0.8, 0.3, 0.62), c);
    if (this.swing > 0 && this.swing < 0.5) tip.y += Math.sin(this.swing * Math.PI * 2) * 1.6;
    const dir = tip.clone().sub(base).normalize();
    this.broom.position.copy(base).addScaledVector(dir, 0.62);
    this.broom.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir);
    this.group.updateMatrixWorld(true);
    const at = (d) => this.group.localToWorld(base.clone().addScaledVector(dir, d));
    this.reach(this.arm, this.fore, this.hand, at(0.05), -1);
    this.receiver.visible = this.call > 0.5;
    if (!this.call) return this.reach(this.larm, this.lfore, this.bone('L_Hand'), at(0.72), 1);
    const head = this.group.worldToLocal(this.bone('Head').getWorldPosition(new THREE.Vector3())), ear = head.clone().add(new THREE.Vector3(0.23, 0.06, 0.08)), grip = ear.clone().add(new THREE.Vector3(0.2, -0.3, -0.02)); // the wrist stays below, so that the fingers end at the receiver
    this.reach(this.larm, this.lfore, this.bone('L_Hand'), at(0.72).lerp(this.group.localToWorld(grip), this.call), 1);
    this.receiver.position.copy(ear);
    this.receiver.rotation.set(-0.35, Math.PI / 2 + Math.PI, 0, 'YXZ');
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

export const buildCage = () => prop('cage');
