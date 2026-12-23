// Downloads the source models and materials into raw/ (not part of the game; tools/pack-assets.mjs shrinks them).
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';

export const MODELS = 'street_rat wooden_broom Chandelier_03 Chandelier_01 round_wooden_table_01 sofa_03 gothic_coffee_table ClassicConsole_01 GothicCabinet_01 potted_plant_04 wine_barrel_01 wooden_bookshelf_worn wine_bottles_01 electric_stove brass_pot_01 food_apple_01 croissant fancy_picture_frame_01 wicker_basket_01 brass_candleholders vintage_grandfather_clock_01 marble_bust_01 mantel_clock_01 brass_goblets antique_ceramic_vase_01 carrot_cake strawberry_chocolate_cake tea_set_01 painted_wooden_bench modern_wooden_cabinet hanging_industrial_lamp wooden_table_02 ornate_mirror_01 wooden_crate_01 Ottoman_01'.split(' ').concat(
  // castle
  'lantern_chandelier_01 wooden_candlestick GothicCommode_01 gothic_statue lion_head kite_shield ornate_war_hammer antique_estoc cannon_01 treasure_chest wooden_crate_02 large_castle_door wooden_bucket_01 jug_01 wooden_bowl_01 horse_statue_01 book_encyclopedia_set_01 wooden_barrels_01'.split(' '),
  // garden
  'fern_02 calathea_orbifolia_01 anthurium_botany_01 potted_plant_01 potted_plant_02 planter_box_01 planter_box_02 planter_pot_clay flower_gazania flower_empodium shrub_03 periwinkle_plant rock_moss_set_01 watering_can_metal_01 garden_gnome gallinera_table gallinera_chair CoffeeCart_01 concrete_cat_statue seeding_tray_01 trowel_01 compost_bags Lantern_01'.split(' '),
  // works
  'steel_frame_shelves_01 hand_truck drill_press_01 portable_generator modular_industrial_pipes_01 caged_hanging_light metal_tool_chest Barrel_01 barrel_03 cardboard_box_01 plastic_crate_01 chemistry_set industrial_microscope metal_office_desk metal_stool_01 propane_tank korean_fire_extinguisher_01 WetFloorSign_01 CheeseBox_01 power_box_01 wall_clock rollershutter_door metal_trash_can'.split(' '),
  // wharf
  'ship_pinnace wooden_lantern_01 lifebuoy life_jacket ocean_buoy wooden_bucket_02 fish_knife seadogs_compass vintage_oil_lamp wooden_stool_01 metal_jug wicker_basket_02 bronze_whale_statue dartboard old_military_crate round_wooden_table_02'.split(' '),
);
export const TEXTURES = 'herringbone_parquet checkered_pavement_tiles long_white_tiles interior_tiles old_wood_floor wooden_panels red_brick_03 velour_velvet rough_linen dirty_carpet quatrefoil_jacquard_fabric painted_plaster_wall marble_01 wood_table_001'.split(' ').concat(
  'castle_brick_07 medieval_blocks_03 slate_floor_02 monastery_stone_floor stone_floor dark_wooden_planks medieval_wood castle_brick_02_white rough_plaster_brick floor_pattern_01 terrazzo_tiles herringbone_brick mossy_brick forest_leaves_02 white_stucco painted_brick factory_brick concrete_floor_worn_001 dirty_tiles metal_plate blue_metal_plate corrugated_iron concrete_wall_006 weathered_brown_planks brown_planks_03 old_planks_02 dark_planks cobblestone_floor_08 raw_plank_wall plaster_stone_wall_01 rusty_metal_02'.split(' '),
);
// Floors, seen from a rat's height: these come in double size for computers.
const FINE = 'herringbone_parquet checkered_pavement_tiles interior_tiles old_wood_floor marble_01 medieval_blocks_03 monastery_stone_floor terrazzo_tiles herringbone_brick concrete_floor_worn_001 metal_plate dark_wooden_planks cobblestone_floor_08'.split(' ');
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
    if (FINE.includes(id)) for (const k of ['Diffuse', 'nor_gl']) jobs.push([`raw/textures/2k/${id}_${k}.jpg`, f[k]['2k'].jpg.url, f[k]['2k'].jpg.md5]);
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
