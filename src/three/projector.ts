// The projector in the Projects section. The P key switches it on, and its number keys choose the project.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DITHER, loadPicture, type Triple } from './shared';
import { createStage } from './stage';
import { clamp, seg } from '../lib/math';
import { play } from '../lib/sound';
import { settings } from '../lib/settings';
import { STACKED } from '../lib/layout';
import { FRAME, VIEW } from '../lib/projectorFrame';

const { degToRad: rad, clamp: limit } = THREE.MathUtils;
const LENS = new THREE.Vector3(1.592, 0.16, 0.6); // the whole projector turns about this point, so the beam can stay still
const SLIDE = 0.55, PRESS = 0.45, ON = 0.53, RELEASE = 0.6, SETTLED = 10;
const KEYS: { name: string; at: Triple }[] = [
  { name: 'key_1', at: [-0.86, -0.5, 0.775] },
  { name: 'key_2', at: [-0.39, -0.5, 0.775] },
  { name: 'key_3', at: [0.08, -0.5, 0.775] },
  { name: 'key_p', at: [-0.6, 0.27, 0.75] },
];
const P = 3;
// Parts of the baked texture that change their light: left, top, right, bottom.
type Spot = [number, number, number, number];
const DIGITS: Spot[] = [[0.8904, 0.5816, 0.9104, 0.6288], [0.7344, 0.0936, 0.7696, 0.1418], [0.5886, 0.0931, 0.6245, 0.1418]];
const HALOS: Spot[] = [[0.802, 0.5474, 0.8857, 0.6288], [0.4172, 0.1096, 0.5009, 0.1933], [0.259, 0.0818, 0.3427, 0.1654]];
const GLASS: Spot = [0.259, 0.174, 0.4125, 0.3236], POWER_LIGHT: Spot = [0.5191, 0.2017, 0.5384, 0.2546];

/** Baked light, in which each spot can be multiplied and added to on its own. */
function skin(map: THREE.Texture, spots: Spot[]) {
  const uniforms = {
    map: { value: map }, light: { value: 1 },
    spots: { value: spots.map((s) => new THREE.Vector4(...s)) },
    times: { value: spots.map(() => new THREE.Vector3(1, 1, 1)) },
    plus: { value: spots.map(() => new THREE.Vector3()) },
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: 'varying vec2 vAt; void main() { vAt = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform sampler2D map; uniform float light; varying vec2 vAt; ${DITHER}
      uniform vec4 spots[${spots.length}]; uniform vec3 times[${spots.length}], plus[${spots.length}];
      void main() {
        vec3 c = texture2D(map, vAt).rgb * light;
        for (int i = 0; i < ${spots.length}; i++) {
          vec2 inside = step(spots[i].xy, vAt) * step(vAt, spots[i].zw);
          c = mix(c, c * times[i] + plus[i], inside.x * inside.y);
        }
        gl_FragColor = vec4(soften(c), 1.0);
      }`,
  });
  return { material, uniforms };
}

interface Options {
  /** The beam: the part behind the projector and the part in front of it. */
  lights: SVGSVGElement[];
  /** What the page shows when the scene is ready. */
  now: () => { chosen: number; lit: boolean };
  /** The projector has switched on. */
  onLight: () => void;
  onChoose: (project: number) => void;
  onHover: (project: number | null) => void;
}

export async function createProjector(host: HTMLElement, { lights, now, onLight, onChoose, onHover }: Options) {
  const [{ scene: model }, picture] = await Promise.all([
    new GLTFLoader().loadAsync(`${import.meta.env.BASE_URL}models/projector.glb`), loadPicture('projector'),
  ]);
  const stage = await createStage(host);
  const { canvas, camera, signal } = stage;

  // Blender's own placement, inside a pivot at the middle of the lens.
  const pivot = new THREE.Group(), axes = new THREE.Group(), rig = new THREE.Group(), turn = new THREE.Group();
  axes.rotation.x = -Math.PI / 2;
  rig.position.set(-2.76, -1.6, -0.93);
  rig.rotation.set(rad(35), rad(-13), 0, 'ZYX');
  rig.scale.setScalar(0.87);
  turn.rotation.z = rad(-9);
  axes.add(rig.add(turn));
  axes.updateMatrixWorld(true);
  const home = turn.localToWorld(LENS.clone());
  axes.position.copy(home).negate();
  stage.scene.add(pivot.add(axes));

  const body = model.getObjectByName('body') as THREE.Mesh;
  const shell = skin(picture, [...HALOS, GLASS, POWER_LIGHT]);
  body.material = shell.material;
  turn.add(body);
  const keys = KEYS.map(({ name, at }, i) => {
    const mesh = model.getObjectByName(name) as THREE.Mesh;
    const wear = skin(picture, DIGITS[i] ? [DIGITS[i]] : [[2, 2, 2, 2]]);
    mesh.material = wear.material;
    mesh.position.set(...at);
    turn.add(mesh);
    return { mesh, uniforms: wear.uniforms, rest: at[2], z: 0, speed: 0, lit: 0 };
  });

  let { chosen } = now();
  let started = false, inView = false, begun = false, early = false, on = false, stacked = false;
  let since = 0, power = 0, worn = 0, dipped = -Infinity, tapped = -Infinity;
  let over: number | null = null, held: number | null = null;
  const nudge = { x: 0, speed: 0 }, aim = { x: 0, y: 0 }, look = { x: 0, y: 0 };

  function begin() {
    if (begun || !started || !inView) return;
    begun = true;
    early = !stacked && now().lit; // the picture could not wait for the projector
  }
  const shineOn = (opacity: string) => lights.forEach((light) => { light.style.opacity = opacity; });
  const sight = new IntersectionObserver(([e]) => { inView = e.intersectionRatio >= 0.5; begin(); }, { threshold: 0.5 });
  signal.addEventListener('abort', () => { sight.disconnect(); shineOn('0'); });

  function resize() {
    stacked = matchMedia(STACKED).matches;
    const scale = host.clientWidth / FRAME.width;
    camera.setViewOffset(VIEW.width * scale, VIEW.height * scale, FRAME.x * scale, FRAME.y * scale, host.clientWidth, host.clientHeight);
  }

  function switchOn(press: boolean) {
    on = true;
    if (press) { nudge.speed = 0.25; play('key'); }
    onLight();
  }

  function draw(dt: number, clock: number) {
    const time = performance.now(), still = !settings.motion;
    if (begun) since = still ? SETTLED : since + dt;
    if (begun && !on && since >= (early ? SLIDE : ON)) switchOn(!early && !still);

    const goal = on ? (!still && time - dipped < 80 ? 0.5 : 1) : 0;
    power = still ? goal : power + (goal - power) * (1 - Math.exp(-22 * dt));
    const shimmer = stacked ? 1 : 0.97 + 0.03 * Math.sin(clock * 0.7);
    const shine = 0.1 + 0.9 * (early ? 1 : power) * shimmer;
    if (Math.abs(power * shimmer - worn) > 0.004) shineOn((worn = power * shimmer).toFixed(3));
    shell.uniforms.times.value[3].setScalar(shine);
    shell.uniforms.times.value[4].setScalar(shine);

    const pressing = !early && !still && since >= PRESS && since < RELEASE;
    keys.forEach((key, i) => {
      const down = i === P ? pressing || held === P || time - tapped < 130 : i === chosen || i === held;
      const depth = down ? (i === P ? -0.1 : -0.075) : over === i && !still ? 0.02 : 0;
      for (let n = 0; n < 2; n++) {
        key.speed += ((depth - key.z) * 900 - key.speed * 42) * (dt / 2);
        key.z += key.speed * (dt / 2);
      }
      const follow = 1 - Math.exp(-20 * dt);
      key.mesh.position.z = key.rest + key.z;
      key.lit += ((i === chosen ? 1 : 0) - key.lit) * follow;
      key.uniforms.light.value += ((over === i ? 1.15 : 1) - key.uniforms.light.value) * follow;
      if (i === P) return;
      key.uniforms.times.value[0].set(1 + 0.25 * key.lit, 1 - 0.28 * key.lit, 1 - 0.52 * key.lit); // the digit turns orange
      shell.uniforms.plus.value[i].set(1, 0.64, 0.51).multiplyScalar(key.lit);
    });

    // Slides in from the left and straightens; then a slow sway, and a small turn towards the pointer.
    const slide = (1 - seg(since, 0, SLIDE)) ** 4, live = seg(since, 1, 0.8), ease = 1 - Math.exp(-4 * dt);
    const awake = !still && !stacked;
    look.x += ((awake ? aim.x : 0) - look.x) * ease;
    look.y += ((awake ? aim.y : 0) - look.y) * ease;
    for (let n = 0; n < 2; n++) {
      nudge.speed += (-nudge.x * 130 - nudge.speed * 13) * (dt / 2);
      nudge.x += nudge.speed * (dt / 2);
    }
    const yaw = (stacked ? 0.5 : 0.8) * live * Math.sin(clock * 0.5) + 2.5 * look.x;
    const pitch = (stacked ? 0 : 0.4) * live * Math.sin(clock * 0.37 + 1) + 1.5 * look.y;
    pivot.rotation.set(rad(limit(pitch, -2, 2)) + nudge.x, rad(limit(yaw, -3.5, 3.5) - 22 * slide), 0);
    pivot.position.set(home.x - 3.4 * slide, home.y, home.z);
    pivot.visible = begun;
  }

  const ray = new THREE.Raycaster(), spot = new THREE.Vector2();
  function keyAt(e: PointerEvent | MouseEvent) {
    const box = canvas.getBoundingClientRect();
    spot.set(((e.clientX - box.left) / box.width) * 2 - 1, 1 - ((e.clientY - box.top) / box.height) * 2);
    ray.setFromCamera(spot, camera);
    const [hit] = begun ? ray.intersectObjects(keys.map((k) => k.mesh)) : [];
    return hit ? keys.findIndex((k) => k.mesh === hit.object) : null;
  }
  function hover(i: number | null) {
    if (i === over) return;
    over = i;
    canvas.style.cursor = i === null ? '' : 'pointer';
    onHover(i === P ? null : i);
  }
  function dip() {
    const time = performance.now();
    if (time - dipped > 400) dipped = time;
  }

  canvas.addEventListener('pointermove', (e) => { if (e.pointerType !== 'touch') hover(keyAt(e)); }, { signal });
  canvas.addEventListener('pointerleave', () => hover(null), { signal });
  canvas.addEventListener('pointerdown', (e) => { if (e.button === 0) held = keyAt(e); }, { signal });
  for (const end of ['pointerup', 'pointercancel']) addEventListener(end, () => { held = null; }, { signal });
  canvas.addEventListener('click', (e) => {
    const i = keyAt(e);
    if (i === null) return;
    if (i !== P) return onChoose(i);
    tapped = performance.now();
    dip();
    play('key');
  }, { signal });
  addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    aim.x = clamp(e.clientX / innerWidth) * 2 - 1;
    aim.y = clamp(e.clientY / innerHeight) * 2 - 1;
  }, { signal });

  await stage.run({ resize, draw });
  if (!signal.aborted) sight.observe(host);

  return {
    start() { started = true; chosen = now().chosen; begin(); },
    /** Presses and lights a number key. */
    choose(i: number) {
      if (i === chosen) return;
      chosen = i;
      if (begun && !on) switchOn(false);
      else dip();
    },
    /** Lifts a number key while its button on the page is pointed at. */
    hover(i: number | null) { over = i; },
    stop: stage.stop,
  };
}

export type Projector = Awaited<ReturnType<typeof createProjector>>;
