// Prepares hotel materials: tints photo textures and prints the hotel's own wallpaper and rugs onto real plaster and carpet.
import sharp from 'sharp';
import fs from 'node:fs';
const S = 1024, src = (n, k) => `raw/textures/${n}_${k}.jpg`;
const copy = (name, from) => ['nor_gl', 'arm'].forEach((k) => fs.copyFileSync(src(from, k), `raw/tex/${name}_${k}.jpg`));
const jpg = (img, name) => img.jpeg({ quality: 93 }).toFile(`raw/tex/${name}_Diffuse.jpg`);

// sharp runs its steps in a fixed order, so the contrast change needs a pass of its own.
const relief = async (name, gain, lift) => {
  const flat = await sharp(src(name, 'Diffuse')).resize(S, S).greyscale().normalise().toBuffer();
  return sharp(flat).linear(gain, lift).toBuffer();
};

async function tint(name, from, color, { grey = 1, light = 1, lift = 0 } = {}) {
  copy(name, from);
  let img = sharp(src(from, 'Diffuse')).resize(S, S);
  if (grey) img = img.modulate({ saturation: 1 - grey });
  img = sharp(await img.linear(light, lift).toBuffer());
  await jpg(img.composite([{ input: { create: { width: S, height: S, channels: 3, background: color } }, blend: 'multiply' }]), name);
}
const plain = async (name, from = name) => (copy(name, from), jpg(sharp(src(from, 'Diffuse')).resize(S, S), name));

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

await Promise.all([
  plain('parquet', 'herringbone_parquet'), plain('checker', 'checkered_pavement_tiles'), plain('whitetile', 'long_white_tiles'), plain('floortile', 'interior_tiles'),
  plain('planks', 'old_wood_floor'), plain('panels', 'wooden_panels'), plain('brick', 'red_brick_03'), plain('marble', 'marble_01'), plain('wood', 'wood_table_001'), plain('jacquard', 'quatrefoil_jacquard_fabric'),
  tint('velvet', 'velour_velvet', '#7a1626', { light: 1.5 }), tint('linen', 'rough_linen', '#fbf4e6', { light: 1.45 }), tint('plaster', 'painted_plaster_wall', '#efe6d4', { light: 1.25 }),
  tint('paleblue', 'painted_plaster_wall', '#b9cdd2', { light: 1.2 }), tint('whitepanels', 'wooden_panels', '#efe5d2', { light: 1.5, lift: 105 }), tint('greentile', 'long_white_tiles', '#3f6f62', { light: 1.15 }),
  wallpaper('fansivory', '#d9ceb4', '#b08a45'), wallpaper('fansgreen', '#1e3a32', '#b08a45'),
  rug('ruggreen', '#24443a', '#5b1d28', '#b7924f', '#2a1a18'), rug('rugred', '#6d1c2a', '#1f2c4a', '#b7924f', '#2a1a18'), medallion(),
]);
console.log(fs.readdirSync('raw/tex').length, 'files');
