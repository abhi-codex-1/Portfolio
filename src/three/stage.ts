// What every section scene shares: a transparent canvas, its size, its clock, its soft edges and a clean stop.
import * as THREE from 'three';
import { createSoftEdges, rehearse, texturesOf } from './shared';
import { orderOf, step } from '../lib/calm';
import { settings } from '../lib/settings';

const FAR = 14; // from the camera to the middle of the scene
const { degToRad: rad } = THREE.MathUtils;

interface Parts {
  /** Places things for a new canvas size. `reach` is half of what the camera sees at a depth. */
  resize: (reach: (depth: number) => { wide: number; tall: number }) => void;
  /** Runs before every frame. `clock` drives idle drifting and stands still while Motion is off. */
  draw: (dt: number, clock: number) => void;
  /** Tells that nothing moves, so that the last frame can stay. Only for a stage without soft edges, which follow the scrolling. */
  rests?: () => boolean;
}

interface Options {
  /** The longest fade at the top of the canvas, as a share of its height. */
  softTop?: number;
  /** False if the objects end inside the canvas: then its edges need no fade. */
  softEdges?: boolean;
}

/** Create this after the section's files have loaded, so that a failed download leaves nothing behind. */
export const createStage = (host: HTMLElement, options: Options = {}) => step(orderOf(host), () => build(host, options));

function build(host: HTMLElement, { softTop, softEdges = true }: Options) {
  const canvas = document.createElement('canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.debug.checkShaderErrors = import.meta.env.DEV; // the check makes the page wait for the graphics card
  renderer.toneMapping = THREE.CustomToneMapping;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(22.9, 1, 0.5, 60);
  camera.position.z = FAR;
  const world = new THREE.Group(); // Blender's axes, for the lights
  world.rotation.x = -Math.PI / 2;
  scene.add(world);

  const soften = softEdges ? createSoftEdges(host, renderer, softTop) : null;
  const cleanup = new AbortController();
  let parts: Parts | null = null;
  let frame = 0, last = 0, clock = 0, visible = false;

  function resize() {
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    parts?.resize((depth) => {
      const tall = Math.tan(rad(camera.fov / 2)) * (FAR - depth);
      return { tall, wide: tall * camera.aspect };
    });
    if (frame && visible) show(0); // at once: a resized canvas is empty
  }
  function show(dt: number) {
    parts?.draw(dt, clock);
    renderer.render(scene, camera);
    soften?.();
  }
  function tick(now: number) {
    frame = requestAnimationFrame(tick);
    const dt = Math.min(0.033, last ? (now - last) / 1000 : 0);
    last = now;
    if (!visible) return;
    if (parts?.rests?.()) return;
    if (settings.motion) clock += dt;
    show(dt);
  }
  const fit = new ResizeObserver(resize);
  const sight = new IntersectionObserver(([e]) => { visible = e.isIntersecting; }, { rootMargin: '-2px' });

  function stop() {
    cleanup.abort();
    cancelAnimationFrame(frame);
    fit.disconnect();
    sight.disconnect();
    renderer.dispose();
    renderer.forceContextLoss();
    canvas.remove();
  }

  return {
    canvas, scene, camera, world, stop,
    /** Ends when the scene stops: give it to addEventListener. */
    signal: cleanup.signal,
    async run(made: Parts) {
      parts = made;
      const order = orderOf(host);
      try {
        await step(order, () => { resize(); host.append(canvas); });
        let shaders: Promise<unknown> | undefined; // the graphics card prepares them while other pieces go on
        await step(order, () => { shaders = Promise.all([renderer.compileAsync(scene, camera), soften?.ready()]); });
        for (const map of texturesOf(scene)) await step(order, () => renderer.initTexture(map));
        await shaders;
        await step(order, () => { parts?.draw(0, clock); rehearse(renderer, scene, camera); soften?.rehearse(); });
        if (cleanup.signal.aborted) return;
        show(0);
        fit.observe(host);
        sight.observe(host);
        frame = requestAnimationFrame(tick);
      } catch (error) {
        stop();
        throw error;
      }
    },
  };
}
