import * as THREE from 'three';
import { A } from './assets.js';
import { Kit, box, cyl, ball, torus, MATS } from './kit.js';

const GOLD = 0xf2b640, HALF = Math.PI / 2;
const item = (name) => {
  const o = A.items.scene.getObjectByName(name).clone();
  o.traverse((m) => m.isMesh && ((m.castShadow = true), (m.receiveShadow = false)));
  return new THREE.Group().add(o);
};

function ring() {
  const k = new Kit();
  k.put('metal', torus(0.27, 0.036, 48), GOLD, 0, 0.306, 0);
  k.put('metal', cyl(0.085, 0.03, 0.09, 24), GOLD, 0, 0.6, 0);
  for (let i = 0; i < 6; i++) k.put('metal', cyl(0.011, 0.011, 0.12, 6), GOLD, Math.cos(i * 1.047) * 0.088, 0.65, Math.sin(i * 1.047) * 0.088);
  const g = k.build(), cut = new THREE.CylinderGeometry(0.075, 0.125, 0.05, 8), tip = new THREE.ConeGeometry(0.125, 0.12, 8);
  const gem = new THREE.MeshPhysicalMaterial({ color: 0xf4fbff, roughness: 0, metalness: 0, transmission: 0, reflectivity: 1, ior: 2.33, envMapIntensity: 3, flatShading: true });
  const top = new THREE.Mesh(cut, gem), low = new THREE.Mesh(tip, gem);
  top.position.y = 0.735;
  low.position.y = 0.65;
  low.rotation.x = Math.PI;
  return g.add(top, low);
}

export function buildLoot(kind) {
  if (kind === 'ring') return ring();
  if (kind !== 'cake') return item(kind);
  const g = item('cake_cart'), tower = item('cake_tower');
  tower.position.y = 0.292;
  g.add(tower);
  g.userData.tiers = tower;
  return g;
}
export const broom = () => item('broom');

// ---------- power-ups ----------

const POWER = {
  zoom(k) {
    const bolt = new THREE.Shape([[0.02, 0.3], [-0.16, -0.02], [-0.03, -0.02], [-0.08, -0.3], [0.16, 0.06], [0.02, 0.06], [0.1, 0.3]].map(([x, y]) => new THREE.Vector2(x, y)));
    k.put('metal', new THREE.ExtrudeGeometry(bolt, { depth: 0.07, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012 }), GOLD, 0, 0.32, -0.04);
  },
  decoy(k) {
    k.put('metal', ball(0.2, 28), 0xc9804a, 0, 0.24, 0, { s: [0.85, 0.85, 1.25] });
    for (const x of [-1, 1]) k.put('metal', cyl(0.08, 0.08, 0.02, 24), GOLD, x * 0.12, 0.42, 0.1, { rx: HALF });
    k.put('gloss', ball(0.035, 12), 0x8c1a1a, 0, 0.24, 0.26);
    k.put('metal', cyl(0.02, 0.02, 0.16, 12), GOLD, 0, 0.48, -0.08);
    for (const x of [-1, 1]) k.put('metal', torus(0.07, 0.025, 24), GOLD, x * 0.07, 0.58, -0.08);
  },
  butter(k) {
    k.put('gloss', box(0.5, 0.05, 0.36), 0xf0ede4, 0, 0.1, 0);
    k.put('gloss', box(0.36, 0.2, 0.22, 0.02), 0xf0d078, 0, 0.23, 0);
    k.put('gloss', box(0.07, 0.2, 0.22, 0.015), 0xf5dc94, 0.26, 0.2, 0, { rz: -0.6 });
  },
  ghost(k) {
    for (const [x, y, z, r] of [[0, 0.3, 0, 0.2], [-0.18, 0.24, 0, 0.14], [0.18, 0.24, 0.02, 0.15], [0.06, 0.45, 0, 0.13], [-0.08, 0.42, 0.04, 0.1], [0.24, 0.38, 0, 0.08]]) k.put('matte', ball(r, 22), 0xf6f1e6, x, y, z);
  },
  mighty(k) {
    const tri = new THREE.Shape([[-0.28, 0], [0.28, 0], [0.28, 0.32]].map(([x, y]) => new THREE.Vector2(x, y)));
    k.put('matte', new THREE.ExtrudeGeometry(tri, { depth: 0.24, bevelEnabled: false }), 0xe9b849, 0, 0.12, -0.12);
    for (const [x, y] of [[0.12, 0.2], [0.2, 0.32], [-0.02, 0.17]]) k.put('matte', ball(0.045, 12), 0xb98526, x, y, 0.12, { s: [1, 1, 0.3] });
  },
};

export function buildPower(kind) {
  const k = new Kit();
  POWER[kind](k);
  return k.build();
}

/** A lump of carrot cake: food, so rats want it, and it glows so players can find it. */
export function buildCrumb() {
  const g = item('crumbcake'), k = new Kit();
  g.children[0].traverse((m) => (m.castShadow = false));
  k.put('glow', torus(0.3, 0.008, 40), 0xffb23e, 0, 0.12, 0, { rx: HALF, glow: 1.8 });
  return g.add(k.build({ cast: false }));
}
export { MATS };
