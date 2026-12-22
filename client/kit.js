import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const std = (o) => new THREE.MeshStandardMaterial({ vertexColors: true, ...o });
export const MATS = {
  matte: std({ roughness: 0.8 }),
  gloss: std({ roughness: 0.25 }),
  metal: std({ roughness: 0.28, metalness: 0.9 }),
  glass: std({ roughness: 0.05, transparent: true, opacity: 0.4, side: THREE.DoubleSide }),
  glow: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
};

// Phones get fewer sides per shape. Set before anything is built.
let detail = 1;
export const setDetail = (d) => (detail = d);
const sides = (n) => Math.max(Math.min(n, 5), Math.round(n * detail));

// Rounded edges cost 9-25x the triangles of a plain box, so thin parts stay plain.
export const box = (w, h, d, r = 0.04) =>
  Math.min(w, h, d) < 0.075 ? new THREE.BoxGeometry(w, h, d) : new RoundedBoxGeometry(w, h, d, detail < 1 || Math.max(w, h, d) < 0.35 ? 1 : 2, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
export const cyl = (top, bottom, h, n = 20, open = false) => new THREE.CylinderGeometry(top, bottom, h, sides(n), 1, open);
export const ball = (r, n = 14) => new THREE.SphereGeometry(r, sides(r < 0.03 ? Math.min(n, 6) : n), Math.ceil(sides(r < 0.03 ? Math.min(n, 6) : n) * 0.7));
export const torus = (r, t, n = 24, arc = Math.PI * 2) => new THREE.TorusGeometry(r, t, t < 0.03 ? 5 : sides(8), sides(n), arc);
export const cone = (r, h, n = 16) => new THREE.ConeGeometry(r, h, n);
export const lathe = (points, n = 20) => new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), sides(n));
export const tube = (points, r, n = 16, round = 6) =>
  new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), sides(n), r, Math.min(round, sides(round) + 1));

/** Collects coloured shapes and merges them into one mesh per material, so a room is a handful of draw calls. */
export class Kit {
  parts = {};
  frame = new THREE.Matrix4();

  /** Everything put() after this is relative to this spot. */
  at(x = 0, y = 0, z = 0, ry = 0) {
    this.frame.makeRotationY(ry).setPosition(x, y, z);
    return this;
  }

  put(mat, geo, color, x = 0, y = 0, z = 0, { rx = 0, ry = 0, rz = 0, s = 1, glow = 1 } = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(x, y, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
      Array.isArray(s) ? new THREE.Vector3(...s) : new THREE.Vector3(s, s, s),
    );
    g.applyMatrix4(m.premultiply(this.frame));
    const c = new THREE.Color(color).multiplyScalar(glow), n = g.attributes.position.count, colors = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) c.toArray(colors, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    (this.parts[mat] ??= []).push(g);
    return this;
  }

  build({ cast = true, receive = true } = {}) {
    const group = new THREE.Group();
    for (const [mat, geos] of Object.entries(this.parts)) {
      const mesh = new THREE.Mesh(mergeGeometries(geos), MATS[mat]);
      mesh.castShadow = cast && mat !== 'glow' && mat !== 'glass';
      mesh.receiveShadow = receive && mat !== 'glow';
      group.add(mesh);
    }
    return group;
  }
}
