// Prepares hotel materials: tints photo textures and prints the hotel's own wallpaper and rugs onto real plaster and carpet.
import sharp from 'sharp';
import fs from 'node:fs';
const src = (n, k) => { const fine = `raw/textures/2k/${n}_${k}.jpg`; return fs.existsSync(fine) ? fine : `raw/textures/${n}_${k}.jpg`; };
const S = 1024, sizeOf = (n) => (src(n, 'Diffuse').includes('/2k/') ? 2048 : S);
const copy = (name, from) => ['nor_gl', 'arm'].forEach((k) => fs.copyFileSync(src(from, k), `raw/tex/${name}_${k}.jpg`));
const jpg = (img, name) => img.jpeg({ quality: 93 }).toFile(`raw/tex/${name}_Diffuse.jpg`);

// sharp runs its steps in a fixed order, so the contrast change needs a pass of its own.
const relief = async (name, gain, lift) => {
  const flat = await sharp(src(name, 'Diffuse')).resize(S, S).greyscale().normalise().toBuffer();
  return sharp(flat).linear(gain, lift).toBuffer();
};

async function tint(name, from, color, { grey = 1, light = 1, lift = 0 } = {}) {
  copy(name, from);
  const size = sizeOf(from);
  let img = sharp(src(from, 'Diffuse')).resize(size, size);
  if (grey) img = img.modulate({ saturation: 1 - grey });
  img = sharp(await img.linear(light, lift).toBuffer());
  await jpg(img.composite([{ input: { create: { width: size, height: size, channels: 3, background: color } }, blend: 'multiply' }]), name);
}
const plain = async (name, from = name) => (copy(name, from), jpg(sharp(src(from, 'Diffuse')).resize(sizeOf(from), sizeOf(from)), name));

function fans(line, width = 1) {
  const R = S / 8;
  let g = '';
  for (let row = 9; row >= -1; row--) for (let col = -1; col < 5; col++) {
    const x = col * R * 2 + (row % 2 ? R : 0), y = row * R + R;
    g += `<path d="M${x - R} ${y}A${R} ${R} 0 0 1 ${x + R} ${y}Z" fill="GROUND" stroke="none"/>`;
    for (const [k, w] of [[0.97, 3.4], [0.74, 1.6], [0.5, 1.6], [0.22, 2.6]]) g += `<path d="M${x - R * k} ${y}A${R * k} ${R * k} 0 0 1 ${x + R * k} ${y}" stroke-width="${w * width}"/>`;
    for (let i = 1; i < 9; i++) {
      const a = Math.PI + (i / 9) * Math.PI;
      g += `<path d="M${x + Math.cos(a) * R * 0.22} ${y + Math.sin(a) * R * 0.22}L${x + Math.cos(a) * R * 0.97} ${y + Math.sin(a) * R * 0.97}" stroke-width="${1.1 * width}"/>`;
    }
  }
  return (ground) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}"><g fill="none" stroke="${line}">${g.replaceAll('GROUND', ground)}</g></svg>`);
}
async function wallpaper(name, ground, line) {
  const grit = await relief('painted_plaster_wall', 0.16, 214);
  await jpg(sharp(fans(line)(ground)).flatten({ background: ground }).composite([{ input: grit, blend: 'multiply' }]), name);
  fs.copyFileSync(src('painted_plaster_wall', 'nor_gl'), `raw/tex/${name}_nor_gl.jpg`);
  // occlusion, roughness, metalness: the printed lines are metallic ink
  await sharp(fans('#ff5ac8')('#ffb400')).flatten({ background: '#ffb400' }).jpeg({ quality: 93 }).toFile(`raw/tex/${name}_arm.jpg`);
}

const petals = (cx, cy, r, c1, c2) => [[1, 16], [0.72, 12], [0.45, 9]].map(([k, n], j) => Array.from({ length: n }, (_, i) => {
  const a = (i / n) * 360 + k * 57;
  return `<ellipse cx="${cx}" cy="${cy - r * k * 0.62}" rx="${r * k * 0.2}" ry="${r * k * 0.42}" transform="rotate(${a} ${cx} ${cy})" fill="${j % 2 ? c2 : c1}" stroke="${c2}" stroke-width="${r * 0.012}"/>`;
}).join('')).join('') + `<circle cx="${cx}" cy="${cy}" r="${r * 0.15}" fill="${c2}"/>`;

async function rug(name, ground, border, gold, dark) {
  copy(name, 'dirty_carpet');
  let g = `<rect width="1024" height="1024" fill="${dark}"/><rect x="26" y="26" width="972" height="972" fill="${gold}"/><rect x="34" y="34" width="956" height="956" fill="${border}"/>`;
  for (let i = 0; i < 14; i++) for (const [x, y] of [[80 + i * 66.5, 80], [80 + i * 66.5, 944], [80, 80 + i * 66.5], [944, 80 + i * 66.5]]) g += petals(x, y, 27, gold, dark);
  g += `<rect x="124" y="124" width="776" height="776" fill="${gold}"/><rect x="132" y="132" width="760" height="760" fill="${ground}"/><rect x="150" y="150" width="724" height="724" fill="none" stroke="${gold}" stroke-width="3"/>`;
  for (let i = 0; i < 7; i++) for (let j = 0; j < 7; j++) if ((i + j) % 2 === 0 && Math.hypot(i - 3, j - 3) > 1.9) g += petals(212 + i * 100, 212 + j * 100, 40, gold, border);
  g += petals(512, 512, 170, gold, border) + `<circle cx="512" cy="512" r="196" fill="none" stroke="${gold}" stroke-width="5"/>`;
  const pile = await relief('dirty_carpet', 0.5, 128);
  await jpg(sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024">${g}</svg>`)).blur(0.8).composite([{ input: pile, blend: 'multiply' }]), name);
}

async function medallion() {
  copy('medallion', 'marble_01');
  const c = 512, ray = (i, n, r0, r1, w, f) => { const a = (i / n) * 6.2832, p = (r, b) => `${c + Math.cos(b) * r},${c + Math.sin(b) * r}`; return `<polygon points="${p(r1, a)} ${p(r0, a + w)} ${p(r0, a - w)}" fill="${f}"/>`; };
  let g = `<circle cx="512" cy="512" r="511" fill="#3a2a22"/><circle cx="512" cy="512" r="486" fill="#b08d57"/><circle cx="512" cy="512" r="474" fill="#3a2a22"/><circle cx="512" cy="512" r="452" fill="#d9ccb4"/>`;
  for (let i = 0; i < 32; i++) g += ray(i, 32, 290, 446, 0.085, i % 2 ? '#7d4a35' : '#3a2a22');
  g += `<circle cx="512" cy="512" r="296" fill="#b08d57"/><circle cx="512" cy="512" r="288" fill="#e3d8c3"/>` + petals(512, 512, 275, '#b97f3c', '#6a3a22');
  const vein = await relief('marble_01', 0.3, 172);
  await jpg(sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024"><rect width="1024" height="1024" fill="#3a2a22"/>${g}</svg>`)).composite([{ input: vein, blend: 'multiply' }]), 'medallion');
}

/** Same photo, but the shine is changed: gloss < 1 makes a floor look wet or polished. */
async function glossy(name, from, gloss, { light = 1, color = '#ffffff', grey = 0 } = {}) {
  await tint(name, from, color, { grey, light });
  const { data, info } = await sharp(src(from, 'arm')).resize(S, S).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let i = 1; i < data.length; i += 3) data[i] = Math.max(12, data[i] * gloss);
  await sharp(data, { raw: info }).jpeg({ quality: 93 }).toFile(`raw/tex/${name}_arm.jpg`);
}

/** Victorian tiles: eight-pointed stars, crosses and a checked border in fired clay colours. */
async function encaustic() {
  const S = 2048, T = S / 4, c = { cream: '#e2d3b4', red: '#8d3f2c', blue: '#2c4560', black: '#23262b', ochre: '#b98a45' };
  let g = `<rect width="${S}" height="${S}" fill="${c.cream}"/>`;
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    const x = i * T + T / 2, y = j * T + T / 2, odd = (i + j) % 2, sq = (r, a, f) => `<rect x="${x - r}" y="${y - r}" width="${2 * r}" height="${2 * r}" transform="rotate(${a} ${x} ${y})" fill="${f}"/>`;
    g += sq(T * 0.33, 0, odd ? c.blue : c.red) + sq(T * 0.33, 45, odd ? c.blue : c.red) + sq(T * 0.24, 0, c.cream) + sq(T * 0.24, 45, c.cream) + sq(T * 0.15, 0, c.ochre) + sq(T * 0.15, 45, c.ochre) + `<circle cx="${x}" cy="${y}" r="${T * 0.08}" fill="${c.black}"/>`;
    for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g += `<rect x="${x + dx * T / 2 - T * 0.11}" y="${y + dy * T / 2 - T * 0.11}" width="${T * 0.22}" height="${T * 0.22}" transform="rotate(45 ${x + dx * T / 2} ${y + dy * T / 2})" fill="${c.black}"/>`;
  }
  for (let i = 0; i <= 16; i++) g += `<path d="M${(i * S) / 16} 0V${S}M0 ${(i * S) / 16}H${S}" stroke="#6b6256" stroke-width="4"/>`;
  const wear = await sharp(await relief('interior_tiles', 0.3, 178)).resize(S, S).toBuffer();
  await jpg(sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}">${g}</svg>`)).composite([{ input: wear, blend: 'multiply' }]), 'encaustic');
  fs.copyFileSync(src('interior_tiles', 'nor_gl'), 'raw/tex/encaustic_nor_gl.jpg');
  const { data, info } = await sharp(src('interior_tiles', 'arm')).resize(S, S).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let i = 1; i < data.length; i += 3) data[i] = Math.max(30, data[i] * 0.55);
  await sharp(data, { raw: info }).jpeg({ quality: 93 }).toFile('raw/tex/encaustic_arm.jpg');
}

/** A banner with the Crumb family's crest: crown, cheese and crossed keys. */
async function banner(name, ground, side, gold) {
  copy(name, 'rough_linen');
  let g = `<rect width="1024" height="1024" fill="${gold}"/><rect x="40" y="0" width="944" height="1024" fill="${side}"/><rect x="110" y="0" width="804" height="1024" fill="${ground}"/>`;
  for (let i = 0; i < 9; i++) for (const x of [75, 949]) g += `<rect x="${x - 17}" y="${40 + i * 118}" width="34" height="34" transform="rotate(45 ${x} ${57 + i * 118})" fill="${gold}"/>`;
  g += `<path d="M262 250H762V560Q762 770 512 870Q262 770 262 560Z" fill="${side}" stroke="${gold}" stroke-width="22"/>`;
  g += `<path d="M340 680L684 520V680Z" fill="${gold}"/><circle cx="560" cy="640" r="24" fill="${side}"/><circle cx="640" cy="600" r="16" fill="${side}"/><circle cx="470" cy="658" r="14" fill="${side}"/>`;
  g += `<path d="M380 470L360 340L436 402L512 310L588 402L664 340L644 470Z" fill="${gold}"/>` + [360, 512, 664].map((x, i) => `<circle cx="${x}" cy="${i === 1 ? 300 : 330}" r="18" fill="${gold}"/>`).join('');
  const cloth = await relief('rough_linen', 0.5, 128);
  await jpg(sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024">${g}</svg>`)).blur(0.7).composite([{ input: cloth, blend: 'multiply' }]), name);
}

/** Still water with small ripples that repeat without seams. */
async function water() {
  const N = 512, waves = Array.from({ length: 26 }, (_, i) => { const k = 1 + (i % 9), a = i * 2.4; return [Math.round(Math.cos(a) * k * 1.7), Math.round(Math.sin(a) * k * 1.7), i * 1.3, 1 / (1 + k * 0.7)]; });
  const normal = Buffer.alloc(N * N * 3);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let dx = 0, dy = 0;
    for (const [kx, ky, ph, amp] of waves) { const c = Math.cos(((kx * x + ky * y) / N) * 6.28318 + ph) * amp; dx += kx * c; dy += ky * c; }
    const nx = -dx * 0.012, ny = dy * 0.012, l = Math.hypot(nx, ny, 1);
    normal.set([(nx / l) * 127 + 128, (ny / l) * 127 + 128, (1 / l) * 127 + 128], (y * N + x) * 3);
  }
  const flat = (r, g, b) => sharp({ create: { width: 64, height: 64, channels: 3, background: { r, g, b } } }).jpeg();
  await sharp(normal, { raw: { width: N, height: N, channels: 3 } }).jpeg({ quality: 95 }).toFile('raw/tex/water_nor_gl.jpg');
  await flat(10, 26, 28).toFile('raw/tex/water_Diffuse.jpg');
  await flat(255, 14, 0).toFile('raw/tex/water_arm.jpg');
}

await Promise.all([
  plain('parquet', 'herringbone_parquet'), plain('checker', 'checkered_pavement_tiles'), plain('whitetile', 'long_white_tiles'), plain('floortile', 'interior_tiles'),
  plain('planks', 'old_wood_floor'), plain('panels', 'wooden_panels'), plain('brick', 'red_brick_03'), plain('marble', 'marble_01'), plain('wood', 'wood_table_001'), plain('jacquard', 'quatrefoil_jacquard_fabric'),
  tint('velvet', 'velour_velvet', '#7a1626', { light: 1.5 }), tint('linen', 'rough_linen', '#fbf4e6', { light: 1.45 }), tint('plaster', 'painted_plaster_wall', '#efe6d4', { light: 1.25 }),
  tint('paleblue', 'painted_plaster_wall', '#b9cdd2', { light: 1.2 }), tint('whitepanels', 'wooden_panels', '#efe5d2', { light: 1.5, lift: 105 }), tint('greentile', 'long_white_tiles', '#3f6f62', { light: 1.15 }),
  wallpaper('fansivory', '#d9ceb4', '#b08a45'), wallpaper('fansgreen', '#1e3a32', '#b08a45'),
  rug('ruggreen', '#24443a', '#5b1d28', '#b7924f', '#2a1a18'), rug('rugred', '#6d1c2a', '#1f2c4a', '#b7924f', '#2a1a18'), medallion(),
  // castle
  plain('castlewall', 'medieval_blocks_03'), glossy('slab', 'medieval_blocks_03', 0.42, { light: 0.72 }), glossy('flagstone', 'monastery_stone_floor', 0.6), plain('cryptwall', 'rough_plaster_brick'), plain('oldbrick', 'castle_brick_02_white'), plain('beamwood', 'dark_wooden_planks'), plain('studded', 'medieval_wood'),
  rug('rugcastle', '#5a1420', '#1c2440', '#c09a4e', '#1a1210'), banner('bannerred', '#6e1622', '#1d2446', '#c79b45'), banner('bannerblue', '#1d2c56', '#6e1622', '#c79b45'),
  // garden
  encaustic(), water(), glossy('terrazzo', 'terrazzo_tiles', 1.25, { light: 1.15 }), glossy('brickfloor', 'herringbone_brick', 0.7, { light: 1.35 }), tint('mossbrick', 'mossy_brick', '#ffffff', { grey: 0.15, light: 2.2, lift: 6 }), plain('soil', 'forest_leaves_02'), plain('stucco', 'white_stucco'),
  // works
  glossy('epoxy', 'concrete_floor_worn_001', 0.45, { light: 1.25 }), glossy('dairytile', 'interior_tiles', 0.6, { grey: 0.85, light: 1.12, color: '#e8f1ee' }), glossy('steelfloor', 'metal_plate', 0.75, { grey: 0.6, light: 1.2 }), plain('factorybrick', 'factory_brick'), tint('creambrick', 'painted_brick', '#e9dfc2', { light: 1.35 }), tint('mintbrick', 'painted_brick', '#7fae9b', { light: 1.3 }), plain('concretewall', 'concrete_wall_006'), plain('corrugated', 'corrugated_iron'), plain('bluemetal', 'blue_metal_plate'), plain('rust', 'rusty_metal_02'),
  // wharf
  glossy('wetplanks', 'dark_wooden_planks', 0.45), glossy('dockstone', 'cobblestone_floor_08', 0.45, { light: 0.72 }), plain('plankwall', 'brown_planks_03'), plain('oldplanks', 'old_planks_02'), plain('slats', 'dark_planks'), plain('brownplanks', 'weathered_brown_planks'), tint('tavernwall', 'plaster_stone_wall_01', '#f1dfbd', { light: 1.1 }), plain('rawplank', 'raw_plank_wall'),
]);
console.log(fs.readdirSync('raw/tex').length, 'files');
