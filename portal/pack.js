// Game portals get the small models made by tools/pack-portal.mjs: gzipped, with short numbers.
import * as THREE from 'three';
import { gunzipSync } from 'fflate';
import { store } from '../client/assets.js';

const ready = new Map(); // files fetched ahead of time

Object.assign(store, {
  url: (file) => ready.get(file) ?? 'models/' + file.replace('.glb', '.bin'),
  read: async (blob) => gunzipSync(new Uint8Array(await blob.arrayBuffer())).buffer,
  /** Pictures that repeat had their coordinates squeezed into 0..1. Stretch them back. */
  finish(scene) {
    scene.traverse(({ geometry }) => {
      const range = geometry?.userData.uv, a = geometry?.attributes.uv;
      if (!range || !a) return;
      const [u, v, w, h] = range, out = new Float32Array(a.count * 2);
      for (let i = 0; i < a.count; i++) (out[i * 2] = u + a.getX(i) * w), (out[i * 2 + 1] = v + a.getY(i) * h);
      geometry.setAttribute('uv', new THREE.BufferAttribute(out, 2));
      delete geometry.userData.uv;
    });
  },
});

/** Quietly gets the next place while somebody plays, so that going there does not start with a wait. */
export async function fetchAhead(map) {
  for (const file of [`${map}.glb`, map === 'hotel' ? 'light.webp' : `${map}-light.webp`]) {
    if (ready.has(file)) continue;
    try {
      const r = await fetch(store.url(file), { priority: 'low' });
      if (r.ok) ready.set(file, URL.createObjectURL(await r.blob()));
    } catch {} // it is fetched again when needed
  }
}
