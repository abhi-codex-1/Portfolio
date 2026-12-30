// The 3D keypad. Positions, lights and timing come from the Blender scene of the approved design
// (design-source/anim.py). Everything inside `world` uses Blender's axes: x right, y away, z up.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { seg, lerp, clamp, smooth, out3, out5, back, bounce } from '../lib/math';
import { BOOM, REST } from './timing';
import { H, addArea, baked, createSoftEdges, fadesTo, loadPicture, plastic, random, rehearse, standard, type Baked } from './shared';
import { lightWall } from './background';
import { firstPageLoaded, prepareSections } from '../lib/calm';

const { degToRad: rad } = THREE.MathUtils;

const SEATS = {
  A: [-1.5, 1], S: [-0.5, 1], P: [0.5, 1], E: [1.5, 1],
  W: [-1.5, 0], R: [-0.5, 0], G: [0.5, 0], L: [1.5, 0],
  H: [-1.5, -1], AskmyAI: [0, -1], C: [1.5, -1],
} satisfies Record<string, [number, number]>;
// Where a key floats before it is pressed: sideways, up the board, off the board, then its tilt.
const FLOAT: Partial<Record<string, number[]>> = {
  E: [0.75, 0.62, 1.35, 24, 30, -20], P: [0.1, 0.72, 0.85, 4, 6, 7], L: [0.55, 0.1, 0.62, 6, 24, -9],
  A: [-0.62, 0.5, 1.0, 6, 14, 17], S: [-0.05, 0.16, 0.34, 0, -5, 3], C: [0.42, -0.3, 0.75, 14, 18, 10],
  W: [-0.2, 0.02, 0.24, 0, -12, 4],
};
const LETTERS = [-5.5197, -4.1588, -2.7592, -1.3863, -0.2348, 0.926, 2.3256, 3.4824, 4.1723];

export type KeyId = keyof typeof SEATS;
export interface Point { x: number; y: number }

/** A key, with the springs that move it. */
export interface Key {
  id: KeyId; node: THREE.Object3D; skin: THREE.MeshStandardMaterial; still: Baked | null; index: number;
  press: number; wanted: number; hover: number; speed: number; over: boolean;
}

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const M = () => new THREE.Matrix4();
const move = (x: number, y: number, z: number) => M().makeTranslation(x, y, z);
const euler = (x: number, y: number, z: number) => M().makeRotationFromEuler(new THREE.Euler(x, y, z, 'ZYX')); // Blender's XYZ order

// ---------- Materials ----------
function createMaterials() {
  const wordTop = { value: 2 };
  const lampLevel = { uLamp: { value: 0.5 } };
  const share = { value: 0 }; // 0: lit live, for the intro. 1: Blender's baked light
  const pictures = { keypad: { value: null as THREE.Texture | null }, word: { value: null as THREE.Texture | null } };
  const word = standard([1, 1, 1], 0.38);
  word.onBeforeCompile = (s) => { // red at the top, almost black at the foot
    s.uniforms.uTop = wordTop;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vUp;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvUp = position.y;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vUp; uniform float uTop;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        diffuseColor.rgb = mix(vec3(0.02, 0.003, 0.002), vec3(0.78, 0.072, 0.006), clamp((vUp / uTop - 0.02) / 0.83, 0.0, 1.0));`);
  };
  const byName: Record<string, THREE.MeshStandardMaterial> = {
      case: standard([0.085, 0.083, 0.085], 0.33, 1),
      tray: standard([0.004, 0.0035, 0.0035], 0.8),
      housing: standard([0.02, 0.02, 0.022], 0.3),
      stem: standard([0.7, 0.08, 0.01], 0.35, 0, [1, 0.1, 0.004], 1.5),
      lamp: standard([0, 0, 0], 0.5, 0, [1, 0.12, 0.002], 0.42),
      letter: standard([0.8, 0.78, 0.74], 0.5, 0, [1, 0.86, 0.72], 1.1),
      small: standard([0.7, 0.66, 0.6], 0.5, 0, [1, 0.7, 0.45], 0.8),
      dark: standard([0.002, 0.001, 0.001], 0.9),
      red: word,
  };
  for (const name of ['case', 'tray', 'housing', 'stem', 'lamp']) fadesTo(byName[name], 'part', pictures.keypad, share);
  fadesTo(word, 'word', pictures.word, share);
  return {
    lampLevel, wordTop, share, pictures, byName,
    key(accent: boolean) {
      const m = accent ? plastic([0.85, 0.17, 0.012], 0.42, lampLevel) : plastic([0.034, 0.032, 0.032], 0.5, lampLevel);
      fadesTo(m, 'key', pictures.keypad, share);
      return m;
    },
  };
}

export type KeypadScene = Awaited<ReturnType<typeof createScene>>;

export async function createScene(canvas: HTMLCanvasElement, onProgress: (share: number) => void) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.debug.checkShaderErrors = import.meta.env.DEV; // the check makes the page wait for the graphics card
  renderer.toneMapping = THREE.CustomToneMapping;
  const soften = createSoftEdges(canvas, renderer);
  const scene = new THREE.Scene();
  const world = new THREE.Group();
  world.rotation.x = -Math.PI / 2;
  scene.add(world);
  const camera = new THREE.PerspectiveCamera(22.9, 16 / 9, 0.5, 60);
  const mats = createMaterials();

  let gone = false;
  function dispose() { gone = true; renderer.dispose(); renderer.forceContextLoss(); }

  // ---------- Lights ----------
  const area = addArea.bind(null, world);
  const lights = {
    word: area([0, -0.6, 5.6], [11, 0.7], 330, [1, 0.42, 0.24], [0, 3.4, 1.4]),
    hot: area([5.6, -1.2, 1.6], [0.8, 5], 520, [1, 0.2, 0.05], [0, -1.6, -0.3]),
    cold: area([-5.6, -1.6, 1.2], [0.8, 5], 430, [0.1, 0.34, 1], [0, -1.6, -0.3]),
    face: area([-1.5, -8, 5], [4, 2], 170, [1, 0.93, 0.88], [0, -1.6, -0.3]),
  };
  const CENTRE = V(0, -4.4, 0.12);
  const flash = new THREE.PointLight(new THREE.Color(1, 0.32, 0.1), 0, 0, 2);
  flash.position.copy(CENTRE).add(V(0, 1, 0));
  world.add(flash);

  // ---------- The loading key arrives first, on its own small file ----------
  const loader = new GLTFLoader();
  const keys: Partial<Record<KeyId, Key>> = {};
  const allKeys = () => Object.values(keys) as Key[];
  function dress(root: THREE.Object3D, id?: KeyId) {
    const skin = mats.key(id === 'AskmyAI');
    root.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      const name = (o.material as THREE.Material).name.split('.')[0];
      o.material = name === 'cap' || name === 'hot' || name === 'acap' ? skin : mats.byName[name] ?? mats.byName.tray;
      if (id) o.userData.key = id;
    });
    return skin;
  }
  function addKey(node: THREE.Object3D) {
    const id = node.name.slice(4) as KeyId;
    const skin = dress(node, id);
    node.matrixAutoUpdate = false;
    world.add(node);
    keys[id] = { id, node, skin, still: null, index: Object.keys(SEATS).indexOf(id), press: 0, wanted: 0, hover: 0, speed: 0, over: false };
  }
  const small = await loader.loadAsync(`${import.meta.env.BASE_URL}models/key.glb`).catch((error) => { dispose(); throw error; });
  small.scene.children.filter((o) => o.name.startsWith('key_')).forEach(addKey);

  const rig = new THREE.Group();
  rig.matrixAutoUpdate = false;
  rig.visible = false;
  world.add(rig);
  const letters: THREE.Object3D[] = [];
  const wearers: { mesh: THREE.Mesh; live: THREE.Material; still: THREE.Material }[] = [];
  let dust: ReturnType<typeof createDust> | null = null;
  let ready = false;

  // ---------- The rest loads while the key fills ----------
  const rest = (async () => {
    const [big, keypadPicture, wordPicture] = await Promise.all([
      loader.loadAsync(`${import.meta.env.BASE_URL}models/keypad.glb`, (e) => onProgress(0.5 * clamp(e.loaded / (e.total || 980000)))),
      loadPicture('keypad'),
      loadPicture('word'),
    ]);
    firstPageLoaded();
    if (gone) return;
    const nodes = [...big.scene.children];
    for (const node of nodes) {
      if (node.name.startsWith('key_')) addKey(node);
      else if (node.name.startsWith('letter_')) {
        dress(node);
        const i = Number(node.name.slice(7));
        node.rotation.set(Math.PI / 2, 0, 0);
        letters[i] = node;
        node.userData.size = node.scale.clone();
        if (i === 0) node.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.computeBoundingBox(); mats.wordTop.value = o.geometry.boundingBox!.max.y; } });
        world.add(node);
      } else {
        dress(node);
        const plates: THREE.Object3D[] = [];
        node.traverse((o) => { if (o.name.startsWith('lamp')) plates.push(o); });
        plates.forEach((o) => o.removeFromParent()); // their glow is part of the key material
        rig.add(node);
      }
    }
    onProgress(0.85);
    mats.pictures.keypad.value = keypadPicture;
    mats.pictures.word.value = wordPicture;
    const calmPart = baked(keypadPicture), calmWord = baked(wordPicture);
    for (const root of [rig, ...letters, ...allKeys().map((k) => k.node)]) {
      const id = (root.name.startsWith('key_') ? root.name.slice(4) : null) as KeyId | null;
      const still = id ? keys[id]!.still = baked(keypadPicture) : letters.includes(root) ? calmWord : calmPart;
      root.traverse((o) => {
        if (!(o instanceof THREE.Mesh) || !o.geometry.attributes.uv) return;
        const live = o.material as THREE.Material;
        if (!live.customProgramCacheKey().startsWith('fades-')) return; // the printed names stay lit
        wearers.push({ mesh: o, live, still });
      });
    }
    dust = createDust();
    world.add(dust.mesh);
    ready = true;
    resize();
    // Prepare every shader now, so the burst does not stutter.
    for (const picture of [keypadPicture, wordPicture]) {
      await new Promise((go) => setTimeout(go, 20));
      if (gone) return;
      renderer.initTexture(picture);
    }
    for (const moment of [BOOM + 1, REST]) { // once with each set of materials
      pose(moment, 0, { x: 0, y: 0 });
      await Promise.all([renderer.compileAsync(scene, camera), soften.ready()]);
      if (gone) return;
      pose(moment, 0, { x: 0, y: 0 }); // again: the falling key has been drawn in the meantime
      rehearse(renderer, scene, camera);
    }
    soften.rehearse();
    onProgress(0.95);
    await prepareSections();
    onProgress(1);
  })();

  function createDust() {
    const rnd = random(11);
    const N = 130;
    const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ roughness: 0.45 }), N);
    mesh.frustumCulled = false;
    const bits: { home: THREE.Vector3; size: number; turn: THREE.Vector3; out: THREE.Vector3; late: number }[] = [];
    for (let i = 0; i < N; i++) {
      const a = rnd(0, Math.PI * 2), r = rnd(1.5, 5.6);
      const home = V(Math.cos(a) * r, rnd(-4, 1.6), Math.sin(a) * r * 0.62 - 0.1);
      if ((home.x < -2 && home.z < 0.3) || (home.x > 2.6 && home.z < -0.3)) home.z = rnd(0.6, 2.8); // keep the text clear
      if (Math.abs(home.x) < 2 && home.z < 0.6) home.y = rnd(-0.4, 1.4); // behind the keypad, not in front of it
      const lit = rnd(0, 1) < 0.35;
      bits.push({ home, size: [0.015, 0.02, 0.03, 0.05][Math.floor(rnd(0, 3.99))], turn: V(rnd(0, 6), rnd(0, 6), rnd(0, 6)), out: home.clone().sub(CENTRE).normalize(), late: rnd(0, 1) });
      mesh.setColorAt(i, lit ? new THREE.Color(1, 0.16, 0.04) : new THREE.Color(0.03, 0.03, 0.035));
    }
    return { mesh, bits };
  }

  // ---------- Layout ----------
  const view = { portrait: false, rig: V(0.12, -1.6, -0.62), scale: 0.72, word: 1, wordZ: 0.38 };
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2) * quality);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    view.portrait = w < h;
    const half = Math.tan(rad(22.9 / 2)); // the approved picture, 16:9
    if (view.portrait) {
      // Phones: the keypad fills the width, the word and keypad move up, the text sits below.
      const wide = Math.max(4.55 / 2 / 12.4, 0.385 * camera.aspect); // tablets keep the same height as phones
      camera.fov = (2 * Math.atan(wide / camera.aspect) * 180) / Math.PI;
      const tall = 12.4 * (wide / camera.aspect);
      view.rig.set(camera.aspect > 0.6 ? 0.85 : 0.02, -1.6, tall * 0.3);
      view.word = (2 * 16.6 * wide * 0.93) / 10.9;
      view.wordZ = (16.6 / 12.4) * tall * 0.93 - 2.25 * view.word * 1.0;
    } else {
      camera.fov = (2 * Math.atan(Math.max(half, (half * (16 / 9)) / camera.aspect)) * 180) / Math.PI;
      view.rig.set(0.12, -1.6, -0.62);
      view.word = 1;
      view.wordZ = 0.38;
    }
    camera.updateProjectionMatrix();
  }

  // ---------- Movement ----------
  const TILT = euler(rad(58), rad(-7), rad(-13));
  function rigMatrix(t: number, still: boolean, pointer: Point) {
    const up = still ? 1 : back(seg(t, BOOM + 0.05, 1.1), 1.1);
    const live = smooth(seg(t, 4, 1));
    const p = view.rig;
    const turn = M().makeRotationZ(rad(2.4) * Math.sin(t * 0.9) * live + (1 - up) * 0.8 + pointer.x * 0.13 * live)
      .multiply(M().makeRotationX((1 - up) * -0.7 + pointer.y * 0.09 * live));
    return move(p.x, p.y, p.z + 0.05 * Math.sin(t * 1.7) * live - 7.5 * (1 - up))
      .multiply(turn).multiply(TILT).multiply(M().makeScale(view.scale, view.scale, view.scale));
  }

  /** The loading key: it drops, bounces, fills with light and is pressed. */
  function loaderMatrix(t: number) {
    const drop = bounce(seg(t, -0.12, 1.2));
    const press = smooth(seg(t, 2.45, 0.22));
    const size = (view.portrait ? 0.85 : 1.12) * (1 - 0.16 * press);
    const spin = (1 - out3(seg(t, -0.1, 1.2))) * 1.5;
    const sway = 0.1 * Math.sin((t - 1.1) * 2.4) * seg(t, 1.1, 0.4) + 0.02 * Math.sin(t * 95) * seg(t, 2.1, 0.5);
    return move(CENTRE.x, CENTRE.y, CENTRE.z + 3.4 * (1 - drop) - 0.16 * press)
      .multiply(M().makeRotationX(rad(60))).multiply(M().makeRotationZ(-0.16 + sway)).multiply(M().makeRotationX(spin))
      .multiply(M().makeScale(size, size, size * (1 - 0.25 * press))).multiply(move(0, 0, -H / 2));
  }

  const pa = V(), pb = V(), sa = V(), sb = V(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
  function placeKey(k: Key, t: number, pointer: Point) {
    const { id, index: i } = k;
    const f = FLOAT[id];
    const [x, y] = SEATS[id];
    const away = f ? 1 - k.press : 0;
    const wob = f ? smooth(seg(t, 4, 1)) * away : 0;
    const o = f ? f.map((v) => v * away) : [0, 0, 0, 0, 0, 0];
    const dip = f ? Math.min(0, 1 - k.press) * 0.4 : -0.1 * k.press;
    const lean = (j: number) => rad(o[3 + j] * (1 - 0.6 * k.hover) + 4 * wob * Math.sin(t * 1.2 + i * 1.3 + j));
    const home = rigMatrix(t, true, pointer)
      .multiply(move(x + o[0] + 0.03 * Math.sin(t * 1.3 + i) * wob, y + o[1] + 0.05 * Math.sin(t * 1.6 + i * 2) * wob,
        0.16 + o[2] + 0.06 * Math.sin(t * 1.9 + i * 1.7) * wob + dip + 0.1 * k.hover * (1 - clamp(k.press))))
      .multiply(euler(lean(0), lean(1), lean(2)));
    let from: THREE.Matrix4, go: number;
    if (id === 'A') {
      from = loaderMatrix(Math.min(t, BOOM));
      go = out5(seg(t, BOOM, 1.35));
    } else {
      go = back(seg(t, BOOM + 0.03 + 0.03 * (i % 5), 1.2), 1.2);
      from = move(CENTRE.x, CENTRE.y + 0.6, CENTRE.z).multiply(M().makeRotationX(4 + i)).multiply(M().makeRotationZ(2 * i)).multiply(M().makeScale(0.02, 0.02, 0.02));
    }
    from.decompose(pa, qa, sa);
    home.decompose(pb, qb, sb);
    const kk = clamp(go);
    const burst = Math.sin(Math.PI * kk) * (1 - kk) * 0.55;
    const at = V(lerp(pa.x, pb.x, go) + (pb.x - pa.x) * burst, lerp(pa.y, pb.y, go) - 2.2 * burst, lerp(pa.z, pb.z, go) + (pb.z - pa.z) * burst);
    k.node.matrix.compose(at, qa.slerp(qb, kk), sa.lerp(sb, kk));
    k.node.visible = id === 'A' || t >= BOOM;
    if (k.still) k.still.uniforms.glow.value = Math.max(k.hover * 0.12, clamp(k.press) * 0.62) * (id === 'AskmyAI' ? 0.5 : 1);
    k.skin.userData.uSeat.value = seg(t, BOOM + 0.8, 0.5) * (f ? clamp(k.press) : 1);
    if (id !== 'A') {
      k.skin.userData.uFill.value = 2;
      k.skin.userData.uGain.value = Math.max(k.hover * 0.10, clamp(k.press) * 0.3) * (id === 'AskmyAI' ? 0.6 : 1);
    }
  }

  /** Fades from live light to baked light, then drops the live materials: they are far slower to draw. */
  let wearing = false;
  function wear(share: number) {
    mats.share.value = share;
    if (wearing === share >= 1) return;
    wearing = share >= 1;
    for (const w of wearers) w.mesh.material = wearing ? w.still : w.live;
  }

  const hidden = M().makeScale(0, 0, 0), dq = new THREE.Quaternion(), de = new THREE.Euler();
  function pose(t: number, dt: number, pointer: Point) {
    for (const k of allKeys()) { // a small spring gives each press its snap
      k.speed += ((k.wanted - k.press) * 420 - k.speed * 26) * dt;
      k.press += k.speed * dt;
      k.hover += ((k.over ? 1 : 0) - k.hover) * (1 - Math.exp(-dt * 12));
      placeKey(k, t, pointer);
    }
    const open = smooth(seg(t, BOOM, 0.9));
    const boom = t >= BOOM ? Math.exp(-5.5 * (t - BOOM)) : 0;
    const wake = smooth(seg(t, 0, 0.6));
    for (const [name, dim] of [['word', 0], ['hot', 0.42], ['cold', 0.55], ['face', 0.3]] as const) {
      lights[name].intensity = lights[name].userData.power * (dim * wake + (1 - dim) * open);
    }
    flash.intensity = 60 * boom;
    const a = keys.A!;
    const fade = smooth(seg(t, 3, 0.9));
    const lit = Math.max(a.hover * 0.10, clamp(a.press) * 0.3);
    a.skin.userData.uFill.value = fade < 1 ? -0.06 + 1.12 * smooth(seg(t, 1.05, 1.4)) : 2;
    a.skin.userData.uGain.value = Math.max(0.42 * (1 + 2 * smooth(seg(t, 2.4, 0.35))) * (1 - fade), lit * fade);

    if (!ready || !dust) return null;
    const burst = t >= BOOM;
    rig.visible = burst;
    rig.matrix.copy(rigMatrix(t, false, pointer));
    letters.forEach((l, i) => {
      const s = seg(t, 3.25 + i * 0.075, 0.8);
      l.visible = s > 0;
      l.position.set(LETTERS[i] * view.word, 2.6, view.wordZ + 5.2 * (1 - bounce(s)));
      l.scale.copy(l.userData.size as THREE.Vector3).multiplyScalar(view.word);
    });
    const d = burst ? out3(seg(t, BOOM, 1.13)) : 0;
    dust.mesh.visible = burst;
    const { mesh, bits } = dust;
    bits.forEach((b, i) => {
      const drift = 0.08 * Math.sin(t * 0.5 + b.late * 9);
      const at = V().lerpVectors(CENTRE, b.home, d).addScaledVector(b.out, drift * d);
      if (view.portrait) at.z += 1.2 * d;
      dq.setFromEuler(de.set(b.turn.x + t * 0.25, b.turn.y + t * 0.2, b.turn.z));
      mesh.setMatrixAt(i, d ? M().compose(at, dq, V(b.size, b.size, b.size)) : hidden);
    });
    mesh.instanceMatrix.needsUpdate = true;
    wear(smooth(seg(t, 4.1, 1.3)));
    camera.position.set(0, 0, 14 + 0.5 * (1 - smooth(seg(t, 2.8, 3.4))));
    return { open, boom };
  }
  camera.position.set(0, 0, 14.5);

  // ---------- Pointing at keys ----------
  const ray = new THREE.Raycaster(), spot = new THREE.Vector2();
  function keyAt(clientX: number, clientY: number): KeyId | null {
    const r = canvas.getBoundingClientRect();
    spot.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(spot, camera);
    return ray.intersectObjects(allKeys().map((k) => k.node), true)[0]?.object.userData.key ?? null;
  }

  let quality = 1;
  resize();
  rest.catch(() => {}); // reported by whoever uses it, after the wait below
  // The falling key is ready to be drawn before it starts to move.
  pose(1, 0, { x: 0, y: 0 });
  await Promise.all([renderer.compileAsync(scene, camera), soften.ready()]);
  if (!ready && !gone) { pose(1, 0, { x: 0, y: 0 }); rehearse(renderer, scene, camera); }
  return {
    keys, rest, resize, keyAt,
    get ready() { return ready; },
    draw(t: number, dt: number, pointer: Point) { 
      const glow = pose(t, dt, pointer);
      if (glow) lightWall(glow.open, glow.boom);
      renderer.render(scene, camera);
      soften();
    },
    dispose,
    setQuality(q: number) { quality = q; resize(); },
  };
}
