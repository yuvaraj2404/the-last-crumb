// Builds the one-player edition for game sites into dist/portal and dist/last-crumb.zip.
//   node tools/portal.mjs             everything
//   node tools/portal.mjs --keep      leaves the packed models as they are
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import esbuild from 'esbuild';
import sharp from 'sharp';
import { MAPS } from '../shared/maps.js';

const OUT = 'dist/portal', keep = process.argv.includes('--keep');
if (!keep) fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT + '/models', { recursive: true });

await esbuild.build({ entryPoints: ['portal/main.js'], bundle: true, minify: true, format: 'esm', target: 'es2022', legalComments: 'none', outfile: OUT + '/game.js' });

// The page shares its in-game display with the website, so both always match.
const site = fs.readFileSync('public/index.html', 'utf8');
const part = (from, to) => site.slice(site.indexOf(from), site.indexOf(to, site.indexOf(from)) + to.length);
const hud = part('<div id="hud"', '\n</div>').replace('  <ul id="loot"', '  <div id="lives" role="img"></div>\n  <ul id="loot"').replace('  <div id="cross">', '  <div id="coach" role="status" hidden></div>\n  <div id="cross">');
const page = fs.readFileSync('portal/index.html', 'utf8')
  .replace('<!-- bridge -->', '<script src="playgama-bridge.js"></script>')
  .replace('<!-- hud -->', hud).replace('<!-- mute -->', part('<button id="mute"', '</button>'));
if (!/id="lives"/.test(page) || !/id="coach"/.test(page) || !/id="mute"/.test(page) || !/id="stamina"/.test(page)) throw new Error('public/index.html changed: the display could not be copied');
fs.writeFileSync(OUT + '/index.html', page);
fs.copyFileSync('node_modules/@playgama/bridge/dist/playgama-bridge.js', OUT + '/playgama-bridge.js');
fs.copyFileSync('portal/playgama-bridge-config.json', OUT + '/playgama-bridge-config.json');
fs.copyFileSync('portal/CREDITS.txt', OUT + '/CREDITS.txt');
fs.copyFileSync('public/style.css', OUT + '/style.css');
fs.copyFileSync('portal/portal.css', OUT + '/portal.css');
fs.cpSync('public/fonts', OUT + '/fonts', { recursive: true });
fs.mkdirSync(OUT + '/icons', { recursive: true });
for (const f of ['favicon-64.png', ...Object.keys(MAPS).map((m) => `map-${m}.jpg`)]) fs.copyFileSync('public/icons/' + f, `${OUT}/icons/${f}`);
fs.mkdirSync(OUT + '/sound', { recursive: true });
for (const f of fs.readdirSync('portal/sound').filter((f) => f.endsWith('.mp3'))) fs.copyFileSync('portal/sound/' + f, `${OUT}/sound/${f}`);
if (!keep) {
  execFileSync('node', ['tools/pack-portal.mjs', OUT + '/models'], { stdio: 'inherit' });
  for (const m of Object.keys(MAPS)) {
    const light = m === 'hotel' ? 'light.webp' : `${m}-light.webp`;
    await sharp('public/models/' + light).webp({ quality: 78, effort: 6 }).toFile(`${OUT}/models/${light}`);
  }
}

const size = (dir) => fs.readdirSync(dir, { withFileTypes: true }).reduce((s, f) => s + (f.isDirectory() ? size(`${dir}/${f.name}`) : fs.statSync(`${dir}/${f.name}`).size), 0);
fs.rmSync('dist/last-crumb.zip', { force: true });
execFileSync('zip', ['-qr', '-9', '../last-crumb.zip', '.'], { cwd: OUT });
const mb = (f) => (fs.statSync(f).size / 1e6).toFixed(2);
const first = ['game.js', 'playgama-bridge.js', 'style.css', 'portal.css', 'sound/effects.mp3', 'models/hotel.bin', 'models/light.webp', 'models/items.bin', 'models/props.bin', 'models/rat.bin', 'models/gus.bin'].reduce((s, f) => s + fs.statSync(`${OUT}/${f}`).size, 0);
console.log(`folder ${(size(OUT) / 1e6).toFixed(1)} MB, zip ${mb('dist/last-crumb.zip')} MB, game.js ${mb(OUT + '/game.js')} MB, first download ${(first / 1e6).toFixed(2)} MB`);
