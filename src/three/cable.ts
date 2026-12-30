// The coiled cable of the Contact section: a grid of points made at load, and the shader that bends it along a curve.
// The same formula as design-source/contact_cable.py, in Blender's units and axes, so the baked light fits every turn.
import * as THREE from 'three';
import { DITHER } from './shared';

const TURNS = 13, Q = 0.5 / TURNS, ROWS = TURNS + 3, PAD = 4, KNOTS = 33;

/** position.x is the place along the cable, position.y the angle round the wire. uv is the place on the left half of a texture of this size. */
export function cableGeometry(width: number, height: number, steps = 48, ends = 6, sides = 12) {
  const position: number[] = [], uv: number[] = [], index: number[] = [], tall = height / ROWS;
  for (let row = 0; row < ROWS; row++) {
    const plain = row === 0 || row === ROWS - 1, n = plain ? ends : steps, at = position.length / 3;
    const a = row === 0 ? -1 - Q : row === ROWS - 1 ? 1 + Q : (row - 1.5) / TURNS;
    const b = row === 0 ? -Q : row === ROWS - 1 ? 2 + Q : (row - 0.5) / TURNS;
    for (let i = 0; i <= n; i++) for (let j = 0; j <= sides; j++) {
      position.push(a + (b - a) * i / n, j / sides * Math.PI * 2, 0);
      uv.push((PAD + i / n * (width - 2 * PAD)) / width / 2, 1 - (row * tall + PAD + j / sides * (tall - 2 * PAD)) / height);
    }
    for (let i = 0; i < n; i++) for (let j = 0; j < sides; j++) {
      const k = at + i * (sides + 1) + j;
      index.push(k, k + 1, k + sides + 2, k, k + sides + 2, k + sides + 1);
    }
  }
  return new THREE.BufferGeometry().setIndex(index)
    .setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
    .setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
}

export const newKnots = () => new Float32Array(KNOTS);

const T = 200, run = new Float32Array(T + 1);
/** Returns the length of the Bezier curve through `p`, and writes into `knots` its t at places of equal distance. */
export function measure(p: THREE.Vector3[], knots: Float32Array) {
  let { x, y, z } = p[0];
  for (let i = 1; i <= T; i++) {
    const t = i / T, u = 1 - t, a = u * u * u, b = 3 * t * u * u, c = 3 * t * t * u, d = t * t * t;
    const nx = a * p[0].x + b * p[1].x + c * p[2].x + d * p[3].x;
    const ny = a * p[0].y + b * p[1].y + c * p[2].y + d * p[3].y;
    const nz = a * p[0].z + b * p[1].z + c * p[2].z + d * p[3].z;
    run[i] = run[i - 1] + Math.hypot(nx - x, ny - y, nz - z);
    x = nx; y = ny; z = nz;
  }
  for (let k = 0, i = 0; k < KNOTS; k++) {
    const want = run[T] * k / (KNOTS - 1);
    while (i < T - 1 && run[i + 1] < want) i++;
    knots[k] = Math.min(1, (i + (want - run[i]) / (run[i + 1] - run[i])) / T);
  }
  return run[T];
}

interface Wire {
  map: THREE.Texture;
  /** The curve: the outlet, two points that bend it, and the plug's back end. */
  line: THREE.Vector3[];
  /** Length of the plain wire at the block and at the plug. */
  plain: [number, number];
  /** Radius of the coil and of the wire. */
  thick: [number, number];
}

/** `open` mixes the two baked pictures; `pulse` is how far from the plug the running light is, `bright` its strength. */
export const cableMaterial = ({ map, line, plain, thick }: Wire) => new THREE.ShaderMaterial({
  uniforms: {
    map: { value: map }, open: { value: 0 }, pulse: { value: 0 }, bright: { value: 0 },
    line: { value: line }, knots: { value: newKnots() }, total: { value: 1 },
    plain: { value: new THREE.Vector2(...plain) }, thick: { value: new THREE.Vector2(...thick) },
  },
  vertexShader: `
    uniform vec3 line[4];
    uniform float knots[${KNOTS}];
    uniform float total;
    uniform vec2 plain, thick;
    varying vec2 vAt; varying float vAlong;
    const float TURNS = ${TURNS}.0, Q = 0.5 / TURNS, EDGE = 0.035, STEP = 0.002;

    float place(float x) { // Bezier t at a share of the length: a smooth curve through the knots
      x = clamp(x, 0.0, 1.0) * ${KNOTS - 1}.0;
      int i = min(int(x), ${KNOTS - 2});
      float f = x - float(i), b = knots[i], c = knots[i + 1];
      float a = i > 0 ? knots[i - 1] : 2.0 * b - c, d = i < ${KNOTS - 2} ? knots[i + 2] : 2.0 * c - b;
      return b + 0.5 * f * (c - a + f * (2.0 * a - 5.0 * b + 4.0 * c - d + f * (3.0 * (b - c) + d - a)));
    }
    float distanceAt(float w) { // the coil does all the stretching, the plain ends keep their length
      float coil = total - plain.x - plain.y;
      if (w < -Q) return (w + Q + 1.0) * (plain.x - Q * coil);
      if (w > 1.0 + Q) return plain.x + (1.0 + Q) * coil + (w - 1.0 - Q) * (plain.y - Q * coil);
      return plain.x + w * coil;
    }
    vec3 middle(float w, out vec3 away) {
      float t = place(distanceAt(w) / total), u = 1.0 - t;
      vec3 d = normalize((line[1] - line[0]) * u * u + (line[2] - line[1]) * 2.0 * t * u + (line[3] - line[2]) * t * t);
      vec3 side = normalize(vec3(d.z, 0.0, -d.x)), front = cross(side, d);
      float q = clamp(w, -Q, 1.0 + Q), a = q * TURNS * 6.283185307;
      float e = clamp(min(q + EDGE, 1.0 + EDGE - q) / (2.0 * EDGE), 0.0, 1.0);
      away = side * cos(a) + front * sin(a);
      return line[0] * u * u * u + line[1] * 3.0 * t * u * u + line[2] * 3.0 * t * t * u + line[3] * t * t * t + away * thick.x * e * e * (3.0 - 2.0 * e);
    }
    void main() {
      float w = position.x, phi = position.y;
      vec3 away, unused;
      vec3 c = middle(w, away);
      vec3 ahead = normalize(middle(min(w + STEP, 2.0 + Q), unused) - middle(max(w - STEP, -1.0 - Q), unused));
      vec3 n1 = normalize(away - ahead * dot(away, ahead)), n2 = cross(ahead, n1);
      vAt = uv;
      vAlong = total - distanceAt(w);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(c + (n1 * cos(phi) + n2 * sin(phi)) * thick.y, 1.0);
    }`,
  fragmentShader: `uniform sampler2D map; uniform float open, pulse, bright; varying vec2 vAt; varying float vAlong; ${DITHER}
    void main() {
      vec3 c = mix(texture2D(map, vAt).rgb, texture2D(map, vAt + vec2(0.5, 0.0)).rgb, open);
      float d = (vAlong - pulse) / 0.22;
      c = 1.0 - (1.0 - c) * (1.0 - vec3(1.0, 0.93, 0.84) * bright * exp(-d * d));
      gl_FragColor = vec4(soften(c), 1.0);
    }`,
});
