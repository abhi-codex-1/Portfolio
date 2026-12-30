// The Contact section: the C key on its cable, held just short of "Your team". The plug goes in while the email button is used.
// Three values move everything: `slide` brings the parts in, `swing` turns cable and plug about the point where the cable
// leaves the block, and `reach` is the plug's way from the open gap (0) into the socket (1). Numbers: design-source/motion/contact.md.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DITHER, baked, loadPicture, type Triple } from './shared';
import { cableGeometry, cableMaterial, measure, newKnots } from './cable';
import { createStage } from './stage';
import { orderOf, step } from '../lib/calm';
import { clamp, seg, smooth } from '../lib/math';
import { play } from '../lib/sound';
import { settings } from '../lib/settings';
import { STACKED } from '../lib/layout';

const { degToRad: rad } = THREE.MathUtils;
const POKE = 0.6, READY = 0.65, IDLE = 1.2, SETTLED = 10; // seconds of the arrival
const HOLD = 0.45; // seconds the plug stays in, so that the light reaches the key
const LIGHT = 0.35, FLASH = 0.3; // how long the light runs, and when the key answers
const TAP = 0.8; // seconds the plug stays after a tap

type Curve = [Triple, Triple, Triple, Triple];
/** Everything that differs between two arrangements of the parts. All places are in Blender's axes. */
interface Layout {
  /** The model and its texture; the cable's own texture has "-cable" added. */
  files: string;
  /** Shape of the finished picture, and the camera's angle that shows it. Its right edge stays on the right edge of the canvas. */
  aspect: number;
  fov: number;
  /** In stacked windows the canvas shows only a strip of the picture, which begins this far down. */
  strip: number;
  /** The plug in the socket: its back end, and its turn. */
  plugged: { at: Triple; turn: [number, number, number, number] };
  /** From the plug's back end to its tip, and how far the cable reaches into it. */
  plug: number;
  slack: number;
  /** How much further than its object a shadow moves. */
  shadowPace: number;
  /** Where the baked shadow of the resting plug ends in a straight cut, because the team block hides the rest. The fade in
   *  front of the cut is `fade` long, both as places in the texture. It is used only while the parts still move in. */
  cut: { at: [number, number]; fade: [number, number] };
  cable: { texture: [number, number]; plain: [number, number]; thick: [number, number]; rest: Curve; connected: Curve };
  /** Where the parts come from, and the swing: degrees at the start, when it is let go, its spring, and its idle size. */
  arrival: { team: number; block: number; swing: number; release: number; stiff: number; damp: number; idle: number };
}

const WIDE: Layout = {
  files: 'contact-wide',
  aspect: 16 / 9, fov: 22.9, strip: 320 / 810,
  plugged: { at: [2.71441, -2.09757, -0.639], turn: [0.28196, 0.64846, 0.64846, 0.28196] },
  plug: 1.6416,
  slack: 0.05,
  shadowPace: 1.41,
  cut: { at: [0.7755, 0], fade: [-0.06, 0] },
  cable: {
    texture: [512, 2048], plain: [0.42943, 0.42943], thick: [0.34, 0.098],
    rest: [[-2.13549, -1.42439, -0.75448], [-0.83549, -1.92439, -1.20448], [-0.45671, -2.39963, -1.00375], [0.93823, -2.19771, -0.64375]],
    connected: [[-2.13549, -1.42439, -0.75448], [-0.63549, -1.92439, -1.05448], [1.33258, -2.70826, -0.839], [2.75098, -2.06347, -0.639]],
  },
  arrival: { team: 1.9, block: -7.1, swing: 8, release: 0.3, stiff: 130, damp: 13, idle: 0.5 },
};
const PHONE: Layout = {
  files: 'contact-phone',
  aspect: 390 / 620, fov: 31.95, strip: 0,
  plugged: { at: [0.896, -1.96569, -1.84479], turn: [-0.66168, 0.66168, 0.24937, 0.24937] },
  plug: 1.2768,
  slack: 0.03,
  shadowPace: 1.47,
  cut: { at: [0, 0.2], fade: [0, -0.035] },
  cable: {
    texture: [320, 1536], plain: [0.56693, 0.43354], thick: [0.265, 0.076],
    rest: [[-0.16032, -1.40863, 2.25827], [0.88968, -1.85863, 2.30827], [1.00135, -2.57557, 0.99671], [0.88135, -2.06305, -0.28459]],
    connected: [[-0.16032, -1.40863, 2.25827], [1.08968, -1.95863, 2.10827], [1.116, -2.78969, -0.59879], [0.896, -1.94589, -1.86732]],
  },
  arrival: { team: 2.8, block: -3.8, swing: 14, release: 0.25, stiff: 70, damp: 9, idle: 0.8 },
};

/** Wears the left half of a baked texture, and by `open` the right half: the same light with the plug in the socket. */
const bakedTwice = (map: THREE.Texture) => new THREE.ShaderMaterial({
  uniforms: { map: { value: map }, open: { value: 0 }, light: { value: 1 } },
  vertexShader: 'varying vec2 vAt; void main() { vAt = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform sampler2D map; uniform float open, light; varying vec2 vAt; ${DITHER}
    void main() {
      vec3 c = mix(texture2D(map, vAt).rgb, texture2D(map, vAt + vec2(0.5, 0.0)).rgb, open) * light;
      gl_FragColor = vec4(soften(c), 1.0);
    }`,
});

/** A baked shadow. Its grey is how dark it is, times `opacity`. `soft` turns on the fade in front of the cut. */
const shade = (map: THREE.Texture, { at, fade }: Layout['cut']) => {
  const length = fade[0] ** 2 + fade[1] ** 2;
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { map: { value: map }, opacity: { value: 1 }, soft: { value: 0 }, cut: { value: new THREE.Vector4(...at, fade[0] / length, fade[1] / length) } },
    vertexShader: 'varying vec2 vAt; void main() { vAt = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform sampler2D map; uniform float opacity, soft; uniform vec4 cut; varying vec2 vAt;
      void main() {
        float inside = smoothstep(0.0, 1.0, dot(vAt - cut.xy, cut.zw));
        gl_FragColor = vec4(vec3(10.0, 2.0, 9.0) / 255.0, texture2D(map, vAt).r * opacity * mix(1.0, inside, soft));
      }`,
  });
};

/** The plug's way, and the cable that follows it. */
function route(plug: THREE.Object3D, { plugged, plug: length, slack, cable }: Layout) {
  const turn0 = plug.quaternion.clone(), turn1 = new THREE.Quaternion(...plugged.turn), back = turn0.clone().invert();
  const from = plug.position.clone(), to = new THREE.Vector3(...plugged.at);
  const ahead = new THREE.Vector3(0, 0, 1).applyQuaternion(turn1);
  const tip = to.clone().addScaledVector(ahead, length);
  const side = tip.clone().sub(from).addScaledVector(new THREE.Vector3(0, 0, 1).applyQuaternion(turn0), -length);
  const along = side.dot(ahead);
  side.addScaledVector(ahead, -along);

  const [rest, connected] = [cable.rest, cable.connected].map((curve) => curve.map((p) => new THREE.Vector3(...p)));
  const coil = (line: THREE.Vector3[], knots: Float32Array) => measure(line, knots) - cable.plain[0] - cable.plain[1];
  const short = coil(rest, newKnots()), long = coil(connected, newKnots());
  // Point 3 as seen from the plug's back end, before it turns with the plug.
  const bend0 = rest[2].clone().sub(from), bend1 = connected[2].clone().sub(to).applyQuaternion(turn0.clone().multiply(turn1.clone().invert()));
  const line = rest.map((p) => p.clone()), axis = new THREE.Vector3(), turned = new THREE.Quaternion();

  return {
    line,
    /** Moves plug and line, fills `knots`, and returns the line's length and how far the coil is open. */
    follow(reach: number, near: number, knots: Float32Array) {
      plug.quaternion.slerpQuaternions(turn0, turn1, near);
      axis.set(0, 0, 1).applyQuaternion(plug.quaternion);
      plug.position.copy(tip).addScaledVector(ahead, -along * (1 - reach)).addScaledVector(side, near - 1).addScaledVector(axis, -length);
      line[1].lerpVectors(rest[1], connected[1], clamp(reach));
      line[2].lerpVectors(bend0, bend1, clamp(reach)).applyQuaternion(turned.multiplyQuaternions(plug.quaternion, back)).add(plug.position);
      line[3].copy(plug.position).addScaledVector(axis, slack);
      const now = coil(line, knots);
      return { total: now + cable.plain[0] + cable.plain[1], open: clamp((now - short) / (long - short)) };
    },
  };
}

interface Options {
  /** The link that the plug answers to. The scene only listens to it. */
  button: HTMLElement;
  /** The arrangement for phones, with its own files. */
  phone: boolean;
  /** Whether the parts have moved in already, before the window changed its layout. They do that once per visit. */
  arrived: { current: boolean };
}

export async function createPlug(host: HTMLElement, { button, phone, arrived }: Options) {
  const layout = phone ? PHONE : WIDE;
  const { files, aspect, cable, arrival, shadowPace } = layout;
  const [{ scene: model }, picture, wire] = await Promise.all([
    new GLTFLoader().loadAsync(`${import.meta.env.BASE_URL}models/${files}.glb`), loadPicture(files), loadPicture(`${files}-cable`),
  ]);
  const shape = await step(orderOf(host), () => cableGeometry(...cable.texture));
  const stage = await createStage(host, { softEdges: false });
  const { canvas, camera, world, signal } = stage;
  camera.fov = layout.fov;

  function take<M extends THREE.Material>(name: string, parent: THREE.Object3D, skin: M) {
    const mesh = model.getObjectByName(name) as THREE.Mesh;
    mesh.material = skin;
    parent.add(mesh);
    return { mesh, skin, home: mesh.position.clone() };
  }
  const outlet = new THREE.Vector3(...cable.rest[0]);
  const all = new THREE.Group(), left = new THREE.Group(), right = new THREE.Group(), hanging = new THREE.Group(), inner = new THREE.Group();
  hanging.position.copy(outlet);
  inner.position.copy(outlet).negate();
  world.add(all.add(left.add(hanging.add(inner)), right));

  take('block', left, baked(picture));
  const key = take('key', left, baked(picture)), keyAxis = new THREE.Vector3(0, 0, 1).applyQuaternion(key.mesh.quaternion);
  const plug = take('plug', inner, bakedTwice(picture));
  const team = take('team', right, bakedTwice(picture)), rim = take('rim', right, bakedTwice(picture));
  const shadow = (name: string) => take(name, all, shade(picture, layout.cut));
  const blockShadow = shadow('shadow_block'), teamShadow = shadow('shadow_team');
  const cableShadow = shadow('shadow_cable'), pluggedShadow = shadow('shadow_cable_in');

  const path = route(plug.mesh, layout);
  const cord = new THREE.Mesh(shape, cableMaterial({ map: wire, line: path.line, plain: cable.plain, thick: cable.thick }));
  const { uniforms } = cord.material;
  cord.frustumCulled = false; // its real shape exists only on the graphics card
  inner.add(cord);

  let started = false, visible = false, half = false, begun = false, rested = false;
  let since = 0, idle = 0, placed = NaN;
  const swing = { x: arrival.swing, speed: 0 }, reach = { x: 0, speed: 0 }, press = { x: 0, speed: 0 };
  // Who asks for the plug: the mouse, the keyboard, or a tap for a while.
  let hovered = false, focused = false, tapped = 0;
  let inside = false, landed = Infinity, lit = Infinity; // seconds since the plug went in, and since the light started
  let over = false, held = false, dipped = 0, clicked = -Infinity;

  function begin() {
    if (begun || !started || !half) return;
    begun = true;
    if (arrived.current) { since = SETTLED; swing.x = 0; }
    arrived.current = true;
  }
  /** Nobody asks for the plug any more, and everything is back at rest. */
  function letGo() {
    hovered = focused = held = inside = false;
    tapped = dipped = reach.x = reach.speed = press.x = press.speed = 0;
    landed = lit = Infinity;
    rim.skin.uniforms.light.value = key.skin.uniforms.light.value = 1;
    key.skin.uniforms.glow.value = 0;
  }
  const sight = new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    half = e.intersectionRatio >= 0.5;
    if (!visible) { letGo(); point(false); }
    begin();
  }, { threshold: [0, 0.5] });
  signal.addEventListener('abort', () => sight.disconnect());

  function spring(s: { x: number; speed: number }, goal: number, stiff: number, damp: number, dt: number, stop = Infinity) {
    for (let n = 0; n < 2; n++) {
      s.speed += ((goal - s.x) * stiff - s.speed * damp) * (dt / 2);
      s.x += s.speed * (dt / 2);
      if (s.x >= stop) { s.x = stop; s.speed = 0; }
    }
  }
  function land() {
    inside = true;
    landed = lit = 0;
    const time = performance.now();
    if (time - clicked < 400) return;
    clicked = time;
    play('key', 0.5);
  }

  function move(dt: number) {
    const before = since;
    if (begun) since += dt;
    if (before < POKE && since >= POKE) reach.speed += 2.2;
    if (since >= arrival.release) spring(swing, 0, arrival.stiff, arrival.damp, dt);
    if (since >= IDLE) idle = Math.min(1, idle + dt / 0.8);

    landed += dt;
    lit += dt;
    const wanted = since >= READY && (hovered || focused || tapped > 0 || landed < HOLD);
    if (since >= READY) tapped = Math.max(0, tapped - dt);
    if (!wanted) { inside = false; landed = Infinity; }
    spring(reach, wanted ? 1 : 0, wanted ? 300 : 130, wanted ? 20 : 18, dt, 1);
    if (wanted && !inside && reach.x === 1) land();

    dipped = Math.max(0, dipped - dt);
    spring(press, held || dipped ? -0.08 : over ? 0.02 : 0, 900, 42, dt);

    const [light, glow, pace] = lit >= FLASH && lit < HOLD ? [1.18, 0.25, 20] : inside && landed >= HOLD ? [1.08, 0.1, 4] : [1, 0, 8];
    const follow = (u: THREE.IUniform<number>, goal: number, rate: number) => { u.value += (goal - u.value) * (1 - Math.exp(-rate * dt)); };
    follow(key.skin.uniforms.light, over ? Math.max(light, 1.06) : light, over ? Math.max(pace, 20) : pace);
    follow(key.skin.uniforms.glow, glow, pace);
    follow(rim.skin.uniforms.light as THREE.IUniform<number>, inside ? 1.35 : 1, inside ? 20 : 8);
  }

  function draw(dt: number, clock: number) {
    rested = !settings.motion;
    if (!rested) move(dt);
    else if (since !== SETTLED || reach.x || press.x || idle || over) { // the finished picture, at once
      begun = arrived.current = true;
      since = SETTLED;
      idle = swing.x = swing.speed = 0;
      letGo();
      point(false);
    }

    all.visible = begun;
    const near = smooth(clamp(reach.x / 0.4)), plugged = clamp(reach.x);
    if (reach.x !== placed) {
      placed = reach.x;
      const { total, open } = path.follow(reach.x, near, uniforms.knots.value);
      uniforms.total.value = total;
      uniforms.open.value = open;
      for (const { skin } of [plug, team, rim]) skin.uniforms.open.value = plugged;
      cableShadow.skin.uniforms.opacity.value = 1 - plugged;
      pluggedShadow.skin.uniforms.opacity.value = plugged;
    }
    uniforms.bright.value = lit < LIGHT ? 0.8 : 0;
    uniforms.pulse.value = -0.4 + (uniforms.total.value + 0.8) * Math.min(1, lit / LIGHT); // in and out beyond the ends of the cable

    left.position.x = arrival.block * (1 - seg(since, 0, 0.65)) ** 4;
    right.position.x = arrival.team * (1 - seg(since, 0, 0.45)) ** 4;
    hanging.rotation.y = rad((swing.x + arrival.idle * idle * Math.sin(clock * 0.8)) * (1 - near));
    key.mesh.position.copy(key.home).addScaledVector(keyAxis, press.x);
    blockShadow.mesh.position.x = blockShadow.home.x + shadowPace * left.position.x;
    teamShadow.mesh.position.x = teamShadow.home.x + shadowPace * right.position.x;
    // Until the team block covers it, the cut end of the shadow is faded.
    cableShadow.skin.uniforms.soft.value = clamp(Math.max(-left.position.x * 10, right.position.x * 10, (Math.abs(swing.x) - 1) / 4));
    for (const { mesh, home } of [cableShadow, pluggedShadow]) {
      mesh.position.x = home.x + shadowPace * left.position.x;
      mesh.rotation.y = hanging.rotation.y;
    }
  }

  // The canvas may be wider than the picture, so that the block can come in from the edge of the window.
  function resize() {
    const w = host.clientWidth, h = host.clientHeight;
    const strip = matchMedia(STACKED).matches, full = strip ? w : h * aspect;
    camera.setViewOffset(full, full / aspect, full - w, strip ? layout.strip * full / aspect : 0, w, h);
  }

  /** Somebody pressed while the plug is in: the light runs once more. */
  function again() { if (inside && lit > 0.5) lit = 0; }

  const ray = new THREE.Raycaster(), spot = new THREE.Vector2();
  function onKey(e: MouseEvent) {
    if (!begun || !settings.motion) return false;
    const box = canvas.getBoundingClientRect();
    spot.set(((e.clientX - box.left) / box.width) * 2 - 1, 1 - ((e.clientY - box.top) / box.height) * 2);
    ray.setFromCamera(spot, camera);
    return ray.intersectObject(key.mesh).length > 0;
  }
  function point(at: boolean) {
    if (at === over) return;
    over = at;
    canvas.style.cursor = at ? 'pointer' : '';
  }
  canvas.addEventListener('pointermove', (e) => { if (e.pointerType !== 'touch') point(onKey(e)); }, { signal });
  canvas.addEventListener('pointerleave', () => point(false), { signal });
  canvas.addEventListener('pointerdown', (e) => { held = e.button === 0 && onKey(e); }, { signal });
  for (const end of ['pointerup', 'pointercancel']) addEventListener(end, () => { held = false; }, { signal });
  canvas.addEventListener('click', (e) => {
    if (!onKey(e)) return;
    tapped = TAP;
    dipped = 0.1; // seen even when the click was very short
    play('key');
    again();
  }, { signal });

  const touch = (e: PointerEvent) => e.pointerType === 'touch';
  button.addEventListener('pointerenter', (e) => { if (!touch(e)) hovered = true; }, { signal });
  button.addEventListener('pointerleave', (e) => { if (!touch(e)) hovered = false; }, { signal });
  button.addEventListener('pointerdown', (e) => { if (touch(e) && begun && visible) tapped = Infinity; }, { signal });
  button.addEventListener('pointerup', (e) => { if (touch(e) && tapped) tapped = TAP; }, { signal });
  button.addEventListener('pointercancel', () => { tapped = 0; }, { signal }); // the finger was scrolling
  button.addEventListener('focus', () => { focused = button.matches(':focus-visible'); }, { signal });
  button.addEventListener('blur', () => { focused = false; }, { signal });
  button.addEventListener('click', again, { signal });

  await stage.run({ resize, draw, rests: () => (settings.motion ? !begun : rested) });
  if (!signal.aborted) sight.observe(host);

  return {
    start() {
      started = true;
      // The button may be in use already.
      hovered ||= matchMedia('(hover: hover)').matches && button.matches(':hover');
      focused ||= button.matches(':focus-visible');
      begin();
    },
    stop: stage.stop,
  };
}
