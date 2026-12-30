// The W key in the Wins section. It is pressed once into its holder, and the two tails of the ribbon swing a little.
import { MathUtils } from 'three';
import { createKeyObject } from './keyObject';
import { ring, seg } from '../lib/math';

const { degToRad: rad } = MathUtils;
const PRESS = 0.5, LAND = 0.62, LEFT = 0.66, RIGHT = 0.7; // seconds
const DOWN = 0.35, UP = 0.14; // the pressed key, and how much higher it waits

export const createRibbon = (host: HTMLElement) => createKeyObject(host, {
  name: 'wins', at: [-0.8812, -1.6, 0.25177], turn: [51, 0, -7], size: 1.21, land: LAND,
  build({ solid, shadow }) {
    solid('holder');
    shadow('shadow_holder');
    const left = [solid('tail_left'), shadow('shadow_left').mesh], right = [solid('tail_right'), shadow('shadow_right').mesh];
    const key = solid('key_w');
    key.rotation.z = rad(-3);

    return (since) => {
      const height = since < LAND ? UP * (1 - seg(since, PRESS, LAND - PRESS) ** 2) : Math.max(0, ring(since - LAND, 0.05, 12, 16.6));
      key.position.z = DOWN + height;
      for (const part of left) part.rotation.z = -rad(ring(since - LEFT, 6.1, 6, 11)); // both swing outward first
      for (const part of right) part.rotation.z = rad(ring(since - RIGHT, 5.1, 6, 11));
    };
  },
});
