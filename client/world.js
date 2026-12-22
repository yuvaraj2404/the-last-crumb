import * as THREE from 'three';
import { ROOMS, WALL_H } from '../shared/config.js';
import { blocked } from '../shared/collide.js';
import { A } from './assets.js';
import { grainTexture } from './effects.js';

const LAMP = { lobby: [-14, 4.6, -4.2], ballroom: [2, 4.4, -5], kitchen: [15.6, 4.2, -5], laundry: [-12.6, 4.2, 8.7], hall: [1, 4.9, 9], pantry: [14, 4.2, 9.6] };

/** Out-of-focus city lights behind the windows. */
function outside(night) {
  const c = document.createElement('canvas');
  [c.width, c.height] = [256, 416];
  const g = c.getContext('2d'), sky = g.createLinearGradient(0, 0, 0, 416);
  (night ? ['#04060d', '#0a1122', '#1c2233'] : ['#33476f', '#c98a6a', '#ffcf8d']).forEach((col, i) => sky.addColorStop(i / 2, col));
  g.fillStyle = sky;
  g.fillRect(0, 0, 256, 416);
  const rnd = (i) => Math.abs(Math.sin(i * 91.7) * 9371.3) % 1;
  g.filter = 'blur(7px)';
  g.fillStyle = night ? '#070a12' : '#4d3a40';
  for (let i = 0; i < 8; i++) g.fillRect(i * 36 - 14, 250 + rnd(i) * 90, 34, 300);
  g.filter = 'blur(2px)';
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 46; i++) {
    const r = 5 + rnd(i + 40) * 11;
    g.globalAlpha = (night ? 0.5 : 0.12) * (0.3 + rnd(i + 9) * 0.7);
    g.fillStyle = ['#ffb35a', '#ffd9a0', '#ff8a4a', '#9fc4ff', '#ffc46b'][i % 5];
    g.beginPath();
    g.arc(rnd(i) * 256, 262 + rnd(i + 77) * 150, r, 0, 7);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.flipY = false; // same as the other textures of the model
  return t;
}

/** Lamplight spilling out of a rat hole: strongest at the floor, fading upwards. */
function glowFromInside() {
  const m = new THREE.MeshBasicMaterial({ color: 0xffffff });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vUp;').replace('#include <project_vertex>', '#include <project_vertex>\nvUp = (modelMatrix * vec4(transformed, 1.0)).y;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vUp;').replace('#include <map_fragment>', 'float up = clamp(1.0 - vUp / 0.95, 0.0, 1.0);\ndiffuseColor.rgb = vec3(1.0, 0.34, 0.07) * (0.03 + up * up * up * 0.9);');
  };
  return m;
}

/** Which rooms can be seen from which, found by trying many sight lines through the doors. */
const VISIBLE = Object.fromEntries(ROOMS.map((a) => [a.id, new Set(ROOMS.filter((b) => {
  const spot = (r) => [r.x0 + Math.random() * (r.x1 - r.x0), r.z0 + Math.random() * (r.z1 - r.z0)];
  for (let i = 0; i < 6000; i++) if (a === b || blocked(...spot(a), ...spot(b)) === 1) return true;
  return false;
}).map((r) => r.id))]));
const SHADOW = 0.85; // how firmly moving things sit on the floor
const roomAt = (p) => ROOMS.find((q) => p.x >= q.x0 && p.x < q.x1 && p.z >= q.z0 && p.z < q.z1);

const shared = { uBake: { value: new THREE.Color(1, 1, 1) }, uTorch: { value: 0 }, uGrain: { value: null } };
/** Polished floors: what the live mirror sees (view.js fills it in), and how freshly waxed they are. */
export const shine = { uMirror: { value: null }, uMirrorAt: { value: new THREE.Matrix4() }, uMirrorOn: { value: 0 }, uWax: { value: 0 } };
const POLISHED = /parquet|medallion|marble|floortile|checker/;
/** Where each room's reflection picture is taken from. */
const middle = (r) => new THREE.Vector3((r.x0 + r.x1) / 2 + 0.6, 2.2, (r.z0 + r.z1) / 2 + 1.6);

/** Uses the light stored in the lightmap or vertex colours instead of the live lamps; lamps only add highlights. */
function bakedLight(m, room) {
  const vertex = !m.lightMap, polished = !vertex && POLISHED.test(m.name);
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared, polished && shine, { uLamp: { value: new THREE.Vector3(...LAMP[room.id]) }, uAt: { value: middle(room) }, uLow: { value: new THREE.Vector3(room.x0, 0, room.z0) }, uHigh: { value: new THREE.Vector3(room.x1, WALL_H, room.z1) } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWorld;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWorld;\nuniform vec3 uBake, uLamp, uAt, uLow, uHigh;\nuniform float uTorch;\nuniform sampler2D uGrain;' + (polished ? '\nuniform sampler2D uMirror;\nuniform mat4 uMirrorAt;\nuniform float uMirrorOn, uWax;' : ''))
      // Fine grain close to the eye, and smudges that break up the shine.
      .replace('#include <map_fragment>', `#include <map_fragment>
        #ifdef USE_MAP
          float closeUp = 1.0 - smoothstep(0.5, 4.0, length(vViewPosition));
          diffuseColor.rgb *= 1.0 + (texture2D(uGrain, vMapUv * 11.0).r - 0.5) * 0.5 * closeUp;
        #endif`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        #ifdef USE_MAP
          roughnessFactor = clamp(roughnessFactor * (1.0 + (texture2D(uGrain, vMapUv * 1.3).g - 0.5) * 0.8 * smoothstep(0.75, 0.35, roughnessFactor)), 0.04, 1.0);
        #endif
        ${polished ? 'roughnessFactor *= 1.0 - 0.6 * uWax;' : ''}`)
      .replace('#include <color_fragment>', '')
      .replace('#include <lights_fragment_maps>', `
        vec3 stored = ${vertex ? 'vColor.rgb' : 'texture2D(lightMap, vLightMapUv).rgb'};
        vec3 baked = stored * stored * 6.0 * uBake;
        // Let the fine bumps catch the stored light as if it came from the room's main lamp.
        vec3 toLamp = normalize((viewMatrix * vec4(uLamp - vWorld, 0.0)).xyz);
        float relief = (0.45 + 0.55 * max(dot(normal, toLamp), 0.0)) / (0.45 + 0.55 * max(dot(nonPerturbedNormal, toLamp), 0.0));
        reflectedLight.directDiffuse *= uTorch;
        irradiance = baked * PI * relief;
        float open = min(1.0, dot(baked, vec3(0.4)) * 1.5);
        reflectedLight.directSpecular = min(reflectedLight.directSpecular * max(open * 0.3, uTorch), vec3(1.4)); // the reflection below already shows the lamps; a torch on polish must not blind anyone
        #ifdef USE_ENVMAP
          // Follow the reflected ray to the wall it hits, so reflections sit where they should.
          vec3 ray = reflect(-geometryViewDir, geometryNormal);
          ray = normalize((vec4(mix(ray, geometryNormal, pow4(material.roughness)), 0.0) * viewMatrix).xyz);
          vec3 from = clamp(vWorld, uLow + 0.01, uHigh - 0.01), reach = max((uHigh - from) / ray, (uLow - from) / ray);
          ray = from + ray * min(min(reach.x, reach.y), reach.z) - uAt;
          radiance = textureLod(envMap, envMapRotation * ray, roughnessToMip(material.roughness)).rgb * envMapIntensity * open;
          ${polished ? `
          // The room picture above is empty of people. The mirror shows who is really there; worn spots blur it.
          vec3 bump = (vec4(normal, 0.0) * viewMatrix).xyz;
          vec4 seen = uMirrorAt * vec4(vWorld + vec3(bump.x, 0.0, bump.z) * 0.12, 1.0);
          radiance = mix(radiance, textureLod(uMirror, seen.xy / seen.w, material.roughness * 7.0).rgb, uMirrorOn * (1.0 - smoothstep(0.4, 0.75, material.roughness)));` : ''}
        #endif`);
  };
  m.customProgramCacheKey = () => 'baked' + vertex + polished;
  return m;
}

export function createWorld(scene, renderer, portraits) {
  shared.uGrain.value = grainTexture();
  shine.uMirror.value = new THREE.DataTexture(new Uint8Array(4), 1, 1);
  shine.uMirror.value.needsUpdate = true;
  const windowMat = new THREE.MeshBasicMaterial({ map: outside(true) }), dawnMat = new THREE.MeshBasicMaterial({ map: outside(false), transparent: true, opacity: 0, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  const special = {
    window: windowMat,
    flame: new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 2.6, 0.9), toneMapped: false }),
    ember: glowFromInside(),
    void: new THREE.MeshBasicMaterial({ color: 0x050403 }),
    glass: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.03, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false }),
  };
  const byRoom = Object.fromEntries(ROOMS.map((r) => [r.id, []])), made = new Map();
  const hotel = A.hotel.scene, extra = [], sorted = [], pictures = [];
  hotel.traverse((o) => {
    if (!o.isMesh) return;
    const name = o.material.name, room = ROOMS.find((r) => (o.name + ' ' + o.parent?.name).includes('_' + r.id))?.id;
    if (room) sorted.push([o, room]);
    if (special[name]) {
      o.material = special[name];
      if (name === 'window') extra.push([o, new THREE.Mesh(o.geometry, dawnMat)]);
      return;
    }
    if (o.material.transparent && !room) return void (o.material = special.glass);
    if (name.includes('canvas')) {
      // The corners of a picture hide under its frame, so there is no stored light to use.
      const map = new THREE.TextureLoader().load(portraits[pictures.length % portraits.length]);
      map.colorSpace = THREE.SRGBColorSpace;
      map.flipY = false;
      pictures.push((o.material = new THREE.MeshBasicMaterial({ map })));
      return;
    }
    const arch = (o.name + o.parent?.name).includes('arch'), key = name + room + arch;
    if (!made.has(key)) {
      const m = o.material.clone();
      m.vertexColors = !arch;
      m.lightMap = arch ? A.light : null;
      for (const t of [m.map, m.normalMap, m.roughnessMap]) if (t) t.anisotropy = renderer.userData.phone ? 4 : 12;
      if (name.includes('jacquard')) m.color.setRGB(0.5, 0.62, 0.62); // calmer red
      if (name.includes('mirror')) Object.assign(m, { roughnessMap: null, metalnessMap: null, roughness: 0.16, metalness: 0.85 }); // clean the old glass
      made.set(key, bakedLight(m, ROOMS.find((r) => r.id === (room ?? 'ballroom'))));
      byRoom[room ?? 'ballroom'].push(m);
    }
    o.material = made.get(key);
    o.receiveShadow = o.castShadow = false;
  });
  for (const [o, dawn] of extra) o.add(dawn);
  scene.add(hotel);

  // Moving things are lit live: warm lamps, plus reflections of the room they stand in.
  const lamps = Object.entries(LAMP).map(([id, p]) => {
    const l = new THREE.PointLight({ lobby: 0xffb877, ballroom: 0xffb26b, kitchen: 0xffdcb4, laundry: 0xfff0dc, hall: 0xffb26b, pantry: 0xffa85c }[id], id === 'ballroom' ? 62 : 36, 17, 1.7);
    l.position.set(...p);
    l.userData.power = l.intensity;
    scene.add(l);
    return l;
  });
  const fill = new THREE.HemisphereLight(0xffd9b0, 0x4a3226, 0.35);
  // Straight-down light that only moving things block, so they get soft shadows on the baked floor.
  const key = new THREE.DirectionalLight(0xffcf9a, 0.7);
  key.castShadow = true;
  key.shadow.mapSize.setScalar(renderer.userData.phone ? 1024 : 2048);
  Object.assign(key.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 20 });
  key.shadow.radius = renderer.userData.phone ? 2 : 5; // wide blur shows its dots on the coarser phone shadow
  key.shadow.bias = -0.002;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 28).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: SHADOW, depthWrite: false }));
  floor.position.y = 0.022;
  floor.receiveShadow = true;
  const torch = new THREE.SpotLight(0xfff0d2, 0, 20, 0.46, 0.55, 1.1);
  torch.userData.power = 0; // set by whoever is looking
  scene.add(fill, key, key.target, floor, torch, torch.target);

  // Photograph each room from its middle: those pictures become the reflections.
  const env = {};
  let target, cube, pm;
  /** An empty reflection for everything, so materials are prepared once, in their final form. */
  function blankReflections() {
    target = new THREE.WebGLCubeRenderTarget(renderer.userData.phone ? 256 : 512, { type: THREE.HalfFloatType });
    cube = new THREE.CubeCamera(0.1, 60, target);
    pm = new THREE.PMREMGenerator(renderer);
    cube.update(renderer, new THREE.Scene());
    scene.environment = pm.fromCubemap(target.texture).texture;
    for (const m of Object.values(byRoom).flat()) m.envMap = scene.environment;
  }
  function reflections() {
    const tone = renderer.toneMapping;
    renderer.toneMapping = THREE.NoToneMapping;
    for (const r of ROOMS) {
      cube.position.copy(middle(r));
      cube.update(renderer, scene);
      env[r.id] = pm.fromCubemap(target.texture).texture;
      for (const m of byRoom[r.id]) m.envMap = env[r.id];
    }
    renderer.toneMapping = tone;
    target.dispose();
    pm.dispose();
    scene.environment = env.ballroom;
  }

  const night = new THREE.Color(1, 1, 1), sunrise = new THREE.Color(1.12, 0.98, 0.86);
  let dark = 0, clock = 0;
  return {
    torch, blankReflections, reflections,
    get late() { return dawnMat.opacity; },
    get lit() { return 1 - dark; },
    cull(p) {
      const from = roomAt(p);
      if (from) for (const [o, room] of sorted) o.visible = VISIBLE[from.id].has(room);
    },
    /** progress: 0 = midnight, 1 = sunrise. blackout: 0 = lights on, 1 = pitch dark. at = where the camera's subject stands. */
    update(dt, progress, blackout, at) {
      clock += dt;
      dark += (blackout - dark) * Math.min(1, dt * 2.5);
      const lit = 1 - dark * 0.97, flicker = 1 + Math.sin(clock * 9) * 0.01 + Math.sin(clock * 23) * 0.008;
      const late = Math.max(0, (progress - 0.45) / 0.55);
      shared.uBake.value.lerpColors(night, sunrise, late).multiplyScalar(lit * flicker);
      shared.uTorch.value = dark;
      special.flame.color.setRGB(5, 2.6, 0.9).multiplyScalar(0.9 + Math.sin(clock * 13) * 0.07 + Math.sin(clock * 31) * 0.05);
      for (const l of lamps) l.intensity = l.userData.power * lit * flicker;
      dawnMat.opacity = late;
      for (const m of pictures) m.color.setScalar(0.8 * lit);
      fill.intensity = 0.35 * (1 - dark * 0.85);
      key.intensity = 0.7 * (1 - dark * 0.9);
      floor.material.opacity = SHADOW * (1 - dark * 0.8);
      scene.environmentIntensity = 0.75 * (1 - dark * 0.93);
      torch.intensity = dark * torch.userData.power;
      if (!at) return;
      key.position.set(at.x + 1.6, 12, at.z + 1.1);
      key.target.position.set(at.x, 0, at.z);
      const r = roomAt(at);
      if (r && env[r.id] && scene.environment !== env[r.id]) scene.environment = env[r.id];
    },
  };
}
