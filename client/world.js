import * as THREE from 'three';
import { grainTexture } from './effects.js';
import { skyWindow } from './sky.js';

/** The hotel's windows show out-of-focus city lights, painted on the glass; the other maps look out at a dome (sky.js). */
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
const visible = ({ rooms, open }) => Object.fromEntries(rooms.map((a) => [a.id, new Set(rooms.filter((b) => {
  const spot = (r) => [r.x0 + Math.random() * (r.x1 - r.x0), r.z0 + Math.random() * (r.z1 - r.z0)];
  for (let i = 0; i < 6000; i++) if (a === b || open(...spot(a), ...spot(b))) return true;
  return false;
}).map((r) => r.id))]));
const SHADOW = 0.85; // how firmly moving things sit on the floor

const shared = { uBake: { value: new THREE.Color(1, 1, 1) }, uDawn: { value: new THREE.Color(0, 0, 0) }, uTorch: { value: 0 }, uGrain: { value: null } };
/** Polished floors: what the live mirror sees (view.js fills it in), and how freshly waxed they are. */
export const shine = { uMirror: { value: null }, uMirrorAt: { value: new THREE.Matrix4() }, uMirrorOn: { value: 0 }, uWax: { value: 0 } };
/** Where each room's reflection picture is taken from. */
const middle = (r) => new THREE.Vector3((r.x0 + r.x1) / 2 + 0.6, 2.2, (r.z0 + r.z1) / 2 + 1.6);

/** Uses the light stored in the lightmap or vertex colours instead of the live lamps; lamps only add highlights. */
function bakedLight(m, room, map) {
  const vertex = !m.lightMap, polished = !vertex && map.polished.some((n) => m.name.includes(n));
  const { x0, x1, z0, z1 } = map.outdoor ? map.bounds : room; // what a reflected ray runs into
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared, polished && shine, { uLamp: { value: new THREE.Vector3(...map.lamps[room.id].slice(0, 3)) }, uAt: { value: middle(room) }, uLow: { value: new THREE.Vector3(x0, 0, z0) }, uHigh: { value: new THREE.Vector3(x1, map.height, z1) } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWorld;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWorld;\nuniform vec3 uBake, uDawn, uLamp, uAt, uLow, uHigh;\nuniform float uTorch;\nuniform sampler2D uGrain;' + (polished ? '\nuniform sampler2D uMirror;\nuniform mat4 uMirrorAt;\nuniform float uMirrorOn, uWax;' : ''))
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
        baked += uDawn * (0.6 + 0.4 * (vec4(normal, 0.0) * viewMatrix).y); // out of doors the morning sky lights everything from above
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

/** The picture a floor mirrors while there is no live one. */
export const blank = new THREE.DataTexture(new Uint8Array(4), 1, 1);
blank.needsUpdate = true;
shine.uMirror.value = blank;

/** One map in the scene. file = { scene, light } from loadMap. */
export function createWorld(scene, renderer, portraits, map, file) {
  shared.uGrain.value ??= grainTexture();
  const { rooms, roomAt } = map, VISIBLE = visible(map), root = new THREE.Group();
  scene.add(root);
  // Air between here and there: far walls lose contrast, which is what makes a room look deep.
  const [hazeColor, thick] = map.haze, haze = new THREE.Color(hazeColor), dawnHaze = new THREE.Color(0xffb98a).multiplyScalar(0.35);
  scene.fog = new THREE.FogExp2(hazeColor, thick);
  const dome = skyWindow(map.id, map.outdoor, map.outdoor && !renderer.userData.phone ? 2 : 1), windowMat = dome ?? new THREE.MeshBasicMaterial({ map: outside(true) }), dawnMat = new THREE.MeshBasicMaterial({ map: dome ? null : outside(false), transparent: true, opacity: 0, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  const special = {
    window: windowMat,
    flame: new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 2.6, 0.9), toneMapped: false }),
    tube: new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 3, 3.2), toneMapped: false }),
    ember: glowFromInside(),
    void: new THREE.MeshBasicMaterial({ color: 0x050403 }),
    glass: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.03, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false }),
  };
  const byRoom = Object.fromEntries(rooms.map((r) => [r.id, []])), made = new Map(), glowing = [];
  const hotel = file.scene, extra = [], sorted = [], pictures = [];
  hotel.traverse((o) => {
    if (!o.isMesh) return;
    const name = o.material.name, room = rooms.find((r) => (o.name + ' ' + o.parent?.name).includes('_' + r.id))?.id;
    if (room) sorted.push([o, room]);
    if (special[name]) {
      o.material = special[name];
      if (name === 'window' && !dome) extra.push([o, new THREE.Mesh(o.geometry, dawnMat)]);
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
      m.lightMap = arch ? file.light : null;
      for (const t of [m.map, m.normalMap, m.roughnessMap]) if (t) t.anisotropy = renderer.userData.phone ? 4 : 12;
      if (name.includes('jacquard')) m.color.setRGB(0.5, 0.62, 0.62); // calmer red
      if (name.includes('mirror')) Object.assign(m, { roughnessMap: null, metalnessMap: null, roughness: 0.16, metalness: 0.85 }); // clean the old glass
      if (name === 'lampglow') glowing.push([m, m.emissiveIntensity]);
      made.set(key, bakedLight(m, rooms.find((r) => r.id === (room ?? map.main)), map));
      byRoom[room ?? map.main].push(m);
    }
    o.material = made.get(key);
    o.receiveShadow = o.castShadow = false;
  });
  for (const [o, dawn] of extra) o.add(dawn);
  root.add(hotel);
  if (map.outdoor) root.add(new THREE.Mesh(new THREE.SphereGeometry(38, 48, 24), dome));

  // Moving things are lit live: warm lamps, plus reflections of the room they stand in.
  // Always six, so that materials stay ready when the map changes.
  const lamps = Array.from({ length: 6 }, (_, i) => {
    const [x, y, z, color, power] = map.lamps[rooms[i]?.id] ?? [0, 5, 0, 0xffffff, 0], l = new THREE.PointLight(color, power, 17, 1.7);
    l.position.set(x, y, z);
    l.userData.power = power;
    root.add(l);
    return l;
  });
  const fill = map.outdoor ? new THREE.HemisphereLight(0x9db4e8, 0x4a3226, 0.45) : new THREE.HemisphereLight(0xffd9b0, 0x4a3226, 0.35), soft = fill.intensity;
  // Straight-down light that only moving things block, so they get soft shadows on the baked floor.
  const key = new THREE.DirectionalLight(0xffcf9a, 0.7);
  key.castShadow = true;
  key.shadow.mapSize.setScalar(renderer.userData.phone ? 1024 : 2048);
  Object.assign(key.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 20 });
  key.shadow.radius = renderer.userData.phone ? 2 : 5; // wide blur shows its dots on the coarser phone shadow
  key.shadow.bias = -0.002;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(map.bounds.x1 - map.bounds.x0, map.bounds.z1 - map.bounds.z0).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: SHADOW, depthWrite: false }));
  floor.position.y = 0.022;
  floor.receiveShadow = true;
  const torch = new THREE.SpotLight(0xfff0d2, 0, 20, 0.46, 0.55, 1.1);
  torch.userData.power = 0; // set by whoever is looking
  root.add(fill, key, key.target, floor, torch, torch.target);

  // Photograph each room from its middle: those pictures become the reflections.
  const env = {};
  let target, cube, pm;
  const targets = []; // finished reflections
  /** An empty reflection for everything, so materials are prepared once, in their final form. */
  function blankReflections() {
    target = new THREE.WebGLCubeRenderTarget(renderer.userData.phone ? 256 : 512, { type: THREE.HalfFloatType });
    cube = new THREE.CubeCamera(0.1, 60, target);
    pm = new THREE.PMREMGenerator(renderer);
    cube.update(renderer, new THREE.Scene());
    targets.push(pm.fromCubemap(target.texture));
    scene.environment = targets[0].texture;
    for (const m of Object.values(byRoom).flat()) m.envMap = scene.environment;
  }
  function reflections() {
    const tone = renderer.toneMapping;
    renderer.toneMapping = THREE.NoToneMapping;
    for (const r of rooms) {
      cube.position.copy(middle(r));
      cube.update(renderer, scene);
      targets.push(pm.fromCubemap(target.texture));
      env[r.id] = targets.at(-1).texture;
      for (const m of byRoom[r.id]) m.envMap = env[r.id];
    }
    renderer.toneMapping = tone;
    target.dispose();
    pm.dispose();
    scene.environment = env[map.main];
  }

  const night = new THREE.Color(1, 1, 1), sunrise = new THREE.Color(1.12, 0.98, 0.86);
  let dark = 0, clock = 0;
  return {
    torch, blankReflections, reflections,
    /** Gives everything back: phones cannot hold two maps. */
    dispose() {
      scene.remove(root);
      const gone = new Set([file.light, windowMat.map, dawnMat.map].filter(Boolean));
      dome?.userData.free();
      root.traverse((o) => {
        o.geometry?.dispose();
        o.shadow?.map?.dispose();
        for (const m of [].concat(o.material ?? [])) {
          for (const k in m) if (m[k]?.isTexture && k !== 'envMap') gone.add(m[k]);
          m.dispose();
        }
      });
      for (const t of gone) t.dispose();
      for (const t of targets) t.dispose();
    },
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
      if (map.outdoor) special.flame.color.multiplyScalar(lit); // street lights go out, torches and candles do not
      for (const [m, bright] of glowing) m.emissiveIntensity = bright * lit;
      for (const l of lamps) l.intensity = l.userData.power * lit * flicker;
      dawnMat.opacity = late;
      if (dome) (dome.uniforms.uLate.value = late), (dome.uniforms.uLit.value = 0.25 + 0.75 * lit);
      special.tube.color.setRGB(2.6, 3, 3.2).multiplyScalar(lit > 0.5 || Math.sin(clock * 47) > 0.92 ? 1 : 0.02); // strip lights die in a blackout, with a flicker
      scene.fog.color.copy(haze).multiplyScalar(0.1 + 0.9 * lit).lerp(dawnHaze, late * 0.5 * lit);
      for (const m of pictures) m.color.setScalar(0.8 * lit);
      if (map.outdoor) shared.uDawn.value.setRGB(0.4, 0.29, 0.24).multiplyScalar(late * lit);
      else shared.uDawn.value.setRGB(0, 0, 0);
      fill.intensity = (soft + (map.outdoor ? late : 0)) * (1 - dark * 0.85);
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
