// The telephone itself: a little table with an old bell telephone, and the receiver Gus carries about.
import * as THREE from 'three';
import { Kit, box, cyl, torus, ball, lathe, tube } from './kit.js';

const BLACK = 0x17130f, BRASS = 0xc9973f, WOOD = 0x4a2a17;

export function buildReceiver() {
  const k = new Kit();
  k.put('gloss', tube([[0, -0.2, 0.05], [0, -0.1, -0.02], [0, 0.1, -0.02], [0, 0.2, 0.05]], 0.032, 16, 10), BLACK);
  for (const y of [-0.21, 0.21]) k.put('gloss', cyl(0.075, 0.055, 0.07, 20), BLACK, 0, y, 0.07, { rx: Math.PI / 2 }).put('metal', torus(0.068, 0.008, 24), BRASS, 0, y, 0.105);
  return k.build();
}

export function buildTelephone() {
  const table = new Kit();
  table.put('gloss', cyl(0.42, 0.42, 0.05, 28), WOOD, 0, 1.32, 0).put('metal', torus(0.42, 0.012, 36), BRASS, 0, 1.32, 0, { rx: Math.PI / 2 });
  table.put('gloss', lathe([[0, 1.3], [0.09, 1.28], [0.05, 1.05], [0.08, 0.7], [0.045, 0.45], [0.1, 0.2], [0, 0.16]], 20), WOOD);
  for (let i = 0; i < 3; i++) table.at(0, 0, 0, (i * Math.PI * 2) / 3).put('gloss', tube([[0, 0.24, 0.04], [0, 0.17, 0.2], [0, 0.03, 0.36]], 0.03, 10), WOOD);
  const base = new Kit();
  base.put('gloss', lathe([[0, 0], [0.24, 0], [0.24, 0.05], [0.17, 0.12], [0.12, 0.2], [0, 0.2]], 28), BLACK).put('metal', torus(0.235, 0.01, 32), BRASS, 0, 0.03, 0, { rx: Math.PI / 2 });
  base.put('metal', cyl(0.095, 0.095, 0.02, 24), BRASS, 0, 0.1, 0.205, { rx: 0.785 }).put('gloss', ball(0.026), BLACK, 0, 0.108, 0.213);
  for (let i = 0; i < 10; i++) base.put('gloss', cyl(0.012, 0.012, 0.02, 8), BLACK, Math.sin(i * 0.56) * 0.07, 0.106 + Math.cos(i * 0.56) * 0.05, 0.211 - Math.cos(i * 0.56) * 0.05, { rx: 0.785 });
  for (const x of [-0.12, 0.12]) base.put('metal', box(0.02, 0.09, 0.05), BRASS, x, 0.23, 0);
  const group = new THREE.Group(), phone = base.build(), receiver = buildReceiver();
  phone.position.y = receiver.position.y = 1.345;
  receiver.rotation.set(Math.PI / 2, 0, Math.PI / 2, 'YXZ');
  receiver.position.y += 0.29;
  group.add(table.build(), phone, receiver);
  Object.assign(group.userData, { phone, receiver, rest: receiver.position.y });
  return group;
}
