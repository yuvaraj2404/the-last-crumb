// Shrinks raw/out/*.glb into public/models: small WebP textures and compressed geometry.
import fs from 'node:fs';
import { NodeIO, Logger } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTTextureWebP } from '@gltf-transform/extensions';
import { dedup, prune, resample, listTextureSlots, meshopt, weld } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
import sharp from 'sharp';

await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
fs.mkdirSync('public/models/phone', { recursive: true });
// Floors and big wall patterns: rats see these from a few centimetres away.
const SHARP = /^(parquet|medallion|marble|checker|floortile|planks|ruggreen|rugred|panels|slab|flagstone|rugcastle|banner\w+|encaustic|terrazzo|brickfloor|epoxy|dairytile|steelfloor|wetplanks|dockstone|wetcobble|litter|castlewall)_(Diffuse|nor_gl)/;
const FINE = /^(parquet|checker|floortile|marble|planks|slab|flagstone|encaustic|terrazzo|brickfloor|epoxy|dairytile|steelfloor|wetplanks|dockstone|wetcobble)_(Diffuse|nor_gl)/; // floors, on computers
const MAPS = Object.keys((await import('../shared/maps.js')).MAPS);
const SIZE = { rat: 1024, gus: 1024, items: 512, props: 256 }; // maps: 512
for (const f of process.argv.length > 2 ? process.argv.slice(2) : fs.readdirSync('raw/out').filter((f) => f.endsWith('.glb')).map((f) => f.slice(0, -4))) {
  const doc = await io.read(`raw/out/${f}.glb`);
  doc.setLogger(new Logger(Logger.Verbosity.ERROR));
  const size = SIZE[f] ?? 512;
  await doc.transform(
    dedup(), prune({ keepAttributes: true }), weld(), resample(),
    meshopt({ encoder: MeshoptEncoder, level: 'medium' }),
  );
  // Normal and roughness maps carry data in their colours, which plain WebP smears into blocks.
  const originals = doc.getRoot().listTextures().map((t) => [t, t.getImage(), listTextureSlots(t).some((s) => /normal|metallic|occlusion/i.test(s))]);
  doc.createExtension(EXTTextureWebP).setRequired(true);
  // Phones get smaller pictures, and much smaller bump and shine maps: less to download and to hold in memory.
  for (const [folder, limit, dataLimit] of [['', size, size], ['phone/', Math.min(512, size), Math.min(256, size)]]) {
    await Promise.all(originals.map(async ([t, image, data]) => {
      const to = !folder && FINE.test(t.getName()) ? 2048 : !folder && SHARP.test(t.getName()) ? 1024 : data ? dataLimit : limit;
      t.setImage(await sharp(image).resize(to, to, { withoutEnlargement: true }).webp(data ? { quality: to > 1024 ? 80 : 88, smartSubsample: true, effort: 6 } : { quality: 82, effort: 6 }).toBuffer()).setMimeType('image/webp');
    }));
    await io.write(`public/models/${folder}${f}.glb`, doc);
  }
  const tris = doc.getRoot().listMeshes().flatMap((m) => m.listPrimitives()).reduce((s, p) => s + (p.getIndices()?.getCount() ?? 0) / 3, 0);
  const light = f === 'hotel' ? 'light' : `${f}-light`;
  if (MAPS.includes(f)) await sharp(`raw/out/${light}.png`).resize(2048, 2048).webp({ quality: 90 }).toFile(`public/models/${light}.webp`);
  console.log(f, (fs.statSync(`public/models/${f}.glb`).size / 1e6).toFixed(2), 'MB', Math.round(tris), 'tris', doc.getRoot().listAnimations().map((a) => a.getName()).join(','));
}
