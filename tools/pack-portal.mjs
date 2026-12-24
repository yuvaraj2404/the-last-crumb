// Makes the small models for game portals out of public/models/phone: node tools/pack-portal.mjs <out folder> [name...]
// Portals want a game that starts within seconds. Detail too fine to notice goes, numbers get shorter, and the result is gzipped.
import fs from 'node:fs';
import zlib from 'node:zlib';
import { NodeIO, Logger } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, weld, meshopt, simplifyPrimitive, listTextureSlots } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
import { MAPS } from '../shared/maps.js';

await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const [out, ...names] = process.argv.slice(2);
// How far a surface may move, in metres. Rats look at furniture from up close.
const ERROR = +(process.env.ERROR ?? 0.006), QUALITY = +(process.env.QUALITY ?? 72);
const extent = (a) => Math.max(...a.getMax([]).map((v, i) => v - a.getMin([])[i]));

for (const f of names.length ? names : ['rat', 'gus', 'items', 'props', ...Object.keys(MAPS)]) {
  const doc = (await io.read(`public/models/phone/${f}.glb`)).setLogger(new Logger(Logger.Verbosity.ERROR)), root = doc.getRoot();
  const prims = () => root.listMeshes().flatMap((m) => m.listPrimitives()), tris = () => Math.round(prims().reduce((s, p) => s + p.getIndices().getCount() / 3, 0));
  const before = tris(), place = f in MAPS;
  await doc.transform(weld());
  for (const node of root.listNodes()) {
    if (!node.getMesh() || node.getSkin()) continue; // characters keep their shape
    for (const p of node.getMesh().listPrimitives()) {
      const size = extent(p.getAttribute('POSITION')) * node.getWorldScale()[0];
      if (size > 0) simplifyPrimitive(p, { simplifier: MeshoptSimplifier, ratio: 0, error: (place ? ERROR : ERROR / 6) / size });
    }
  }
  // Pictures that repeat need numbers beyond 0..1. Those are stored as a share of their range; client/assets.js stretches them back.
  for (const p of prims()) {
    const uv = p.getAttribute('TEXCOORD_0');
    if (!uv) continue;
    const lo = uv.getMin([]), hi = uv.getMax([]);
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
  const glb = Buffer.from(await io.writeBinary(doc)), gz = zlib.gzipSync(glb, { level: 9 });
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(`${out}/${f}.bin`, gz);
  console.log(f.padEnd(7), before, 'to', tris(), 'triangles,', (gz.length / 1e6).toFixed(2), 'MB, pictures', (pictures / 1e6).toFixed(2));
}
