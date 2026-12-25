// A pit stop from above, drawn with nothing but lines. Units: metres and seconds, nose to the top of the picture.
export const W = 1080, H = 1920, S = 162, CX = 540, CY = 925, K = 2; const GW = W / K, GH = H / K;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ease = (x) => { x = clamp(x); return x * x * (3 - 2 * x); }, mix = (a, b, t) => a + (b - a) * t;
/** a value over time: [[t, v], ...], soft between the points */
export const way = (pts, t) => { if (t <= pts[0][0]) return pts[0][1]; for (let i = 1; i < pts.length; i++) if (t < pts[i][0]) { const [a, va] = pts[i - 1], [b, vb] = pts[i], k = ease((t - a) / (b - a)); return Array.isArray(va) ? va.map((v, j) => mix(v, vb[j], k)) : mix(va, vb, k); } return pts.at(-1)[1]; };

// ---- the car as a landscape: every part is drawn on its own small sheet and rounded at the rim
const CAR_L = 6.2, CAR_W = 2.4, PX = S / K, cw = Math.round(CAR_W * PX), ch = Math.round(CAR_L * PX);
function sheet(draw, round, slope) { const c = document.createElement('canvas'); c.width = cw; c.height = ch; const g = c.getContext('2d', { willReadFrequently: true }); g.setTransform(PX, 0, 0, -PX, cw / 2, ch / 2); g.fillStyle = g.strokeStyle = '#fff'; draw(g); const d = g.getImageData(0, 0, cw, ch).data, on = new Float32Array(cw * ch); for (let i = 0; i < on.length; i++) on[i] = d[i * 4 + 3] / 255;
  // distance to the rim, by brute force in a small window, then a round profile
  const R = Math.ceil(round * PX), out = new Float32Array(cw * ch); for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) { if (on[y * cw + x] < 0.5) continue; let best = R + 1; for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const X = x + i, Y = y + j; if (X < 0 || Y < 0 || X >= cw || Y >= ch || on[Y * cw + X] < 0.5) { const q = Math.hypot(i, j); if (q < best) best = q; } } const k = clamp(best / R); out[y * cw + x] = Math.sqrt(1 - (1 - k) * (1 - k)) * (slope ? slope(-(y - ch / 2) / PX) : 1); } return out; }
const poly = (g, pts) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); [...pts].reverse().forEach(([x, y]) => g.lineTo(-x, y)); g.closePath(); g.fill(); }, box = (g, x, y, w, h) => { g.fillRect(x - w / 2, y - h / 2, w, h); };
let PARTS = null;
const ramp = (...p) => (y) => { for (let i = 1; i < p.length; i++) if (y > p[i][0]) { const [a, va] = p[i - 1], [b, vb] = p[i]; return mix(va, vb, clamp((a - y) / (a - b))); } return p.at(-1)[1]; };
export function build() {
  const add = (h, r, mat, f, slope) => ({ h, mat, m: sheet(f, r, slope) }); PARTS = [
    add(0.07, 0.04, 7, (g) => poly(g, [[0.42, 1.02], [0.70, 0.86], [0.80, 0.55], [0.80, -0.95], [0.60, -1.22], [0.46, -1.98]])),                                      // floor
    add(0.20, 0.06, 7, (g) => { for (const s of [-1, 1]) { g.lineWidth = 0.055; g.beginPath(); for (const [a, b] of [[2.02, 1.88], [1.45, 1.66]]) { g.moveTo(s * 0.16, a); g.lineTo(s * 0.72, b); } for (const [a, b] of [[-1.30, -1.52], [-1.92, -1.76]]) { g.moveTo(s * 0.12, a); g.lineTo(s * 0.64, b); } g.stroke(); } }),   // arms
    add(0.24, 0.07, 1, (g) => { poly(g, [[0.10, 2.98], [0.52, 2.90], [0.93, 2.72], [0.93, 2.56], [0.55, 2.72], [0.10, 2.80]]); poly(g, [[0.16, 2.70], [0.55, 2.62], [0.93, 2.46], [0.92, 2.36], [0.60, 2.50], [0.16, 2.60]]); }),   // front wing
    add(0.36, 0.05, 1, (g) => { for (const s of [-1, 1]) box(g, s * 0.945, 2.55, 0.055, 0.46); }),
    add(0.72, 0.15, 1, (g) => poly(g, [[0.03, 3.00], [0.09, 2.94], [0.13, 2.3], [0.20, 1.5], [0.27, 1.0], [0.31, 0.6], [0.31, 0.05], [0.26, -0.5], [0.17, -1.3], [0.07, -2.02]]), ramp([3.0, 0.34], [1.9, 0.62], [0.9, 0.92], [0.0, 1.0], [-0.9, 0.86], [-2.0, 0.46])),   // nose, tub, spine
    add(0.52, 0.24, 1, (g) => poly(g, [[0.24, 0.60], [0.50, 0.66], [0.70, 0.56], [0.76, 0.30], [0.74, -0.12], [0.60, -0.66], [0.40, -1.16], [0.22, -1.62], [0.10, -1.90]]), ramp([0.66, 1], [0.0, 0.96], [-0.8, 0.70], [-1.7, 0.42])),   // sidepods
    add(1.0, 0.13, 1, (g) => { g.beginPath(); g.ellipse(0, -0.14, 0.15, 0.30, 0, 0, 7); g.fill(); }),                                                    // airbox
    add(0.64, 0.05, 1, (g) => { box(g, 0, -2.10, 1.0, 0.13); box(g, 0, -2.27, 1.0, 0.13); }), add(0.80, 0.04, 1, (g) => { for (const s of [-1, 1]) box(g, s * 0.52, -2.14, 0.06, 0.50); }),   // rear wing
  ]; PARTS.hole = sheet((g) => { g.beginPath(); g.ellipse(0, 0.50, 0.20, 0.40, 0, 0, 7); g.fill(); }, 0.08); PARTS.helmet = sheet((g) => { g.beginPath(); g.arc(0, 0.34, 0.14, 0, 7); g.fill(); }, 0.14); PARTS.halo = sheet((g) => { g.lineWidth = 0.055; g.beginPath(); g.moveTo(0, 0.98); g.lineTo(0, 0.70); g.moveTo(0.24, 0.14); g.quadraticCurveTo(0.27, 0.70, 0, 0.70); g.quadraticCurveTo(-0.27, 0.70, -0.24, 0.14); g.stroke(); }, 0.03);
}
// ---- the people. sx: side, wy: axle. All times from "Anatomy of a pit stop", formula1.com, for a stop of 2.2 s
const FY = 1.75, RY = -1.65;
export const CORNERS = [[-1, FY, 0.80, 0.30], [1, FY, 0.80, 0.30], [-1, RY, 0.76, 0.385], [1, RY, 0.76, 0.385]];
/** everybody walks off at the end, metres to the outside */
export const stage = { out: 0 };
export const crew = (t) => { const P = []; for (const [s, wy, wx] of CORNERS) { const f = wy > 0 ? 0 : 0.02;
    P.push({ role: 'gun', s, wy, x: s * way([[-0.5, 1.86], [0.02, 1.60], [0.5, 1.58], [0.66, 1.84], [1.22, 1.86], [1.40, 1.60], [1.86, 1.58], [2.02, 1.98], [2.6, 2.05]], t - f), y: wy, a: s > 0 ? Math.PI : 0, arm: way([[-0.2, 0.2], [0.02, 1], [0.55, 1], [0.66, 0.25], [1.25, 0.3], [1.40, 1], [1.88, 1], [1.98, 0]], t - f) });
    P.push({ role: 'off', s, x: s * way([[-0.4, 1.46], [0.02, 1.32], [0.55, 1.34], [1.05, 1.95], [1.7, 2.35]], t - f), y: wy + way([[-0.4, 0.92], [0.02, 0.74], [0.55, 0.74], [1.05, 1.02], [1.7, 1.12]], t - f), a: 0 });
    P.push({ role: 'on', s, x: s * way([[0.5, 1.86], [0.62, 1.80], [1.18, 1.36], [1.45, 1.40], [2.0, 1.92], [2.6, 2.0]], t - f), y: wy + way([[0.5, -0.86], [0.62, -0.84], [1.18, -0.72], [1.45, -0.74], [2.0, -0.9]], t - f), a: 0 }); }
  P.push({ role: 'jack', x: way([[0.75, 0], [1.6, 0.92], [2.4, 1.15]], t), y: way([[-0.3, 3.52], [0, 3.42], [0.75, 3.46], [1.6, 3.34], [2.4, 3.3]], t), a: 0 });
  P.push({ role: 'jack', x: way([[-0.35, -1.25], [0.30, 0], [2.08, 0], [2.6, -0.9]], t), y: way([[-0.35, -3.35], [0.30, -2.92], [2.08, -2.92], [2.6, -3.3]], t), a: 0 });
  for (const s of [-1, 1]) { P.push({ role: 'wing', x: s * way([[-0.1, 1.62], [0.18, 1.22], [1.3, 1.22], [1.7, 1.75]], t), y: way([[-0.1, 3.12], [0.18, 2.86], [1.3, 2.86], [1.7, 3.2]], t), a: 0 }); P.push({ role: 'hold', x: s * way([[-0.12, 1.45], [0, 1.08], [2.06, 1.08], [2.3, 1.62]], t), y: way([[-0.12, 0.12], [2.06, 0.05], [2.3, 0.1]], t), a: 0 }); }
  if (stage.out > 0) for (const p of P) { const d = Math.sign(p.x || 1); p.x += d * stage.out * (1 + 0.15 * Math.abs(p.y)); } return P; };
export const wheels = (t) => CORNERS.flatMap(([s, wy, wx, w]) => { const f = wy > 0 ? 0 : 0.02, u = t - f, old = { x: s * way([[0.52, wx], [0.66, wx + 0.5], [1.05, 1.72], [1.7, 2.22]], u), y: wy + way([[0.6, 0], [1.05, 0.62], [1.7, 0.86]], u), w, car: u < 0.52 }, neu = { x: s * way([[0.5, 1.66], [0.70, 1.55], [1.18, wx]], u), y: wy + way([[0.5, -0.78], [0.70, -0.62], [1.10, 0]], u), w, car: u > 1.18, neu: 1 }; if (stage.out > 0) old.x += s * stage.out * (1 + 0.15 * Math.abs(old.y)); return [old, neu]; });
/** where the car is, metres from its mark */
export const carAt = (t) => (t < 0 ? -9.2 * t * t : t < 2.2 ? 0 : 5.6 * (t - 2.2) ** 2);
export const lift = (t) => way([[0, 0], [0.3, 1], [2.08, 1], [2.16, 0]], t);

// ---- one frame: heights and materials on a grid
const h = new Float32Array(GW * GH), m = new Uint8Array(GW * GH);
function stamp(map, w0, h0, ox, oy, k, mat) { ox = Math.round(ox); oy = Math.round(oy); for (let y = Math.max(0, -oy); y < h0 && y + oy < GH; y++) for (let x = Math.max(0, -ox); x < w0 && x + ox < GW; x++) { const v = map[y * w0 + x] * k; if (v > 0.01) { const i = (y + oy) * GW + x + ox; if (v > h[i]) { h[i] = v; m[i] = mat; } } } }
function blob(x, y, rx, ry, top, mat, sq = 2) { const gx = (CX + x * S) / K, gy = (CY - y * S) / K, a = (rx * S) / K, b = (ry * S) / K; for (let j = Math.max(0, Math.floor(gy - b)); j <= Math.min(GH - 1, gy + b); j++) for (let i = Math.max(0, Math.floor(gx - a)); i <= Math.min(GW - 1, gx + a); i++) { const q = Math.abs((i - gx) / a) ** sq + Math.abs((j - gy) / b) ** sq; if (q >= 1) continue; const v = top * Math.sqrt(1 - q); const k = j * GW + i; if (v > h[k]) { h[k] = v; m[k] = mat; } } }
export function field(t) {
  h.fill(0); m.fill(0); const cy = carAt(t), up = lift(t) * 0.06, ox = CX / K - cw / 2, oy = (CY - cy * S) / K - ch / 2;
  if (oy > -ch && oy < GH) { for (const p of PARTS) stamp(p.m, cw, ch, ox, oy, p.h + up, p.mat); const X = Math.round(ox), Y = Math.round(oy); for (let y = Math.max(0, -Y); y < ch && y + Y < GH; y++) for (let x = 0; x < cw; x++) { const q = PARTS.hole[y * cw + x]; if (q > 0) { const i = (y + Y) * GW + x + X; h[i] *= 1 - 0.75 * q; } } stamp(PARTS.helmet, cw, ch, ox, oy, 0.70 + up, 3); stamp(PARTS.halo, cw, ch, ox, oy, 0.88 + up, 1); }
  for (const w of wheels(t)) blob(w.x, w.y + (w.car ? cy : 0), w.w / 2, 0.355, 0.70 + (w.car ? up : 0.12), w.neu ? 4 : 2, 5);
  const limb = (x1, y1, x2, y2, r, top, mat) => { const n = Math.max(2, Math.ceil(Math.hypot(x2 - x1, y2 - y1) / (r * 0.8))); for (let i = 0; i <= n; i++) blob(mix(x1, x2, i / n), mix(y1, y2, i / n), r, r, top, mat); };
  // the jacks reach under the car
  const J = crew(t).filter((p) => p.role === 'jack'), low = lift(t); if (!stage.out) { const tip = way([[2.12, [0, 2.92]], [2.5, [0.7, 3.5]]], t); limb(J[0].x, J[0].y - 0.08, tip[0], tip[1], 0.05, 0.30, 6); } if (t > 0.1 && t < 2.5 && !stage.out) limb(J[1].x, J[1].y + 0.1, 0, way([[0.1, -2.75], [0.3, -2.38], [2.1, -2.38], [2.4, -2.9]], t), 0.05, 0.30, 6);
  for (const p of crew(t)) {
    const gun = p.role === 'gun', wide = gun ? [0.18, 0.28] : [0.29, 0.18];
    if (p.role === 'off' || p.role === 'on') { const list = wheels(t), i = CORNERS.findIndex((c) => c[0] === p.s && Math.abs(c[1] - p.y) < 1.4) * 2 + (p.role === 'on' ? 1 : 0), w = list[i], d = p.role === 'off' ? 1 : -1, near = Math.hypot(w.x - p.x, w.y - p.y) < 1.15 && !(p.role === 'on' && t > 1.45); if (near) for (const q of [-0.13, 0.13]) limb(p.x + q * 1.5, p.y - d * 0.08, w.x + q, w.y + d * 0.30, 0.055, 0.62, 5); }
    if (p.role === 'hold') limb(p.x, p.y, p.x - Math.sign(p.x) * 0.36, p.y + 0.05, 0.055, 0.66, 5); if (p.role === 'wing' && Math.abs(p.x) < 1.4) limb(p.x, p.y, p.x - Math.sign(p.x) * 0.34, p.y - 0.18, 0.05, 0.5, 5);
    blob(p.x, p.y, wide[0], wide[1], 0.64, 5, 2.6); blob(p.x, p.y, 0.14, 0.15, 1.0, 8, 2.2);
    if (gun) { const tip = mix(p.x - p.s * 0.30, p.s * ((p.wy > 0 ? 0.80 : 0.76) + 0.17), p.arm); limb(p.x - p.s * 0.14, p.wy, tip, p.wy, 0.075, 0.70, 6); }
  }
  return { h, m };
}
/** how hard the four guns are hammering: 0 to 1 */
export const guns = (t) => (t > 0.03 && t < 0.46 ? Math.min(1, (t - 0.03) / 0.03, (0.46 - t) / 0.05) : t > 1.42 && t < 1.90 ? Math.min(1, (t - 1.42) / 0.03, (1.90 - t) / 0.05) : 0);
