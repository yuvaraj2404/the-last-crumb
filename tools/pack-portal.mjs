// Makes the small models for game portals out of public/models/phone: node tools/pack-portal.mjs <out folder> [name...]
// Portals want a game that starts within seconds. Detail too fine to notice goes, numbers get shorter, and the result is gzipped.
import fs from 'node:fs';
import zlib from 'node:zlib';
import { NodeIO, Logger } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, weld, meshopt, compactPrimitive, listTextureSlots } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
import { MAPS } from '../shared/maps.js';

await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const [out, ...names] = process.argv.slice(2);
// How far a surface may move, in metres. Rats look at furniture from up close.
const ERROR = +(process.env.ERROR ?? 0.008), QUALITY = +(process.env.QUALITY ?? 72);
const extent = (a) => Math.max(...a.getMaxNormalized([]).map((v, i) => v - a.getMinNormalized([])[i]));

// What counts as a visible change, next to moving a surface by ERROR: baked light, the direction it faces, the picture on it.
const VISIBLE = { COLOR_0: 0.06, NORMAL: 0.45, TEXCOORD_0: 0.03 }, EDGE = 0.2, DRIFT = 0.06;
/** Drops triangles while the shape, its baked light and its pictures stay the same to the eye. */
function simplify(doc, p, scale, error) {
  const position = p.getAttribute('POSITION'), count = position.getCount(), size = extent(position) * scale;
  if (!size) return;
  const kinds = Object.keys(VISIBLE).filter((k) => p.getAttribute(k)), width = kinds.reduce((s, k) => s + (k === 'TEXCOORD_0' ? 2 : 3), 0);
  const at = new Float32Array(count * 3), looks = new Float32Array(count * width), wide = [];
  for (let i = 0, e = []; i < count; i++) at.set(position.getElement(i, e).slice(0, 3), i * 3);
  let offset = 0;
  for (const k of kinds) {
    const a = p.getAttribute(k), n = k === 'TEXCOORD_0' ? 2 : 3;
    for (let i = 0, e = []; i < count; i++) looks.set(a.getElement(i, e).slice(0, n), i * width + offset);
    wide.push(...Array(n).fill(1 / VISIBLE[k]));
    offset += n;
  }
  const old = new Uint32Array(p.getIndices().getArray()), lit = p.getAttribute('COLOR_0'), lock = new Uint8Array(count);
  // Where light turns to shadow, every point stays: a skirting board is bright up to the wall that hides its end.
  if (lit) for (let i = 0; i < old.length; i++) {
    const a = old[i] * width, b = old[i % 3 === 2 ? i - 2 : i + 1] * width;
    if (Math.max(Math.abs(looks[a] - looks[b]), Math.abs(looks[a + 1] - looks[b + 1]), Math.abs(looks[a + 2] - looks[b + 2])) > EDGE) lock[old[i]] = lock[old[i % 3 === 2 ? i - 2 : i + 1]] = 1;
  }
  const brightness = (index) => {
    let area = 0, light = 0;
    for (let i = 0; i < index.length; i += 3) {
      const [a, b, c] = [index[i], index[i + 1], index[i + 2]], d = (i, j, k) => at[i * 3 + k] - at[j * 3 + k];
      const [ux, uy, uz, vx, vy, vz] = [d(b, a, 0), d(b, a, 1), d(b, a, 2), d(c, a, 0), d(c, a, 1), d(c, a, 2)], size = Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx);
      area += size;
      for (const v of [a, b, c]) light += size * (looks[v * width] + looks[v * width + 1] + looks[v * width + 2]);
    }
    return area ? light / area / 9 : 0;
  };
  const before = lit ? brightness(old) : 0;
  for (let e = error; e > error / 20; e /= 2) {
    const share = e / size, [index] = MeshoptSimplifier.simplifyWithAttributes(old, at, 3, looks, width, wide.map((w) => w * share), lock, 0, share);
    if (!index.length || (lit && Math.abs(brightness(index) - before) > Math.max(0.004, before * DRIFT))) continue;
    p.setIndices(doc.createAccessor().setType('SCALAR').setArray(count > 65534 ? index : new Uint16Array(index)).setBuffer(doc.getRoot().listBuffers()[0]));
    return compactPrimitive(p);
  }
}

for (const f of names.length ? names : ['rat', 'gus', 'items', 'props', ...Object.keys(MAPS)]) {
  const doc = (await io.read(`public/models/phone/${f}.glb`)).setLogger(new Logger(Logger.Verbosity.ERROR)), root = doc.getRoot();
  const prims = () => root.listMeshes().flatMap((m) => m.listPrimitives()), tris = () => Math.round(prims().reduce((s, p) => s + p.getIndices().getCount() / 3, 0));
  const before = tris(), place = f in MAPS;
  await doc.transform(weld());
  for (const node of root.listNodes()) {
    if (!node.getMesh() || node.getSkin()) continue; // characters keep their shape
    for (const p of node.getMesh().listPrimitives()) simplify(doc, p, node.getWorldScale()[0], place ? ERROR : ERROR / 3);
  }
  // Pictures that repeat need numbers beyond 0..1. Those are stored as a share of their range; client/assets.js stretches them back.
  for (const p of prims()) {
    const uv = p.getAttribute('TEXCOORD_0');
    if (!uv) continue;
    const lo = uv.getMinNormalized([]), hi = uv.getMaxNormalized([]);
    if (lo.every((v) => v >= 0) && hi.every((v) => v <= 1)) continue;
    const span = hi.map((v, i) => v - lo[i] || 1), to = new Uint16Array(uv.getCount() * 2);
    for (let i = 0, e = []; i < uv.getCount(); i++) uv.getElement(i, e).forEach((v, k) => (to[i * 2 + k] = Math.round(((v - lo[k]) / span[k]) * 65535)));
    p.setAttribute('TEXCOORD_0', doc.createAccessor().setType('VEC2').setArray(to).setNormalized(true).setBuffer(root.listBuffers()[0]));
    p.setExtras({ ...p.getExtras(), uv: [...lo, ...span].map((v) => +v.toFixed(5)) });
  }
  await doc.transform(dedup(), prune({ keepAttributes: true }), meshopt({ encoder: MeshoptEncoder, level: 'high', quantizePosition: 14, quantizeNormal: 8, quantizeTexcoord: 12, quantizeColor: 8 }));
  let pictures = 0;
  await Promise.all(root.listTextures().map(async (t) => {
    const data = listTextureSlots(t).some((s) => /normal|metallic|occlusion/i.test(s));
    const small = await sharp(t.getImage()).webp(data ? { quality: QUALITY - 6, smartSubsample: true, effort: 6 } : { quality: QUALITY, effort: 6 }).toBuffer();
    if (small.length < t.getImage().length) t.setImage(small).setMimeType('image/webp');
    pictures += t.getImage().length;
  }));
  for (const p of prims()) if (p.getExtras().uv && p.getExtras().uv.some((v) => Math.abs(v) > 1000)) throw new Error(`${f}: strange picture coordinates`);
  const glb = Buffer.from(await io.writeBinary(doc)), gz = zlib.gzipSync(glb, { level: 9 });
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(`${out}/${f}.bin`, gz);
  console.log(f.padEnd(7), before, 'to', tris(), 'triangles,', (gz.length / 1e6).toFixed(2), 'MB, pictures', (pictures / 1e6).toFixed(2));
}
