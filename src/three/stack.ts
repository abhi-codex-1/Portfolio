// The opened key in the Skills section. Four layers start as one closed key, then spring apart.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { addArea, baked, createFragments, loadPicture } from './shared';
import { createStage } from './stage';
import { clamp, lerp, seg, smooth } from '../lib/math';
import { play } from '../lib/sound';
import { settings } from '../lib/settings';
import { STACKED } from '../lib/layout';
import type { SkillPart } from '../data/profile';

const { degToRad: rad } = THREE.MathUtils;
const DEPTH = 1.6;
// Height of each layer: closed, and opened as in the design.
const LAYERS: Record<SkillPart, { closed: number; open: number; delay: number }> = {
  cap: { closed: 0.5, open: 1.52, delay: 0 },
  spring: { closed: 0.18, open: 0.44, delay: 0.07 },
  housing: { closed: -0.14, open: -0.62, delay: 0.14 },
  board: { closed: -0.42, open: -1.66, delay: 0.21 },
};
const PRESS = 0.75, OPEN = 1.0;

export async function createStack(host: HTMLElement) {
  const [{ scene: model }, picture] = await Promise.all([
    new GLTFLoader().loadAsync(`${import.meta.env.BASE_URL}models/stack.glb`), loadPicture('stack'),
  ]);
  const stage = await createStage(host);
  const { scene, world } = stage;
  for (const light of [
    addArea(world, [5, -2.6, 0.8], [0.8, 5.5], 430, [1, 0.17, 0.035], [0.1, -1.6, 0]),
    addArea(world, [-4.8, -2.4, 0.6], [0.8, 5.5], 470, [0.1, 0.34, 1], [0.1, -1.6, 0]),
  ]) light.intensity = light.userData.power;

  const rig = new THREE.Group(), turn = new THREE.Group();
  rig.position.z = DEPTH;
  rig.add(turn);
  scene.add(rig);
  const layers = (Object.keys(LAYERS) as SkillPart[]).map((part) => {
    const mesh = model.getObjectByName(part) as THREE.Mesh;
    const skin = baked(picture);
    mesh.material = skin;
    turn.add(mesh);
    return { part, mesh, skin, y: LAYERS[part].closed, speed: 0, lit: 0 };
  });
  const dust = createFragments(46, (rnd) => {
    const x = rnd(-1.5, 1.6), y = rnd(-2.1, 2.6); // around the key only, clear of the words on both sides
    return [x, y, Math.abs(x) < 1.3 ? rnd(-2, -0.4) : rnd(-1.5, 2)];
  }, 41);
  scene.add(dust.group);

  let begun = false, since = 0, picked: SkillPart | null = null, opened = false;
  const aim = { x: 0, y: 0 }, look = { x: 0, y: 0 };

  function resize({ wide, tall }: { wide: number; tall: number }) {
    const aspect = wide / tall, upright = matchMedia(STACKED).matches;
    rig.position.x = upright ? 0 : wide * 0.06; // the words sit on both sides
    rig.position.y = -0.05;
    dust.group.position.x = rig.position.x;
    rig.scale.setScalar(upright ? clamp(aspect / 0.9) * 0.96 : clamp(aspect / 1.62));
  }

  function draw(dt: number, clock: number) {
    if (begun) since += dt;
    const ease = 1 - Math.exp(-dt * 4);
    look.x += (aim.x - look.x) * ease;
    look.y += (aim.y - look.y) * ease;
    const press = smooth(seg(since, PRESS, 0.14)) * (1 - seg(since, OPEN, 0.12));
    if (!opened && since >= OPEN) { opened = true; play('key'); }
    const live = seg(since, OPEN + 0.8, 1);

    for (const layer of layers) {
      const { closed, open, delay } = LAYERS[layer.part];
      const goal = since >= OPEN + delay ? open + 0.035 * live * Math.sin(clock * 1.1 + open * 2) : closed - (layer.part === 'cap' ? 0.2 * press : 0);
      for (let i = 0; i < 2; i++) { // a spring, so that each layer settles with a little bounce
        layer.speed += ((goal - layer.y) * 130 - layer.speed * 13) * (dt / 2);
        layer.y += layer.speed * (dt / 2);
      }
      layer.lit += ((picked === layer.part ? 1 : 0) - layer.lit) * (1 - Math.exp(-dt * 9));
      const others = picked && picked !== layer.part ? 1 : 0;
      layer.mesh.position.set(0.0, -0.16 * layer.lit, layer.y);
      layer.mesh.scale.setScalar(1 + 0.06 * layer.lit);
      const light = layer.skin.uniforms.light;
      light.value = lerp(light.value, others ? 0.45 : 1 + 0.12 * layer.lit, 1 - Math.exp(-dt * 8));
      layer.skin.uniforms.glow.value = 0.1 * layer.lit;
    }
    // Blender's tilt and turn, then a slow sway and the pointer.
    const arrive = 1 - smooth(seg(since, 0, 0.8));
    rig.rotation.set(rad(27 - 90) + look.y * 0.06, 0, 0);
    turn.rotation.z = rad(-21) + 0.09 * Math.sin(clock * 0.5) + look.x * 0.16 - arrive * 2.2;
    turn.position.z = -arrive * 3.4;
    turn.visible = begun;
    dust.draw(clock);
  }

  addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch' || !settings.motion) return;
    aim.x = (e.clientX / innerWidth) * 2 - 1;
    aim.y = (e.clientY / innerHeight) * 2 - 1;
  }, { signal: stage.signal });
  await stage.run({ resize: (reach) => resize(reach(DEPTH)), draw });

  return {
    start() {
      if (begun) return;
      begun = true;
      if (settings.motion) return;
      since = 10; // already open
      opened = true;
      for (const layer of layers) layer.y = LAYERS[layer.part].open;
    },
    /** Lights one layer and dims the others. */
    pick(part: SkillPart | null) { picked = part; },
    stop: stage.stop,
  };
}
