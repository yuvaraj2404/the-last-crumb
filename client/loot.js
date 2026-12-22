import * as THREE from 'three';
import { A } from './assets.js';
import { Kit, torus } from './kit.js';

const HALF = Math.PI / 2;
const item = (name) => {
  const o = (A.items.scene.getObjectByName(name) ?? A.props.scene.getObjectByName(name)).clone();
  o.traverse((m) => m.isMesh && ((m.castShadow = true), (m.receiveShadow = false)));
  // Cut stones: hard facets that mirror the room, which is what makes a diamond look like one.
  if (name === 'ring') o.traverse((m) => m.isMesh && m.material.name === 'diamond' && Object.assign(m.material, { metalness: 1, roughness: 0.02, envMapIntensity: 2.6, flatShading: true, vertexColors: false, normalMap: null, needsUpdate: true }));
  return new THREE.Group().add(o);
};

export function buildLoot(kind) {
  if (kind !== 'cake') return item(kind);
  const g = item('cake_cart'), tower = item('cake_tower');
  tower.position.y = 0.292;
  g.add(tower);
  g.userData.tiers = tower;
  return g;
}
export const broom = () => item('broom');

export const buildPower = (kind) => item(kind);

/** A lump of carrot cake: food, so rats want it, and it glows so players can find it. */
export function buildCrumb() {
  const g = item('crumbcake'), k = new Kit();
  g.children[0].traverse((m) => (m.castShadow = false));
  k.put('glow', torus(0.3, 0.008, 40), 0xffb23e, 0, 0.12, 0, { rx: HALF, glow: 1.8 });
  return g.add(k.build({ cast: false }));
}
