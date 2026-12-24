// Makes the little sounds a caller hears down the line: node tools/call-sounds.mjs. Everything is computed here, so there is nothing to credit.
import { mkdirSync, writeFileSync } from 'node:fs';

const RATE = 16000, OUT = new URL('../public/call/', import.meta.url);
let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1; // the same files every time
const make = (seconds, f) => Float32Array.from({ length: Math.round(seconds * RATE) }, (_, i) => f(i / RATE));
const bell = (t, at, f, len, v = 1) => (t < at ? 0 : Math.sin(2 * Math.PI * f * (t - at)) * Math.exp(-(t - at) / len) * v);
let low = 0;
const thud = (t, at, len, k) => ((low += (rnd() - low) * k), t < at ? 0 : low * Math.exp(-(t - at) / len));

const SOUNDS = {
  // An old bell telephone, heard from the other end.
  ring: make(1.5, (t) => (Math.sin(2 * Math.PI * 440 * t) + Math.sin(2 * Math.PI * 480 * t)) * 0.2 * (t < 1.2 ? 1 : 0) * Math.min(1, t * 40) * (0.8 + 0.2 * Math.sign(Math.sin(2 * Math.PI * 20 * t)))),
  pickup: make(0.45, (t) => thud(t, 0.02, 0.02, 0.6) * 0.9 + thud(t, 0.16, 0.03, 0.3) * 1.1 + rnd() * 0.015),
  hangup: make(0.6, (t) => thud(t, 0.02, 0.04, 0.35) * 1.4 + bell(t, 0.05, 1240, 0.16, 0.12) + bell(t, 0.05, 1870, 0.1, 0.07)),
  crash: make(1.5, (t) => [0, 0.11, 0.19, 0.34, 0.52, 0.63].reduce((s, at, i) => s + bell(t, at, 870 + i * 233, 0.16, 0.16) + bell(t, at, 2210 - i * 170, 0.09, 0.12), 0) + thud(t, 0, 0.08, 0.7) * 0.8),
  splat: make(0.9, (t) => thud(t, 0.01, 0.13, 0.16) * 2.6 + thud(t, 0.22, 0.05, 0.3) + (t > 0.4 && t < 0.46 ? rnd() * 0.15 : 0)),
  hiss: make(0.7, (t) => rnd() * 0.07 * Math.min(1, t * 9) * Math.min(1, (0.7 - t) * 6)),
};

mkdirSync(OUT, { recursive: true });
for (const [name, data] of Object.entries(SOUNDS)) {
  const b = Buffer.alloc(44 + data.length * 2);
  b.write('RIFF', 0), b.writeUInt32LE(36 + data.length * 2, 4), b.write('WAVEfmt ', 8), b.writeUInt32LE(16, 16), b.writeUInt16LE(1, 20), b.writeUInt16LE(1, 22);
  b.writeUInt32LE(RATE, 24), b.writeUInt32LE(RATE * 2, 28), b.writeUInt16LE(2, 32), b.writeUInt16LE(16, 34), b.write('data', 36), b.writeUInt32LE(data.length * 2, 40);
  data.forEach((v, i) => b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 30000), 44 + i * 2));
  writeFileSync(new URL(`${name}.wav`, OUT), b);
}
