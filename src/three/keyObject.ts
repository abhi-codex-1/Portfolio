// The small objects of Education, Wins and Resume: a baked model in a 4:3 frame, whose key moves once when it is seen and then rests.
// All of them share one renderer, so the graphics card has one set of shaders and one drawing surface for them. Each finished
// frame is copied to a plain canvas in its section. Nothing is drawn while an object rests.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { baked, loadPicture, rehearse, type Triple } from './shared';
import { orderOf, step } from '../lib/calm';
import { seg } from '../lib/math';
import { play } from '../lib/sound';
import { settings } from '../lib/settings';

const { degToRad: rad } = THREE.MathUtils;
const LATE = 3; // seconds after the words: too late to move
const CALM = 1.1; // seconds after the landing until everything is still

export interface Pieces {
  /** Blender's own placement. Everything stands in it. */
  rig: THREE.Group;
  /** Takes a part of the model, in its baked light. */
  solid: (name: string) => THREE.Mesh;
  /** Takes a baked shadow. Its grey is how dark it is, times `opacity`. */
  shadow: (name: string) => { mesh: THREE.Mesh; opacity: THREE.IUniform<number> };
}

interface Options {
  /** The name of the model and of its texture. */
  name: string;
  /** The rig: its place, its turn in degrees, and its size. */
  at: Triple;
  turn: Triple;
  size: number;
  /** When the key lands, with a click. All times are in seconds after the object is seen. */
  land: number;
  /** When the object fades in. Without it, it stands there from the start. */
  appear?: number;
  /** Sets up the parts and returns what places them at a time. */
  build: (pieces: Pieces) => (since: number) => void;
}

let shared: THREE.WebGLRenderer | null = null;
let users = 0;
function borrow() {
  if (!shared) {
    shared = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    shared.debug.checkShaderErrors = import.meta.env.DEV; // the check makes the page wait for the graphics card
  }
  users++;
  return shared;
}
function giveBack() {
  if (--users) return;
  shared?.dispose();
  shared?.forceContextLoss();
  shared = null;
}

export async function createKeyObject(host: HTMLElement, { name, at, turn, size, land, appear, build }: Options) {
  const [{ scene: model }, picture] = await Promise.all([
    new GLTFLoader().loadAsync(`${import.meta.env.BASE_URL}models/${name}.glb`), loadPicture(name),
  ]);
  const order = orderOf(host), still = land + CALM;
  const renderer = await step(order, borrow);

  const canvas = document.createElement('canvas');
  const paper = canvas.getContext('2d')!;
  const scene = new THREE.Scene(), world = new THREE.Group(), rig = new THREE.Group();
  const camera = new THREE.PerspectiveCamera(18.865, 1, 0.5, 60);
  camera.position.z = 14;
  world.rotation.x = -Math.PI / 2; // Blender's axes
  rig.position.set(...at);
  rig.rotation.set(rad(turn[0]), rad(turn[1]), rad(turn[2]));
  rig.scale.setScalar(size);
  scene.add(world.add(rig));
  function take(part: string, material: THREE.Material) {
    const mesh = model.getObjectByName(part) as THREE.Mesh;
    mesh.material = material;
    rig.add(mesh);
    return mesh;
  }
  const place = build({
    rig,
    solid: (part) => take(part, baked(picture)),
    shadow(part) {
      const material = shade(picture);
      return { mesh: take(part, material), opacity: material.uniforms.opacity };
    },
  });

  let started = false, half = false, visible = false, landed = false, stopped = false;
  let since = 0, frame = 0, last = 0;

  /** Makes the renderer and the canvas as large as the frame on the page. */
  function fit() {
    const ratio = Math.min(devicePixelRatio, 2), w = Math.round(host.clientWidth * ratio), h = Math.round(host.clientHeight * ratio);
    if (!w || !h) return false;
    if (canvas.width !== w || canvas.height !== h) Object.assign(canvas, { width: w, height: h });
    const surface = renderer.domElement;
    if (surface.width !== w || surface.height !== h) renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    return true;
  }
  function draw() {
    if (!landed && since >= land) {
      landed = true;
      if (since < still) play('key', 0.5);
    }
    place(since);
    if (appear !== undefined) canvas.style.opacity = String(1 - (1 - seg(since, appear, 0.2)) ** 2);
    if (!fit()) return;
    renderer.render(scene, camera);
    paper.clearRect(0, 0, canvas.width, canvas.height);
    paper.drawImage(renderer.domElement, 0, 0); // at once: the next object draws over it
  }
  function tick(now: number) {
    since = settings.motion ? since + Math.min(0.033, last ? (now - last) / 1000 : 0) : Infinity;
    last = now;
    draw();
    frame = 0;
    move();
  }
  /** Goes on with the movement, if there is any left and somebody can see it. */
  function move() {
    if (frame || !started || !visible || since >= still || !(half || since)) return;
    frame = requestAnimationFrame(tick);
  }

  const sight = new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    half = e.intersectionRatio >= 0.5;
    if (!visible) { cancelAnimationFrame(frame); frame = last = 0; }
    move();
  }, { threshold: [0, 0.5] });
  const room = new ResizeObserver(() => { if (host.clientWidth && Math.round(host.clientWidth * Math.min(devicePixelRatio, 2)) !== canvas.width) draw(); });

  function stop() {
    if (stopped) return;
    stopped = true;
    cancelAnimationFrame(frame);
    sight.disconnect();
    room.disconnect();
    scene.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      o.geometry.dispose();
      (o.material as THREE.Material).dispose();
    });
    picture.dispose();
    canvas.remove();
    giveBack();
  }

  try {
    let shaders: Promise<unknown> | undefined; // the graphics card prepares them while other pieces go on
    await step(order, () => { shaders = renderer.compileAsync(scene, camera); });
    await step(order, () => renderer.initTexture(picture));
    await shaders;
    await step(order, () => { fit(); rehearse(renderer, scene, camera); });
    await step(order, () => { draw(); host.append(canvas); });
  } catch (error) {
    stop();
    throw error;
  }
  sight.observe(host);
  room.observe(host);

  return {
    /** `waited` is how long the words have been there without the object, in seconds. */
    start(waited = 0) {
      started = true;
      const late = waited > LATE;
      if (late || !settings.motion) { since = Infinity; draw(); }
      if (waited && settings.motion && (late || appear === undefined)) canvas.animate({ opacity: [0, 1] }, { duration: 300, easing: 'ease-out' });
      move();
    },
    stop,
  };
}

function shade(map: THREE.Texture) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { map: { value: map }, opacity: { value: 1 } },
    vertexShader: 'varying vec2 vAt; void main() { vAt = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform sampler2D map; uniform float opacity; varying vec2 vAt; void main() { gl_FragColor = vec4(0.0, 0.0, 0.0, texture2D(map, vAt).r * opacity); }',
  });
}

/** Presses a key a little flat, about its foot. */
export function squash(key: THREE.Object3D, by: number) { key.scale.set(1 + by / 2, 1 + by / 2, 1 - by); }
