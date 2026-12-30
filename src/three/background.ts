// The one wall behind the whole page. It stays still while the page scrolls, and each section brings its own
// picture. Where two sections meet there is a short, slightly darker fade: it shows that a new section begins, without a line.
import * as THREE from 'three';
import { DITHER, loadPicture } from './shared';
import { clamp, smooth } from '../lib/math';

/** One picture per section, in page order. A new section only needs a line here. `phone` picks the part shown on upright screens. */
const WALLS = [
  { id: 'home', picture: 'hero-backdrop', phone: 0.5 },
  { id: 'about', picture: 'about-backdrop', phone: 0.78 }, // the warm side, behind the badge
  { id: 'skills', picture: 'skills-backdrop', phone: 0.5 },
  { id: 'projects', picture: 'projects-backdrop', phone: 0.5 },
  { id: 'education', picture: 'education-backdrop', phone: 0.2 },
  { id: 'wins', picture: 'wins-backdrop', phone: 0.2 },
  { id: 'resume', picture: 'resume-backdrop', phone: 0.5 },
  { id: 'contact', picture: 'contact-backdrop', phone: 0.52 },
];

/** Half the height of the fade between two sections, as a share of the window. */
const FADE = 0.16;

// The opening animation lights the first wall: `open` fades it in, `boom` is the flash of the burst.
const intro = { open: 0, boom: 0 };
let refresh = () => {};
export function lightWall(open: number, boom: number) {
  if (boom < 0.001) boom = 0; // it fades for ever, but nobody can see that
  if (open === intro.open && boom === intro.boom) return;
  Object.assign(intro, { open, boom });
  refresh();
}

export function createBackground(host: HTMLElement) {
  const canvas = document.createElement('canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, depth: false });
  renderer.debug.checkShaderErrors = import.meta.env.DEV; // the check makes the page wait for the graphics card
  const scene = new THREE.Scene(), camera = new THREE.Camera();
  const blank = new THREE.Texture();
  const wall = () => ({ map: blank as THREE.Texture, fit: new THREE.Vector2(1, 1), shift: 0, open: 1, boom: 0, seen: 0 });
  const uniforms = { from: { value: wall() }, to: { value: wall() }, edge: { value: 1 } };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, uniforms,
    vertexShader: 'varying vec2 vAt; void main() { vAt = uv; gl_Position = vec4(position.xy, 1.0, 1.0); }',
    fragmentShader: `struct Wall { sampler2D map; vec2 fit; float shift, open, boom, seen; };
      uniform Wall from, to; uniform float edge; varying vec2 vAt; ${DITHER}
      const float FADE = ${FADE};
      vec3 paint(Wall w) {
        vec2 p = vAt - 0.5;
        vec3 c = texture2D(w.map, p * vec2(w.fit.x, -w.fit.y) + 0.5 + vec2(w.shift, 0.0)).rgb * w.open;
        float d = length(p * vec2(1.6, 1.0));
        c += vec3(0.052, 0.036, 0.080) * smoothstep(0.75, 0.0, d) * (1.0 - w.open);
        c += vec3(0.30, 0.150, 0.080) * smoothstep(0.95, 0.0, d) * w.boom;
        return mix(vec3(0.027, 0.020, 0.031), c, w.seen); // the page's own dark until the picture is here
      }
      void main() {
        float below = (edge - vAt.y) / FADE; // -1 to 1 across the fade
        vec3 c = mix(paint(from), paint(to), smoothstep(-1.0, 1.0, below));
        float dip = 1.0 - smoothstep(0.0, 1.0, abs(below));
        gl_FragColor = vec4(soften(c * (1.0 - 0.6 * dip)), 1.0);
      }`,
  }));
  mesh.frustumCulled = false;
  scene.add(mesh);

  let stopped = false, frame = 0, last = 0, drawn = '';
  const walls = WALLS.map((w) => ({ ...w, map: null as THREE.Texture | null, seen: 0 }));
  type Wall = (typeof walls)[number];

  function hang(slot: ReturnType<typeof wall>, w: Wall) {
    const a = canvas.width / canvas.height / (16 / 9); // like a CSS cover image
    slot.map = w.map ?? blank;
    slot.fit.set(Math.min(a, 1), Math.min(1 / a, 1));
    slot.shift = canvas.width < canvas.height ? (w.phone - 0.5) * (1 - a) : 0;
    slot.open = w === walls[0] ? intro.open : 1;
    slot.boom = w === walls[0] ? intro.boom : 0;
    slot.seen = smooth(w.seen);
  }

  function draw(now: number) {
    frame = 0;
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
    // The last section that has entered the window, and how much of the window it covers.
    let at = 0, cover = 0;
    walls.forEach((w, i) => {
      const top = i && document.getElementById(w.id)?.getBoundingClientRect().top;
      if (typeof top === 'number' && i && top < innerHeight) { at = i; cover = clamp(1 - top / host.clientHeight); }
    });
    const from = walls[Math.max(0, at - 1)], to = walls[at];
    let busy = false;
    for (const w of walls) if (w.map && w.seen < 1) { w.seen = clamp(w.seen + dt / 0.5); busy = true; }
    const state = [at, cover, from.seen, to.seen, cover < 1 || !at ? [intro.open, intro.boom] : '', canvas.width, canvas.height].join();
    if (state !== drawn) {
      drawn = state;
      hang(uniforms.from.value, from);
      hang(uniforms.to.value, to);
      uniforms.edge.value = at ? cover * (1 + 2 * FADE) - FADE : 1 + FADE; // it comes in from below the window and leaves over the top
      renderer.render(scene, camera);
    }
    last = busy ? now : 0;
    if (busy) ask();
  }
  const ask = () => { if (!stopped) frame ||= requestAnimationFrame(draw); };

  function resize() {
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(host.clientWidth, host.clientHeight, false);
    drawn = '';
    if (frame) cancelAnimationFrame(frame);
    draw(performance.now()); // at once: a resized canvas is empty
  }

  const cleanup = new AbortController();
  addEventListener('scroll', ask, { passive: true, signal: cleanup.signal });
  canvas.addEventListener('webglcontextrestored', () => { drawn = ''; ask(); }, { signal: cleanup.signal });
  const fit = new ResizeObserver(resize), flow = new ResizeObserver(ask);
  host.append(canvas);
  fit.observe(host);
  flow.observe(document.body); // sections move when text wraps differently
  refresh = ask;

  for (const w of walls) {
    loadPicture(w.picture, false).then((map) => {
      if (stopped) return map.dispose();
      renderer.initTexture(map); // now, not when its section scrolls in
      w.map = map;
      ask();
    }).catch((error) => console.error('A background picture could not load', error));
  }

  return {
    stop() {
      stopped = true;
      if (refresh === ask) refresh = () => {};
      cancelAnimationFrame(frame);
      cleanup.abort();
      fit.disconnect();
      flow.disconnect();
      for (const w of walls) w.map?.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
