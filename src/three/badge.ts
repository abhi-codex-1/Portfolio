// The hanging badge in the About section. It is a small pendulum: gravity, a strap and your pointer.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { addArea, baked, createFragments, loadPicture, standard } from './shared';
import { createStage } from './stage';
import { clamp, seg } from '../lib/math';
import { play } from '../lib/sound';
import { settings } from '../lib/settings';
import { STACKED } from '../lib/layout';

const { degToRad: rad } = THREE.MathUtils;
const PIVOT = 1.62; // from the middle of the card up to its ring
const STRAP = 3.1;
const DEPTH = 1.6;
const SETTLED = 10; // seconds after which the badge hangs still

export async function createBadge(host: HTMLElement) {
  const [{ scene: model }, picture] = await Promise.all([
    new GLTFLoader().loadAsync(`${import.meta.env.BASE_URL}models/badge.glb`), loadPicture('badge'),
  ]);
  const stage = await createStage(host, { softTop: 0.35 }); // the strap hangs in from above
  const { canvas, scene, camera, world } = stage;
  const aim: [number, number, number] = [2.5, -1.6, -0.3];
  for (const light of [
    addArea(world, [6.6, -2.4, 1], [0.8, 5], 520, [1, 0.2, 0.05], aim),
    addArea(world, [-2.6, -3, 1], [0.8, 5], 430, [0.1, 0.34, 1], aim),
    addArea(world, [1, -8, 4.5], [4, 2], 210, [1, 0.93, 0.88], aim),
  ]) light.intensity = light.userData.power;

  const body = baked(picture), cap = baked(picture), well = baked(picture);
  const print: Record<string, THREE.Material> = { // the printed words are lit live
    creamt: standard([0.85, 0.8, 0.74], 0.5, 0, [1, 0.9, 0.8], 0.9),
    oran: standard([0.9, 0.14, 0.02], 0.5, 0, [1, 0.12, 0.01], 1.1),
    small: standard([0.7, 0.66, 0.6], 0.5, 0, [1, 0.7, 0.45], 0.8),
  };
  model.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const name = (o.material as THREE.Material).name.split('.')[0];
    o.material = o.name.startsWith('text') || !o.geometry.attributes.uv ? print[name] : name === 'hot' ? cap : name === 'lamp' ? well : body;
  });
  const card = new THREE.Group(), strap = new THREE.Group();
  for (const [group, name] of [[card, 'badge'], [strap, 'strapset']] as const) {
    const part = model.getObjectByName(name)!;
    part.position.y = -PIVOT; // so that it turns about the ring
    group.add(part);
    scene.add(group);
  }
  const key = card.getObjectByName('cap')!;

  // ---------- Floating fragments, as in the picture ----------
  const dust = createFragments(90, (rnd) => {
    const x = rnd(0.3, 5.2), y = rnd(-2.6, 2.7);
    const overCard = Math.abs(x - 2.55) < 1.4 && y < 1.5;
    return [x, y, overCard ? rnd(-1.5, 0.9) : rnd(-1.5, 3.4)];
  });
  scene.add(dust.group);

  // ---------- Layout ----------
  const home = new THREE.Vector2(); // where the ring rests
  let size = 1;
  function resize({ wide }: { wide: number }) {
    const beside = !matchMedia(STACKED).matches; // text on the left, badge on the right
    size = beside ? clamp(camera.aspect / 1.6) : 0.98;
    home.set(beside ? wide - 1.88 * size : 0, (beside ? -0.36 : -0.72) + PIVOT * size);
    world.position.x = home.x - 2.55;
    dust.group.position.x = home.x - 2.55;
    if (!dropped) at.set(home.x, home.y + 6);
  }

  // ---------- Movement ----------
  const at = new THREE.Vector2(), speed = new THREE.Vector2(), hold = new THREE.Vector2(), grab = new THREE.Vector2();
  let dropped = false, held = false, since = 0, roll = 0, rollSpeed = 0, yaw = 0, yawSpeed = 0, landed = false;

  function step(dt: number) {
    const lift = 6 * (1 - seg(since, 0, 0.55)) ** 2;
    const top = home.y + STRAP * size + lift;
    const dx = at.x - home.x, dy = at.y - top;
    const length = Math.hypot(dx, dy) || 1;
    const drag = held ? 0.9 : 1.9;
    let ax = -speed.x * drag, ay = -24 - speed.y * drag;
    const pull = length - STRAP * size;
    if (pull > 0) { // the strap only pulls when it is tight
      const along = (speed.x * dx + speed.y * dy) / length;
      const force = -pull * 520 - along * 22;
      ax += (dx / length) * force;
      ay += (dy / length) * force;
    }
    if (held) {
      ax += (hold.x - at.x) * 240 - speed.x * 22;
      ay += (hold.y - at.y) * 240 - speed.y * 22;
    }
    speed.x += ax * dt;
    speed.y += ay * dt;
    at.addScaledVector(speed, dt);
    const lean = Math.atan2(at.x - home.x, Math.max(0.4, top - at.y));
    rollSpeed += ((lean * 1.15 - roll) * 70 - rollSpeed * 8) * dt;
    roll += rollSpeed * dt;
    yawSpeed += (-yaw * 16 - yawSpeed * 3 + speed.x * 1.3) * dt;
    yaw += yawSpeed * dt;
    strap.rotation.z = lean;
  }

  function draw(dt: number, clock: number) {
    if (dropped) {
      since += dt;
      for (let i = 0; i < 4; i++) step(dt / 4);
    }
    // The A key arrives a moment after the badge and clicks into place.
    const fall = dropped ? seg(since, 0.95, 0.34) : 0;
    key.position.z = 3 * (1 - fall ** 2.2);
    key.visible = fall > 0;
    if (fall >= 1 && !landed && dropped) {
      landed = true;
      if (since < SETTLED) { speed.y -= 2.4; yawSpeed += 1.5; play('key'); }
    }
    const flash = landed ? Math.exp(-4 * (since - 1.29)) : 0;
    well.uniforms.glow.value = 0.6 * flash;
    cap.uniforms.glow.value = 0.55 * flash;
    body.uniforms.glow.value = 0.1 * flash;
    dust.draw(clock);

    const sway = Math.sin(clock * 0.9) * 0.07;
    card.position.set(at.x, at.y, DEPTH);
    card.rotation.set(0, rad(-19) + THREE.MathUtils.clamp(yaw, -0.8, 0.8) + sway, rad(6) + roll + Math.sin(clock * 1.3) * 0.012, 'YXZ');
    card.scale.setScalar(size);
    strap.position.copy(card.position);
    strap.rotation.y = rad(-14) + yaw * 0.4 + sway;
    strap.scale.setScalar(size);
  }

  // ---------- Dragging ----------
  const ray = new THREE.Raycaster(), spot = new THREE.Vector2(), plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -DEPTH), hit = new THREE.Vector3();
  function point(e: PointerEvent) {
    const r = canvas.getBoundingClientRect();
    ray.setFromCamera(spot.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), camera);
    ray.ray.intersectPlane(plane, hit);
  }
  const over = () => ray.intersectObject(card, true).length > 0;
  canvas.addEventListener('pointerdown', (e) => {
    point(e);
    if (!settings.motion || !over()) return;
    held = true;
    grab.set(hit.x - at.x, hit.y - at.y);
    hold.copy(at);
    canvas.setPointerCapture(e.pointerId);
    canvas.style.cursor = 'grabbing';
  });
  canvas.addEventListener('pointermove', (e) => {
    point(e);
    if (held) {
      hold.set(hit.x - grab.x, hit.y - grab.y);
      hold.clamp(new THREE.Vector2(home.x - 2.6, home.y - 1.1), new THREE.Vector2(home.x + 2, home.y + 1.6));
    } else if (e.pointerType !== 'touch') canvas.style.cursor = settings.motion && over() ? 'grab' : '';
  });
  const release = () => { held = false; canvas.style.cursor = ''; };
  for (const end of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) canvas.addEventListener(end, release);

  await stage.run({ resize: (reach) => resize(reach(DEPTH)), draw });

  return {
    start() {
      if (dropped) return;
      dropped = true;
      if (settings.motion) speed.set(0.9, 0);
      else { since = SETTLED; at.copy(home); } // already hanging, with its key in place
    },
    stop: stage.stop,
  };
}
