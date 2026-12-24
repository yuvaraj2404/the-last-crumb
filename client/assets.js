import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

export const A = {}; // gus, rat, items, props

/** Where models come from. The one-player version for game portals swaps this for smaller files (portal/pack.js). */
export const store = {
  url: (file, phone) => `models/${phone && file.endsWith('.glb') ? 'phone/' : ''}${file}`,
  read: (blob) => blob.arrayBuffer(),
  finish() {},
};

/** Sends every picture to the graphics card, then drops the copies in normal memory. */
export function freeCopies(renderer, scenes) {
  const all = new Set();
  for (const scene of scenes) scene.traverse((o) => {
    for (const m of [].concat(o.material ?? [])) for (const k in m) if (m[k]?.isTexture) all.add(m[k]);
  });
  for (const t of all) renderer.initTexture(t);
  for (const t of all) t.image?.close?.();
}

/** True see-through glass redraws the whole room behind it, every frame. Tinted, shiny glass looks nearly the same for a fraction of the work. */
function simpleGlass(scene) {
  const made = new Map();
  scene.traverse((o) => {
    const m = o.material;
    if (!m?.isMeshPhysicalMaterial) return;
    if (!made.has(m)) {
      const glass = m.transmission > 0 || m.transparent;
      const plain = new THREE.MeshStandardMaterial({ name: m.name, color: m.color, map: m.map, normalMap: m.normalMap, roughness: glass ? Math.min(m.roughness, 0.08) : m.roughness, roughnessMap: glass ? null : m.roughnessMap, metalness: glass ? 0 : m.metalness, metalnessMap: glass ? null : m.metalnessMap, emissive: m.emissive, emissiveMap: m.emissiveMap, emissiveIntensity: m.emissiveIntensity, vertexColors: m.vertexColors, side: m.side });
      const bottle = /bottle/.test(m.name);
      if (glass) Object.assign(plain, { transparent: true, opacity: m.transmission > 0 ? (bottle ? 0.85 : 0.22) : m.opacity, depthWrite: false });
      if (bottle) plain.color.multiplyScalar(0.16); // bottles are dark because you look through them
      made.set(m, plain);
    }
    o.material = made.get(m);
  });
  scene.traverse((o) => o.material?.transparent && (o.material.forceSinglePass = true));
}

/** Rats, Gus and the things to steal: the same on every map. */
export const loadAssets = async (onProgress, phone) => void Object.assign(A, await fetchAll({ rat: 'rat.glb', items: 'items.glb', props: 'props.glb', gus: 'gus.glb' }, onProgress, phone));

/** One map: { scene, light }. */
export async function loadMap(id, onProgress, phone) {
  const got = await fetchAll({ place: `${id}.glb`, light: id === 'hotel' ? 'light.webp' : `${id}-light.webp` }, onProgress, phone);
  return { scene: got.place.scene, light: got.light };
}

async function fetchAll(files, onProgress, phone) {
  const got = {}, size = {}, out = {};
  const report = () => {
    const sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);
    if (Object.keys(size).length === Object.keys(files).length) onProgress(Math.min(1, sum(got) / sum(size)));
  };
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  await Promise.all(Object.entries(files).map(async ([key, file]) => {
    const url = store.url(file, phone);
    let r;
    for (let tries = 0; !r?.ok; tries++) { // weak signal, or an update still reaching this part of the world
      if (tries) await new Promise((go) => setTimeout(go, tries * 1500));
      r = await fetch(url, { cache: tries ? 'reload' : 'default' }).catch((e) => { if (tries > 2) throw e; });
      if (!r?.ok && tries > 2) throw new Error(`${file}: ${r?.status}`);
    }
    size[key] = +r.headers.get('content-length') || 3e6;
    got[key] = 0;
    const parts = [];
    for (const reader = r.body.getReader(); ; ) {
      const { done, value } = await reader.read();
      if (done) break;
      parts.push(value);
      got[key] += value.length;
      report();
    }
    const blob = new Blob(parts);
    if (key === 'light') {
      const t = new THREE.Texture(await createImageBitmap(blob));
      t.flipY = false;
      t.channel = 1;
      t.needsUpdate = true;
      out.light = t;
    } else store.finish((out[key] = await loader.parseAsync(await store.read(blob), '')).scene);
  }));
  for (const file of Object.values(out)) if (file.scene) simpleGlass(file.scene);
  return out;
}

/** Prepares every material side by side. Gives up waiting after a while: they then finish on first use. */
export const prepare = (renderer, scene, camera) => Promise.race([renderer.compileAsync(scene, camera), new Promise((go) => setTimeout(go, 20000))]);

/** A mesh from a loaded file with its position and size baked in, as plain floats that shaders can work with. */
export function solid(mesh) {
  mesh.updateWorldMatrix(true, false);
  const g = mesh.geometry.clone();
  for (const [name, a] of Object.entries(g.attributes)) {
    const out = new Float32Array(a.count * a.itemSize);
    for (let i = 0; i < a.count; i++) for (let k = 0; k < a.itemSize; k++) out[i * a.itemSize + k] = a.getComponent(i, k);
    g.setAttribute(name, new THREE.BufferAttribute(out, a.itemSize));
  }
  return g.applyMatrix4(mesh.matrixWorld);
}
