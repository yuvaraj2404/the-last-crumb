// Loose things on the floor with real rigid-body physics. Only for show: every screen has its own.
import * as CANNON from 'cannon-es';
import * as THREE from 'three';
import { PROPS, BOUNDS, WALL_H } from '../shared/config.js';
import { WALL_BOXES } from '../shared/collide.js';
import { A } from './assets.js';

const KINDS = { apple: { m: 0.25, r: 0.1 }, goblet: { m: 0.7, r: 0.15, h: 0.72 }, bottle: { m: 1, r: 0.08, h: 0.66 }, croissant: { m: 0.12, box: [0.3, 0.11, 0.13] } };
const SPOTS = [
  ['apple', 13.8, -3.4], ['apple', 14.1, -3.1], ['apple', 13.7, -2.8], ['apple', 14.3, -7.6], ['bottle', 13.4, -7.2], ['bottle', 13.2, -7.6], ['croissant', 17.6, -2.6], ['croissant', 17.4, -2.2],
  ['goblet', -2.2, -8.8], ['goblet', -1.9, -9.1], ['bottle', -2.5, -3.4], ['goblet', 6.2, -8.6], ['croissant', 6.5, -3.4], ['apple', 6.1, -3.6], ['bottle', 5.8, -0.8], ['goblet', -1.6, 1.6],
  ['bottle', 10.6, 6.2], ['bottle', 10.9, 6.4], ['bottle', 11.1, 11.8], ['apple', 11.4, 12.0], ['apple', 17.4, 8.4], ['goblet', -13.4, -7.4], ['apple', -14, -1.4], ['croissant', -9.6, 7.4], ['bottle', 3.9, 6.1], ['apple', 4.2, 6.5],
];

export function createDebris(scene, play) {
  const world = new CANNON.World({ gravity: new CANNON.Vec3(0, -12, 0) });
  world.allowSleep = true;
  world.broadphase = new CANNON.SAPBroadphase(world);
  world.defaultContactMaterial.friction = 0.35;
  world.defaultContactMaterial.restitution = 0.32;
  const still = (shape, x, y, z) => world.addBody(new CANNON.Body({ mass: 0, shape, position: new CANNON.Vec3(x, y, z) }));
  const slab = (w, h, d) => new CANNON.Box(new CANNON.Vec3(w / 2, h / 2, d / 2));
  const { x0, x1, z0, z1 } = BOUNDS;
  still(slab(60, 2, 50), 0, -1, 0);
  for (const b of WALL_BOXES) still(slab(b.w, WALL_H, b.d), b.x, WALL_H / 2, b.z);
  for (const [w, d, x, z] of [[60, 2, 0, z0 - 1], [60, 2, 0, z1 + 1], [2, 50, x0 - 1, 0], [2, 50, x1 + 1, 0]]) still(slab(w, WALL_H, d), x, WALL_H / 2, z);
  for (const p of PROPS) {
    if (p.kind === 'table') still(new CANNON.Cylinder(0.2, 0.55, 1, 10), p.x, 0.5, p.z);
    else if (!p.low) still(p.r ? new CANNON.Cylinder(p.r, p.r, 2, 12) : slab(p.w, 2, p.d), p.x, 1, p.z);
  }

  const things = SPOTS.map(([kind, x, z], i) => {
    const k = KINDS[kind], h = k.h ?? k.r * 2 ?? 0.2;
    const shape = k.box ? new CANNON.Box(new CANNON.Vec3(k.box[0], k.box[1], k.box[2])) : k.h ? new CANNON.Cylinder(k.r, k.r * 0.9, k.h, 10) : new CANNON.Sphere(k.r);
    const body = new CANNON.Body({ mass: k.m, shape, linearDamping: 0.12, angularDamping: k.h || k.box ? 0.25 : 0.35, sleepSpeedLimit: 0.12, sleepTimeLimit: 0.6 });
    const middle = k.box ? k.box[1] : h / 2;
    const reset = () => {
      body.position.set(x, middle + 0.01, z);
      body.quaternion.setFromEuler(0, i * 1.9, 0);
      body.velocity.setZero();
      body.angularVelocity.setZero();
      body.sleep();
    };
    reset();
    world.addBody(body);
    let quiet = 0;
    body.addEventListener('collide', (e) => {
      const hit = Math.abs(e.contact.getImpactVelocityAlongNormal()), now = performance.now();
      if (hit < 0.9 || now < quiet) return;
      quiet = now + 90;
      play({ apple: 'knock', croissant: 'step' }[kind] ?? (kind === 'goblet' ? 'clang' : 'clink'), body.position.x, body.position.z);
    });
    const mesh = new THREE.Group(), model = A.items.scene.getObjectByName(kind).clone();
    model.traverse((m) => (m.castShadow = true));
    const inner = new THREE.Group().add(model);
    inner.position.y = -middle;
    mesh.add(inner);
    scene.add(mesh);
    return { body, mesh, reset };
  });

  // Rats, Gus's boots and rolling loot are pushers: they shove, nothing shoves them back.
  const pushers = Array.from({ length: 12 }, () => {
    const b = new CANNON.Body({ mass: 0, type: CANNON.Body.KINEMATIC, shape: new CANNON.Sphere(1), position: new CANNON.Vec3(0, -20, 0) });
    world.addBody(b);
    return b;
  });

  return {
    reset: () => things.forEach((t) => t.reset()),
    /** movers = [{ x, z, r }], nearest first. */
    step(dt, movers) {
      pushers.forEach((b, i) => {
        const m = movers[i];
        if (!m) return void (b.position.set(0, -20 - i * 3, 0), b.velocity.setZero());
        const same = b.who === m.id && Math.hypot(m.x - b.position.x, m.z - b.position.z) < 1;
        b.velocity.set(same ? (m.x - b.position.x) / Math.max(dt, 0.008) : 0, 0, same ? (m.z - b.position.z) / Math.max(dt, 0.008) : 0);
        if (!same) b.position.set(m.x, m.r, m.z);
        b.who = m.id;
        if (b.shapes[0].radius !== m.r) (b.shapes[0].radius = m.r), b.shapes[0].updateBoundingSphereRadius(), b.updateBoundingRadius(), (b.aabbNeedsUpdate = true);
        if (b.velocity.lengthSquared() > 0.05) for (const t of things) if (t.body.sleepState && t.body.position.distanceTo(b.position) < 1.6) t.body.wakeUp();
      });
      world.step(1 / 60, dt, 3);
      for (const { body, mesh } of things) {
        mesh.position.copy(body.position);
        mesh.quaternion.copy(body.quaternion);
      }
    },
    /** The broom sweeps everything in front of it away. */
    sweep(x, z, yaw) {
      for (const { body } of things) {
        const dx = body.position.x - x, dz = body.position.z - z, d = Math.hypot(dx, dz);
        if (d > 3 || (dx * Math.sin(yaw) + dz * Math.cos(yaw)) / (d || 1) < 0.4) continue;
        body.wakeUp();
        body.velocity.set((dx / d) * 6 + Math.sin(yaw) * 2, 2.4, (dz / d) * 6 + Math.cos(yaw) * 2);
        body.angularVelocity.set(dz * 5, 3, -dx * 5);
      }
    },
  };
}
