import * as THREE from 'three';

/** A soft round picture: a plain glow, or a lumpy puff of smoke. */
function soft(lumpy) {
  const c = document.createElement('canvas'), g = c.getContext('2d');
  c.width = c.height = 128;
  const blob = (x, y, r, a) => {
    const f = g.createRadialGradient(x, y, 0, x, y, r);
    for (let i = 0; i <= 6; i++) f.addColorStop(i / 6, `rgba(255,255,255,${a * (1 - i / 6) ** 2})`);
    g.fillStyle = f;
    g.fillRect(0, 0, 128, 128);
  };
  if (!lumpy) blob(64, 64, 64, 1);
  else for (let i = 0; i < 26; i++) {
    const a = i * 2.4, r = 5.4 * Math.sqrt(i), size = 16 + ((i * 37) % 17);
    blob(64 + Math.cos(a) * r, 64 + Math.sin(a) * r, size, 0.34);
  }
  return new THREE.CanvasTexture(c);
}

/** Dust in the air, smoke puffs and light falling through the windows. */
export function createEffects(scene, phone) {
  const smokeMap = soft(true), glowMap = soft(false), uniforms = { uTint: { value: new THREE.Color(1, 0.8, 0.52) }, uRise: { value: -0.012 }, uTime: { value: 0 }, uEye: { value: new THREE.Vector3() }, uLight: { value: 1 }, uScale: { value: 500 }, map: { value: glowMap } };

  // ---------- dust: one box of specks that wraps around the camera ----------
  const N = phone ? 110 : 320, spots = new Float32Array(N * 3);
  for (let i = 0; i < N * 3; i++) spots[i] = Math.random() * 7;
  const dust = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(spots, 3)), new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `uniform float uTime, uScale, uRise; uniform vec3 uEye; varying float vA;
      void main() {
        float s = fract(position.x * 7.31 + position.z * 3.17);
        vec3 p = position + vec3(sin(uTime * 0.21 + s * 40.0) * 0.3 + uTime * 0.03, sin(uTime * 0.17 + s * 23.0) * 0.25 + uTime * uRise * (0.6 + s), cos(uTime * 0.19 + s * 31.0) * 0.3);
        p = uEye - 3.5 + mod(p - uEye + 3.5, 7.0);
        vec4 v = viewMatrix * vec4(p, 1.0);
        float d = length(v.xyz);
        vA = smoothstep(0.25, 0.9, d) * (1.0 - smoothstep(2.2, 3.4, d)) * (0.35 + 0.65 * pow(0.5 + 0.5 * sin(uTime * (0.5 + s) + s * 50.0), 3.0));
        gl_PointSize = clamp((0.006 + 0.007 * s) * uScale / max(d, 0.2), 1.5, 14.0);
        gl_Position = projectionMatrix * v;
      }`,
    fragmentShader: `uniform sampler2D map; uniform float uLight; uniform vec3 uTint; varying float vA;
      void main() { gl_FragColor = vec4(uTint * 0.55, texture2D(map, gl_PointCoord).a * vA * uLight); }`,
  }));
  dust.frustumCulled = false;
  scene.add(dust);

  // ---------- light through the windows: cold and faint at night, warm at sunrise ----------
  function beamsOf(map) {
    const pos = [], uv = [], index = [];
    for (const [x, z, deg] of map.windows) {
      const a = (deg * Math.PI) / 180, room = map.roomAt({ x: x + Math.sin(a), z: z + Math.cos(a) });
      if (!room) continue;
      const deep = Math.min(5.2, (Math.abs(Math.sin(a)) > 0.5 ? room.x1 - room.x0 : room.z1 - room.z0) - 0.5);
      for (let k = -2; k <= 2; k++) {
        const n = pos.length / 3, side = k * 0.4;
        for (const [out, y] of [[0.12, 2.4], [0.12, 5.4], [deep, 0.02], [deep, 2.2]]) {
          const u = side * (1 + (out / deep) * 0.5);
          pos.push(x + Math.cos(a) * u + Math.sin(a) * out, Math.min(y, map.height), z - Math.sin(a) * u + Math.cos(a) * out);
        }
        uv.push(0, 0, 0, 1, 1, 0, 1, 1);
        index.push(n, n + 1, n + 2, n + 1, n + 3, n + 2);
      }
    }
    return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)).setIndex(index);
  }
  const beamColor = { value: new THREE.Color() }, night = new THREE.Color(0.35, 0.5, 1).multiplyScalar(0.014), dawn = new THREE.Color(1, 0.62, 0.3).multiplyScalar(0.17);
  const shafts = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.ShaderMaterial({
    uniforms: { uColor: beamColor }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 vUv; varying vec3 vAt; void main() { vUv = uv; vec4 v = modelViewMatrix * vec4(position, 1.0); vAt = v.xyz; gl_Position = projectionMatrix * v; }',
    fragmentShader: `uniform vec3 uColor; varying vec2 vUv; varying vec3 vAt;
      void main() {
        float edge = smoothstep(0.0, 0.3, vUv.y) * smoothstep(1.0, 0.7, vUv.y), bars = 0.75 + 0.25 * smoothstep(0.02, 0.07, abs(fract(vUv.y * 3.0) - 0.5));
        gl_FragColor = vec4(uColor * edge * bars * pow(max(0.0, 1.0 - vUv.x), 1.4) * smoothstep(0.02, 0.12, vUv.x) * smoothstep(0.2, 1.4, length(vAt)), 1.0);
      }`,
  }));
  shafts.frustumCulled = false;
  scene.add(shafts);

  // ---------- the beam of Gus's torch, so that rats can see where he looks ----------
  const LONG = 9, cone = new THREE.CylinderGeometry(0.1, LONG * 0.36, LONG, 40, 1, true).translate(0, -LONG / 2, 0).rotateX(-Math.PI / 2);
  const beam = new THREE.Mesh(cone, new THREE.ShaderMaterial({
    uniforms: { uTime: uniforms.uTime, uStrong: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec3 vN, vV, vP; varying float vFar; void main() { vP = position; vFar = 1.0 - uv.y; vN = normalMatrix * normal; vec4 v = modelViewMatrix * vec4(position, 1.0); vV = v.xyz; gl_Position = projectionMatrix * v; }',
    fragmentShader: `uniform float uTime, uStrong; varying vec3 vN, vV, vP; varying float vFar;
      void main() {
        float soft = pow(abs(dot(normalize(vN), normalize(vV))), 2.5), haze = 0.8 + 0.2 * sin(vP.z * 2.3 - uTime * 0.7 + sin(vP.x * 3.0 + uTime * 0.4));
        gl_FragColor = vec4(vec3(1.0, 0.88, 0.66) * uStrong * soft * haze * pow(max(0.0, 1.0 - vFar), 1.4) * smoothstep(0.0, 0.06, vFar) * smoothstep(0.5, 4.0, length(vV)), 1.0);
      }`,
  }));
  beam.frustumCulled = false;
  scene.add(beam);

  // ---------- smoke ----------
  const puffs = Array.from({ length: phone ? 18 : 36 }, () => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeMap, transparent: true, depthWrite: false, opacity: 0 }));
    s.visible = false;
    scene.add(s);
    return { s, v: new THREE.Vector3(), age: 1, life: 1, size: 1, strong: 1 };
  });
  let next = 0, light = 1, steam = [], steamIn = 0;

  // ---------- low fog that hangs over water and cold stone ----------
  const mist = Array.from({ length: 5 }, (_, i) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeMap, transparent: true, depthWrite: false, opacity: 0.1, color: 0xb8ccd8, rotation: i * 1.3 }));
    s.visible = false;
    scene.add(s);
    return s;
  });

  // ---------- blossom that keeps falling around the camera ----------
  const FALL = phone ? 26 : 70, petals = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.075, 0.05), new THREE.MeshStandardMaterial({ color: 0xffb9c8, roughness: 0.7, side: THREE.DoubleSide }), FALL);
  const leaf = new THREE.Object3D(), seeds = Array.from({ length: FALL }, () => [Math.random() * 9, Math.random() * 5, Math.random() * 9, Math.random() * 6]);
  const blossom = new THREE.Color(0xffb9c8), autumn = new THREE.Color(0xc8641c);
  petals.frustumCulled = petals.visible = false;
  scene.add(petals);
  const wrap = (v, n) => ((v % n) + n) % n;
  function fall(eye) {
    const t = uniforms.uTime.value;
    seeds.forEach(([x, y, z, s], i) => {
      const px = eye.x - 4.5 + wrap(x + t * 0.12 + Math.sin(t * 0.7 + s) * 0.3 - eye.x + 4.5, 9), pz = eye.z - 4.5 + wrap(z + Math.cos(t * 0.5 + s * 2) * 0.3 - eye.z + 4.5, 9);
      leaf.position.set(px, wrap(y - t * (0.22 + s * 0.02), 5), pz);
      leaf.rotation.set(t * 1.1 + s, t * 0.8 + s * 3, Math.sin(t + s));
      leaf.scale.setScalar(Math.min(1, Math.max(0, leaf.position.distanceTo(eye) - 0.5))); // never right in front of your eyes
      leaf.updateMatrix();
      petals.setMatrixAt(i, leaf.matrix);
    });
    petals.instanceMatrix.needsUpdate = true;
  }

  return {
    setMap(map) {
      shafts.geometry.dispose();
      shafts.geometry = beamsOf(map);
      shafts.visible = map.windows.length > 0; // drawing an empty mesh makes some graphics cards give up
      steam = map.steam ?? [];
      const embers = map.air === 'embers';
      uniforms.uTint.value.setRGB(...(embers ? [3.2, 1.1, 0.3] : map.air === 'petals' ? [0.6, 0.75, 1] : [1, 0.8, 0.52]));
      uniforms.uRise.value = embers ? 0.16 : -0.012;
      petals.visible = map.air === 'petals' || map.air === 'leaves';
      petals.material.color.copy(map.air === 'leaves' ? autumn : blossom);
      mist.forEach((s, i) => {
        const at = map.mist?.[i];
        s.visible = !!at;
        if (at) s.position.set(at[0], at[2] * 0.12, at[1]), (s.userData.size = at[2]);
      });
    },
    unseen: [dust, beam, ...mist], // too faint to be worth drawing in the floor mirror
    /** strong: 0 = off. */
    beam(from, to, strong) {
      beam.position.copy(from);
      beam.lookAt(to);
      beam.material.uniforms.uStrong.value = strong;
    },
    /** Tints are plain colours; the smoke gets darker when the lights go out. */
    puff(x, y, z, color, n = 6, size = 0.5, strong = 0.5) {
      for (let i = 0; i < n; i++) {
        const p = puffs[next], a = Math.random() * 6.28, r = Math.random();
        next = (next + 1) % puffs.length;
        p.s.position.set(x + Math.cos(a) * r * size * 0.4, y + Math.random() * size * 0.3, z + Math.sin(a) * r * size * 0.4);
        p.v.set(Math.cos(a) * size * r * 1.6, size * (0.3 + Math.random() * 0.6), Math.sin(a) * size * r * 1.6);
        Object.assign(p, { age: 0, life: 0.7 + Math.random() * 0.7, size: size * (0.6 + Math.random() * 0.6), strong });
        p.s.material.color.set(color).multiplyScalar(0.75 * light + 0.05);
        p.s.material.rotation = a;
        p.s.visible = true;
      }
    },
    /** late: 0 = night, 1 = sunrise. lit: 1 = lamps on, 0 = dark. */
    update(dt, camera, late, lit) {
      light = lit;
      uniforms.uTime.value += dt;
      uniforms.uEye.value.copy(camera.position);
      uniforms.uLight.value = 0.15 + 0.85 * lit;
      uniforms.uScale.value = innerHeight / Math.tan((camera.fov * Math.PI) / 360);
      beamColor.value.lerpColors(night, dawn, late);
      if (petals.visible) fall(camera.position);
      const slow = uniforms.uTime.value;
      mist.forEach((s, i) => {
        if (!s.visible) return;
        s.scale.set(s.userData.size * 1.5, s.userData.size * 0.42, 1).multiplyScalar(1 + Math.sin(slow * 0.2 + i) * 0.12);
        s.material.rotation = Math.sin(slow * 0.05 + i) * 0.2;
        // Fades when you walk into it, so that nothing pops
        s.material.opacity = 0.13 * (0.15 + 0.85 * lit) * Math.min(1, s.position.distanceTo(camera.position) / s.userData.size);
      });
      if (steam.length && (steamIn -= dt) <= 0) {
        steamIn = 0.45;
        const [x, y, z] = steam[Math.floor(Math.random() * steam.length)];
        if (Math.hypot(x - camera.position.x, z - camera.position.z) < 15) this.puff(x, y, z, 0xf2f4f5, 1, 0.9, 0.16);
      }
      for (const p of puffs) {
        if (!p.s.visible) continue;
        const t = (p.age += dt / p.life);
        if (t >= 1) { p.s.visible = false; continue; }
        p.v.multiplyScalar(Math.exp(-2.6 * dt));
        p.s.position.addScaledVector(p.v, dt);
        p.s.scale.setScalar(p.size * (0.45 + 1.1 * Math.sqrt(t)));
        // Thins out right in front of your eyes instead of filling the screen
        p.s.material.opacity = p.strong * Math.min(1, t * 8) * (1 - t) ** 1.5 * Math.min(1, p.s.position.distanceTo(camera.position) / (p.size * 1.8));
      }
    },
  };
}

/** Fine grain (red) and larger smudges (green), repeating without seams. */
export function grainTexture() {
  const S = 256, data = new Uint8Array(S * S * 4), sum = new Float32Array(S * S), rnd = (n) => Float32Array.from({ length: n * n }, Math.random);
  for (const [cells, weight] of [[8, 0.42], [16, 0.28], [32, 0.18], [64, 0.12]]) {
    const v = rnd(cells);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const fx = (x / S) * cells, fy = (y / S) * cells, x0 = fx | 0, y0 = fy | 0, x1 = (x0 + 1) % cells, y1 = (y0 + 1) % cells;
      const u = (fx - x0) ** 2 * (3 - 2 * (fx - x0)), w = (fy - y0) ** 2 * (3 - 2 * (fy - y0));
      sum[y * S + x] += weight * ((v[y0 * cells + x0] * (1 - u) + v[y0 * cells + x1] * u) * (1 - w) + (v[y1 * cells + x0] * (1 - u) + v[y1 * cells + x1] * u) * w);
    }
  }
  const fine = rnd(S), at = (x, y) => fine[((y + S) % S) * S + ((x + S) % S)];
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = (y * S + x) * 4, f = at(x, y) * 0.4 + (at(x - 1, y) + at(x + 1, y) + at(x, y - 1) + at(x, y + 1)) * 0.15;
    data[i] = (0.5 + (f - 0.5) * 1.7) * 255;
    data[i + 1] = Math.min(1, Math.max(0, 0.5 + (sum[y * S + x] - 0.5) * 1.8)) * 255;
    data[i + 3] = 255;
  }
  const t = new THREE.DataTexture(data, S, S);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = t.needsUpdate = true;
  t.anisotropy = 4;
  return t;
}

/** The last touch on a computer screen: darker corners and a little film grain. */
export const LENS = {
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uPixel: { value: new THREE.Vector2(1 / 1280, 1 / 720) } },
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uTime; uniform vec2 uPixel; varying vec2 vUv;
    float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      vec2 d = vUv - 0.5;
      // A real lens bends red and blue a little differently towards the corners.
      vec2 split = d * dot(d, d) * 0.006;
      c.r = texture2D(tDiffuse, vUv + split).r;
      c.b = texture2D(tDiffuse, vUv - split).b;
      // Crisp: push every pixel away from its neighbours, but never past the brightest or darkest of them.
      vec3 n = texture2D(tDiffuse, vUv + vec2(0.0, uPixel.y)).rgb, s = texture2D(tDiffuse, vUv - vec2(0.0, uPixel.y)).rgb, e = texture2D(tDiffuse, vUv + vec2(uPixel.x, 0.0)).rgb, w = texture2D(tDiffuse, vUv - vec2(uPixel.x, 0.0)).rgb;
      vec3 lo = min(c.rgb, min(min(n, s), min(e, w))), hi = max(c.rgb, max(max(n, s), max(e, w)));
      c.rgb = clamp(c.rgb + (c.rgb * 4.0 - n - s - e - w) * 0.22, lo, hi);
      // Film grade: cool shadows, warm lights, a little less colour in the dark, deeper blacks.
      float lum = dot(c.rgb, vec3(0.2126, 0.7152, 0.0722));
      c.rgb = mix(vec3(lum), c.rgb, 0.8 + 0.24 * smoothstep(0.03, 0.4, lum));
      c.rgb *= mix(vec3(0.93, 1.0, 1.06), vec3(1.035, 1.0, 0.955), smoothstep(0.05, 0.6, lum));
      c.rgb = mix(c.rgb, c.rgb * c.rgb * (3.0 - 2.0 * c.rgb), 0.32);
      c.rgb *= 1.0 - 0.3 * smoothstep(0.12, 0.62, dot(d, d) * 1.25);
      c.rgb += (hash(gl_FragCoord.xy + fract(uTime) * 517.0) - 0.5) * 0.022;
      gl_FragColor = c;
    }`,
};
