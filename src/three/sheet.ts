// The small sheet in the Resume section. The R key lands on its corner, and the free corner nods.
import * as THREE from 'three';
import { createKeyObject, squash } from './keyObject';
import { clamp, ring } from '../lib/math';

const { degToRad: rad } = THREE.MathUtils;
const FOOT = new THREE.Vector3(0.54, -0.765, 0); // where R stands on the sheet
const AXIS = new THREE.Vector3(-0.79855, -0.60192, 0).normalize(); // the sheet turns about this line through FOOT
const APPEAR = 0.3, FALL = 0.45, DROP = 0.5, PULL = 14, LAND = FALL + Math.sqrt(DROP / PULL);

export const createSheet = (host: HTMLElement) => createKeyObject(host, {
  name: 'resume', at: [-0.85831, -1.6, 0.11444], turn: [50, 0, 9], size: 1.16, land: LAND, appear: APPEAR,
  build({ rig, solid, shadow }) {
    shadow('shadow_sheet');
    const onFloor = shadow('shadow_r_floor').opacity, onSheet = shadow('shadow_r_sheet');
    const nod = new THREE.Group();
    nod.position.copy(FOOT);
    rig.add(nod);
    for (const part of [solid('sheet'), onSheet.mesh]) {
      part.position.copy(FOOT).negate();
      nod.add(part);
    }
    const key = solid('key_r');
    key.rotation.z = rad(-14);

    return (since) => {
      const t = Math.max(0, since - FALL), height = since < LAND ? DROP - PULL * t * t : 0;
      key.position.set(FOOT.x, FOOT.y, 0.036 + height);
      squash(key, ring(since - LAND, 0.096, 12, 16.6));
      nod.quaternion.setFromAxisAngle(AXIS, -rad(ring(since - LAND, 5.1, 6, 11)));
      onFloor.value = onSheet.opacity.value = clamp(1 - height / DROP) ** 2;
    };
  },
});
