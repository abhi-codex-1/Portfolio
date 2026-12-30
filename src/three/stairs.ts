// The staircase in the Education section: one step per year. The E key hops once from step one to step two and stays there.
import * as THREE from 'three';
import { createKeyObject, squash } from './keyObject';
import { clamp, lerp, ring, seg, smooth } from '../lib/math';

const { degToRad: rad } = THREE.MathUtils;
const START = new THREE.Vector3(0.73, 0.69, 1.13182), END = new THREE.Vector3(2.23, 0.69, 1.73182);
const CROUCH = 0.5, JUMP = 0.6, ACROSS = 0.7; // seconds
// The flight: up at SPEED, slowed by PULL. It passes 0.49 above the second step, then falls onto it.
const PULL = 14, RISE = END.z - START.z, SPEED = Math.sqrt(4 * PULL * (RISE + 0.49));
const TOP = JUMP + SPEED / (2 * PULL), LAND = TOP + Math.sqrt(0.49 / PULL);

export const createStairs = (host: HTMLElement) => createKeyObject(host, {
  name: 'education', at: [-1.98852, -2.6, -1.26255], turn: [29, 0, 12], size: 0.675, land: LAND,
  build({ solid, shadow }) {
    solid('stairs');
    shadow('shadow_floor');
    const one = shadow('shadow_one').opacity, two = shadow('shadow_two').opacity;
    const key = solid('key_e');
    key.rotation.set(rad(11), rad(-8), rad(-9));

    return (since) => {
      const landed = since >= LAND, t = Math.max(0, since - JUMP);
      const height = landed ? RISE : SPEED * t - PULL * t * t; // above the first step
      const across = landed ? 1 : smooth(seg(since, ACROSS, 0.34));
      key.position.set(lerp(START.x, END.x, across), START.y, START.z + height);
      // It crouches before the jump, and gives a little when it lands.
      squash(key, 0.03 * smooth(seg(since, CROUCH, 0.1)) * (1 - seg(since, JUMP, 0.06)) + ring(since - LAND, 0.096, 12, 16.6));
      one.value = since < TOP ? clamp(1 - height / 0.5) ** 2 : 0;
      two.value = since < TOP ? 0 : clamp(1 - (height - RISE) / 0.49) ** 2;
    };
  },
});
