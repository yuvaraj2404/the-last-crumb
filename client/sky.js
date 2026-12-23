// The world outside the windows: a painted dome that stays put when you walk past the glass, by night and at sunrise.
import * as THREE from 'three';

const W = 2048, H = 1024;
/** sky = colours from straight up to the horizon. hills = [colour, height in degrees, roughness, kind]. lights = [colours, how many, lowest and highest degree]. */
const PLACES = {
  castle: {
    night: { sky: ['#03050c', '#0a1430', '#24375c', '#43557a'], hills: [['#1b2944', 17, 0.9, 'hill'], ['#0d1526', 11, 1.2, 'hill'], ['#050810', 8, 1, 'pine']], lights: [['#ffb35a', '#ff9a4a'], 9, 2, 7] },
    day: { sky: ['#3f5f96', '#8b8fae', '#e0a07a', '#ffd9a0'], hills: [['#8a7f98', 17, 0.9, 'hill'], ['#5c5570', 11, 1.2, 'hill'], ['#2c2a38', 8, 1, 'pine']], lights: null },
    stars: 1500, moon: [0.62, 34], clouds: 26,
  },
  garden: {
    night: { sky: ['#040814', '#0c1a38', '#1f3a5c', '#35566e'], hills: [['#12233a', 14, 0.7, 'hill'], ['#0a1722', 26, 1, 'leafy'], ['#050c10', 17, 1, 'leafy']], lights: [['#ffd9a0'], 4, 1, 4] },
    day: { sky: ['#4a78b4', '#a3adc4', '#f0b88c', '#ffe2b0'], hills: [['#93a0ac', 14, 0.7, 'hill'], ['#4d6458', 26, 1, 'leafy'], ['#26382e', 17, 1, 'leafy']], lights: null },
    stars: 1700, moon: [0.2, 48], clouds: 16,
  },
  works: {
    night: { sky: ['#05070a', '#12151c', '#3a2c26', '#6b4a32'], hills: [['#2a211e', 13, 1, 'town'], ['#14100f', 19, 1, 'town'], ['#070606', 9, 1, 'town']], lights: [['#ffcf7a', '#ff9a3a', '#ff5a3a', '#fff0d0'], 90, 1, 15] },
    day: { sky: ['#5a6e8c', '#a49a9c', '#e8a878', '#ffd2a0'], hills: [['#a08a80', 13, 1, 'town'], ['#6c5a56', 19, 1, 'town'], ['#3a302f', 9, 1, 'town']], lights: null },
    stars: 120, moon: null, clouds: 46,
  },
  wharf: {
    night: { sky: ['#02060c', '#07182a', '#123c4e', '#2c6470'], hills: [['#0c2c3a', 7, 0.6, 'hill'], ['#041018', 25, 1, 'masts']], lights: [['#ffb35a', '#ffd9a0', '#7fe0d0'], 34, 0.5, 6] },
    day: { sky: ['#3c6c90', '#8fa4b0', '#ecb088', '#ffdca8'], hills: [['#7c8c98', 7, 0.6, 'hill'], ['#2c3a44', 25, 1, 'masts']], lights: null },
    stars: 1300, moon: [0.42, 26], clouds: 30,
  },
  market: { // the moon stands where tools/blender/market.py lets it shine from
    night: { sky: ['#040816', '#0b1938', '#243a66', '#54527a'], hills: [['#1a2444', 13, 0.8, 'hill'], ['#0b1020', 10, 1, 'leafy']], lights: [['#ffb35a', '#ffd9a0'], 26, 1, 8] },
    day: { sky: ['#4f7cb8', '#a9a7c0', '#f0a878', '#ffd79c'], hills: [['#94889e', 13, 0.8, 'hill'], ['#5a4038', 10, 1, 'leafy']], lights: null },
    stars: 2600, moon: [0.419, 36.8, 2.1, '#ffe2b0'], clouds: 24,
  },
};

function paint(place, part, night, fine) {
  const c = document.createElement('canvas'), g = c.getContext('2d'), half = H / 2, up = (deg) => half - (deg / 90) * half;
  [c.width, c.height] = [W * fine, H * fine];
  g.scale(fine, fine);
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const sky = g.createLinearGradient(0, 0, 0, half);
  [0, 0.45, 0.82, 1].forEach((at, i) => sky.addColorStop(at, part.sky[i]));
  g.fillStyle = sky;
  g.fillRect(0, 0, W, half + 2);
  g.fillStyle = part.hills.at(-1)[0];
  g.fillRect(0, half, W, half);
  if (night) for (let i = 0; i < place.stars; i++) {
    const y = rnd() ** 1.2 * half * 0.92, s = 0.5 + rnd() ** 6 * 1.6;
    g.globalAlpha = 0.25 + rnd() * 0.7;
    g.fillStyle = ['#ffffff', '#cfe0ff', '#ffe9cc'][i % 3];
    g.fillRect(rnd() * W, y, s, s);
  }
  g.globalAlpha = 1;
  const glow = (x, y, r, stops) => {
    const f = g.createRadialGradient(x, y, 0, x, y, r);
    for (const [at, col] of stops) f.addColorStop(at, col);
    g.fillStyle = f;
    g.fillRect(x - r, y - r, 2 * r, 2 * r);
  };
  if (night && place.moon) {
    const [at, high, size = 1, color = '#f4f1e4'] = place.moon, x = at * W, y = up(high);
    // The picture is stretched sideways the higher it hangs
    g.save();
    g.translate(x, 0);
    g.scale(1 / Math.cos((high * Math.PI) / 180), 1);
    g.translate(-x, 0);
    glow(x, y, 260, [[0, 'rgba(190,214,255,.55)'], [0.12, 'rgba(160,190,245,.3)'], [0.4, 'rgba(120,150,215,.1)'], [1, 'rgba(100,130,200,0)']]);
    glow(x, y, 21 * size, [[0, '#ffffff'], [0.86, color], [1, color + '00']]);
    g.fillStyle = 'rgba(170,172,176,.5)';
    for (const [dx, dy, r] of [[-5, -3, 4.5], [4, 4, 3.6], [2, -8, 2.6], [-8, 6, 2.4]]) g.beginPath(), g.arc(x + dx * size, y + dy * size, r * size, 0, 7), g.fill();
    g.restore();
  }
  if (!night) glow(0.5 * W, up(3), 620, [[0, 'rgba(255,244,214,1)'], [0.06, 'rgba(255,232,180,.9)'], [0.3, 'rgba(255,190,120,.4)'], [1, 'rgba(255,170,110,0)']]);
  // Long soft clouds. Gradients instead of a blur filter, which iPhones do not have.
  const [r0, g0, b0] = night ? [1, 3, 5].map((i) => parseInt(part.sky[3].slice(i, i + 2), 16)) : [255, 241, 220], wisp = g.createRadialGradient(0, 0, 0, 0, 0, 1);
  [[0, 1], [0.35, 0.72], [0.7, 0.2], [1, 0]].forEach(([at, a]) => wisp.addColorStop(at, `rgba(${r0},${g0},${b0},${a})`));
  g.fillStyle = wisp;
  for (let i = 0; i < place.clouds; i++) {
    const x = rnd() * W, y = up(8 + rnd() * 40), w = 90 + rnd() * 260;
    g.globalAlpha = night ? 0.1 + rnd() * 0.12 : 0.2 + rnd() * 0.25;
    for (const at of [x, x - W, x + W]) for (let k = 0; k < 4; k++) {
      g.save();
      g.translate(at + (k - 1.5) * w * 0.22, y + Math.sin(k * 2 + i) * 7);
      g.scale(w * 0.42, 16 + (k % 2) * 12);
      g.fillRect(-1, -1, 2, 2);
      g.restore();
    }
  }
  g.globalAlpha = 1;
  // Layers of land, each a little closer and darker
  part.hills.forEach(([color, high, rough, kind], layer) => {
    const ridge = (x) => { let h = 0; for (let k = 1; k < 7; k++) h += Math.sin((x / W) * 6.28318 * k * (kind === 'hill' ? 2 : 1) + layer * 9 + k * k) / k; return 0.62 + h * 0.17 * rough; };
    g.fillStyle = color;
    if (kind === 'town') {
      for (let x = 0, i = 0; x < W; i++) {
        const w = 24 + rnd() * 74, h = up(high * (0.35 + rnd() * 0.65));
        g.fillRect(x, h, w + 1, half - h + 2);
        if (i % 5 === 2) g.fillRect(x + w * 0.4, up(high * (1.2 + rnd() * 0.5)), 9, half); // chimney
        x += w;
      }
    } else if (kind === 'masts') {
      for (let i = 0; i < 34; i++) {
        const x = rnd() * W, top = up(high * (0.4 + rnd() * 0.6));
        g.fillRect(x, top, 2.6, half - top);
        for (const [at, len] of [[0.25, 26], [0.5, 36]]) g.fillRect(x - len / 2, top + (half - top) * at, len, 1.6);
        g.lineWidth = 0.8;
        g.strokeStyle = color;
        for (const s of [-1, 1]) g.beginPath(), g.moveTo(x, top), g.lineTo(x + s * 44, half), g.stroke();
        g.beginPath(), g.ellipse(x, half + 3, 58, 13, 0, 0, 7), g.fill();
      }
    } else {
      g.beginPath();
      g.moveTo(0, half + 2);
      for (let x = 0; x <= W; x += 4) g.lineTo(x, up(high * ridge(x)));
      g.lineTo(W, half + 2);
      g.fill();
      for (let i = 0; i < (kind === 'hill' ? 0 : 520); i++) {
        const x = (i / 520) * W + rnd() * 5, y = up(high * ridge(x)), s = 10 + rnd() * 24;
        g.beginPath();
        if (kind === 'pine') g.moveTo(x, y - s * 1.7), g.lineTo(x + s * 0.34, y + 6), g.lineTo(x - s * 0.34, y + 6);
        else for (let k = 0; k < 6; k++) g.moveTo(x, y), g.arc(x + (rnd() - 0.5) * s * 1.5, y - rnd() * s * 0.9, s * (0.2 + rnd() * 0.32), 0, 7);
        g.fill();
      }
    }
    // Haze at the foot of every layer
    const haze = g.createLinearGradient(0, up(high), 0, half);
    haze.addColorStop(0, 'rgba(0,0,0,0)');
    haze.addColorStop(1, part.sky[3] + (night ? '2e' : '66'));
    g.fillStyle = haze;
    g.fillRect(0, up(high), W, half - up(high));
  });
  if (part.lights) {
    const [colors, many, lo, hi] = part.lights;
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < many; i++) glow(rnd() * W, up(lo + rnd() * (hi - lo)), 5 + rnd() * 9, [[0, colors[i % colors.length]], [0.25, colors[i % colors.length] + '88'], [1, colors[i % colors.length] + '00']]);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

/** The glass: looks out at the dome in the direction of the eye, a little dirty, mirroring faintly at a slant.
 *  open = no glass, just sky. fine = 2 paints it twice as sharp, for when it fills the screen. */
export function skyWindow(id, open, fine) {
  const place = PLACES[id];
  if (!place) return null;
  const m = new THREE.ShaderMaterial({
    uniforms: { uNight: { value: paint(place, place.night, true, fine) }, uDay: { value: paint(place, place.day, false, fine) }, uLate: { value: 0 }, uLit: { value: 1 } },
    vertexShader: 'varying vec3 vAt; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vAt = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform sampler2D uNight, uDay; uniform float uLate, uLit; varying vec3 vAt;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main() {
        vec3 d = normalize(vAt - cameraPosition);
        // No mipmap seam where the dome closes behind you
        vec2 uv = vec2(atan(d.x, d.z) / 6.2831853 + 0.5, asin(clamp(d.y, -1.0, 1.0)) / 3.1415927 + 0.5);
        vec3 c = mix(textureLod(uNight, uv, 0.0).rgb, textureLod(uDay, uv, 0.0).rgb * 1.5, uLate);
        ${open ? 'gl_FragColor = vec4(c * uLit, 1.0);' : `vec2 g = (abs(d.x) > abs(d.z) ? vAt.zy : vAt.xy) * 1.7;
        float dirt = mix(hash(floor(g)), hash(floor(g) + 1.0), 0.5) * 0.06;
        gl_FragColor = vec4(c * (0.94 - dirt) + vec3(0.012, 0.015, 0.02) * (1.0 - uLate), 1.0);`}
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    side: THREE.DoubleSide,
  });
  m.userData.free = () => (m.uniforms.uNight.value.dispose(), m.uniforms.uDay.value.dispose());
  return m;
}
