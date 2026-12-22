// Downloads the source models and materials into raw/ (not part of the game; tools/pack-assets.mjs shrinks them).
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';

export const MODELS = 'street_rat wooden_broom Chandelier_03 Chandelier_01 round_wooden_table_01 sofa_03 gothic_coffee_table ClassicConsole_01 GothicCabinet_01 potted_plant_04 wine_barrel_01 wooden_bookshelf_worn wine_bottles_01 electric_stove brass_pot_01 food_apple_01 croissant fancy_picture_frame_01 wicker_basket_01 brass_candleholders vintage_grandfather_clock_01 marble_bust_01 mantel_clock_01 brass_goblets antique_ceramic_vase_01 carrot_cake strawberry_chocolate_cake tea_set_01 painted_wooden_bench modern_wooden_cabinet hanging_industrial_lamp wooden_table_02 ornate_mirror_01 wooden_crate_01 Ottoman_01'.split(' ');
export const TEXTURES = 'herringbone_parquet checkered_pavement_tiles long_white_tiles interior_tiles old_wood_floor wooden_panels red_brick_03 velour_velvet rough_linen dirty_carpet quatrefoil_jacquard_fabric painted_plaster_wall marble_01 wood_table_001'.split(' ');
const GUS = 'https://raw.githubusercontent.com/microsoft/Microsoft-Rocketbox/master/';
const AVATAR = 'Assets/Avatars/Professions/Construction_Male_05/', ANIM = 'Assets/Animations/all_animations_max_motextr_';

const jobs = [];
const api = async (id) => (await fetch('https://api.polyhaven.com/files/' + id, { headers: { 'user-agent': 'asset-browser/1.0' } })).json();
await Promise.all([
  ...MODELS.map(async (id) => {
    const g = (await api(id)).gltf['1k'].gltf;
    jobs.push([`raw/models/${id}/${id}.gltf`, g.url, g.md5], ...Object.entries(g.include).map(([f, i]) => [`raw/models/${id}/${f}`, i.url, i.md5]));
  }),
  ...TEXTURES.map(async (id) => {
    const f = await api(id);
    for (const k of ['Diffuse', 'nor_gl', 'arm']) if (f[k]) jobs.push([`raw/textures/${id}_${k}.jpg`, f[k]['1k'].jpg.url, f[k]['1k'].jpg.md5]);
  }),
  api('ballroom').then((f) => jobs.push(['raw/ballroom.hdr', f.hdri['1k'].hdr.url, f.hdri['1k'].hdr.md5])),
]);
for (const f of ['Export/Construction_Male_05.fbx', ...['body', 'head', 'helmet'].flatMap((p) => ['color', 'normal'].map((m) => `Textures/m104_${p}_${m}.tga`))]) jobs.push([`raw/gus/${path.basename(f)}`, GUS + AVATAR + f]);
for (const f of ['static/m_idle_look_around_01', 'xy/m_walk_neutral_01', 'xy/m_run_neutral_01']) jobs.push([`raw/gus/${path.basename(f)}.fbx`, GUS + ANIM + f + '.max.fbx']);

let bytes = 0;
const work = async () => {
  for (let job; (job = jobs.pop()); ) {
    const [file, url, md5] = job;
    if (fs.existsSync(file)) continue;
    const r = await fetch(url);
    if (!r.ok) throw new Error(`${r.status} ${url}`);
    const data = Buffer.from(await r.arrayBuffer());
    if (md5 && createHash('md5').update(data).digest('hex') !== md5) throw new Error('bad checksum ' + file);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, data);
    bytes += data.length;
  }
};
await Promise.all(Array.from({ length: 8 }, work));
console.log('downloaded', (bytes / 1e6).toFixed(0), 'MB');
