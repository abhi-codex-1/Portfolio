// Materials, lights and the film look that every 3D object on the page shares.
import * as THREE from 'three';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { clamp } from '../lib/math';

export type Triple = [number, number, number];
type Uniforms = Record<string, THREE.IUniform>;
export const H = 0.42; // height of a key cap

RectAreaLightUniformsLib.init();

// Blender's "medium high contrast" look on top of the AgX film curve that both programs share.
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace(
  'vec3 CustomToneMapping( vec3 color ) { return color; }',
  `vec3 CustomToneMapping( vec3 color ) {
    vec3 c = pow(max(AgXToneMapping(color), 0.0), vec3(1.0 / 2.2));
    c = pow(c, vec3(1.42)) * 1.16;
    c = mix(vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), c, 1.14);
    return pow(clamp(c, 0.0, 1.0), vec3(2.2));
  }`,
);

export function standard(color: Triple, roughness: number, metalness = 0, glow: Triple | null = null, power = 0) {
  const m = new THREE.MeshStandardMaterial({ color: new THREE.Color(...color), roughness, metalness });
  if (glow) { m.emissive.setRGB(...glow); m.emissiveIntensity = power; }
  return m;
}

/** Key plastic: darker toward its base, where the neighbours shade it, and lit from below by the lamp. */
export function plastic(color: Triple, roughness: number, shared: Uniforms) {
  const m = standard(color, roughness);
  const own = { uFill: { value: -1 }, uGain: { value: 0 }, uSeat: { value: 0 } };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, own, shared);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vKey;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvKey = position;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vKey;\nuniform float uFill, uGain, uSeat, uLamp;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float up = clamp(vKey.z / ${H}, 0.0, 1.0);
        float shade = mix(1.0, mix(0.12, 1.0, smoothstep(0.1, 0.95, up)), uSeat);
        diffuseColor.rgb *= shade;
        totalEmissiveRadiance *= shade;
        totalEmissiveRadiance += vec3(1.0, 0.09, 0.004) * uLamp * uSeat * 0.16 * pow(1.0 - up, 2.0);
        float level = smoothstep(uFill + 0.03, uFill - 0.02, vKey.y / 0.925 + 0.5);
        totalEmissiveRadiance += vec3(1.0, 0.13, 0.012) * level * uGain;`);
  };
  m.userData = own;
  return m;
}

/** A soft rectangular light, placed with Blender's numbers. Its full power is kept in userData.power. */
export function addArea(world: THREE.Object3D, at: Triple, size: [number, number], power: number, color: Triple, aim: Triple) {
  const light = new THREE.RectAreaLight(new THREE.Color(...color), 0, size[0], size[1]);
  light.position.set(...at);
  const z = new THREE.Vector3(...at).sub(new THREE.Vector3(...aim)).normalize(); // lights shine along their own -z
  const x = new THREE.Vector3(0, 0, 1).cross(z).normalize();
  light.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, z.clone().cross(x), z));
  light.userData.power = power / (size[0] * size[1] * Math.PI);
  world.add(light);
  return light;
}

// ---------- Baked light ----------
// Blender works out the light of each finished picture and stores it in a texture, soft shadows and
// bounced light included. The models then wear that texture, so they look like the picture and still move.

/** Less than one step of brightness, spread at random: it hides banding in dark gradients and cannot be seen. */
export const DITHER = `
  float dice(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
  vec3 soften(vec3 c) { return c + (dice(gl_FragCoord.xy) + dice(gl_FragCoord.xy + 47.3) - 1.0) / 255.0; }`;

/** Uses every shader and texture of a scene once, hidden parts included. The first use is slow, so it must not happen while someone scrolls. */
export function rehearse(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera) {
  const changed: [THREE.Object3D, boolean, boolean][] = [];
  scene.traverse((o) => {
    changed.push([o, o.visible, o.frustumCulled]);
    o.visible = true;
    o.frustumCulled = false;
  });
  renderer.render(scene, camera);
  for (const [o, visible, culled] of changed) Object.assign(o, { visible, frustumCulled: culled });
}

/** The textures that a scene's own shaders use. */
export function texturesOf(scene: THREE.Scene) {
  const found = new Set<THREE.Texture>();
  scene.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || !(o.material instanceof THREE.ShaderMaterial)) return;
    for (const { value } of Object.values(o.material.uniforms)) if (value instanceof THREE.Texture) found.add(value);
  });
  return [...found];
}

export async function loadPicture(name: string, forModel = true) {
  // Decoded here, away from the main thread. An <img> would be decoded while it is sent to the graphics card, and the page would stop.
  const file = await fetch(`${import.meta.env.BASE_URL}textures/${name}.webp`);
  if (!file.ok) throw new Error(`${name}.webp: ${file.status}`);
  const map = new THREE.Texture(await createImageBitmap(await file.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }));
  map.flipY = false; // row 0 is the top of the picture
  if (forModel) map.anisotropy = 8;
  else { map.generateMipmaps = false; map.minFilter = THREE.LinearFilter; }
  map.needsUpdate = true;
  return map; // colours are final, so they are shown exactly as stored
}

export type Baked = THREE.ShaderMaterial & { uniforms: { map: THREE.IUniform<THREE.Texture>; glow: THREE.IUniform<number>; light: THREE.IUniform<number> } };

/** Shows a baked texture as it is. `glow` adds the orange key light on top; `light` dims or brightens the whole part. */
export function baked(map: THREE.Texture): Baked {
  return new THREE.ShaderMaterial({
    uniforms: { map: { value: map }, glow: { value: 0 }, light: { value: 1 } },
    vertexShader: 'varying vec2 vAt; void main() { vAt = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform sampler2D map; uniform float glow, light; varying vec2 vAt; ${DITHER}
      void main() {
        vec3 c = texture2D(map, vAt).rgb * light;
        c = 1.0 - (1.0 - c) * (1.0 - vec3(0.98, 0.36, 0.07) * glow);
        gl_FragColor = vec4(soften(c), 1.0);
      }`,
  }) as Baked;
}

/** Lets a normally lit material fade into its baked picture. Returns the uniforms that control the fade. */
export function fadesTo(m: THREE.MeshStandardMaterial, kind: string, map: THREE.IUniform<THREE.Texture | null>, share: THREE.IUniform<number>) {
  const before = m.onBeforeCompile;
  m.onBeforeCompile = (s, renderer) => {
    before.call(m, s, renderer);
    Object.assign(s.uniforms, { uBaked: map, uShare: share });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vAt;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = uv;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vAt; uniform sampler2D uBaked; uniform float uShare;')
      .replace('#include <colorspace_fragment>', '#include <colorspace_fragment>\ngl_FragColor.rgb = mix(gl_FragColor.rgb, texture2D(uBaked, vAt).rgb, uShare);');
  };
  m.customProgramCacheKey = () => `fades-${kind}`;
}

/** Lets a scene's objects fade out at the top and bottom of its canvas while the section scrolls past, so nothing ends
 *  in a straight cut. An edge that sits on the edge of the window stays sharp. `top` is the longest fade, as a share of the
 *  height. Call it right after drawing the scene. It is drawn in the canvas because a CSS mask halved the frame rate. */
export function createSoftEdges(stage: HTMLElement, renderer: THREE.WebGLRenderer, top = 0.05) {
  const size = new THREE.Vector2(); // the fades at the top and the bottom, as shares of the height
  const veil = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, transparent: true, toneMapped: false, uniforms: { size: { value: size } },
    // Whatever is already drawn is multiplied by the veil's alpha.
    blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.SrcAlphaFactor,
    vertexShader: 'varying float vUp; void main() { vUp = uv.y; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `uniform vec2 size; varying float vUp;
      float ramp(float at, float len) { return len > 0.0 ? smoothstep(0.0, len, at) : 1.0; }
      void main() { gl_FragColor = vec4(0.0, 0.0, 0.0, ramp(1.0 - vUp, size.x) * ramp(vUp, size.y)); }`,
  }));
  veil.frustumCulled = false;
  const scene = new THREE.Scene().add(veil), camera = new THREE.Camera();
  function soften() {
    const box = stage.getBoundingClientRect();
    if (!box.height) return;
    // On phones the words follow right below the objects, which end inside the canvas anyway.
    const below = box.height > innerHeight * 0.8 ? clamp((innerHeight - box.bottom) / box.height) : 0;
    size.set(Math.min(top, clamp(box.top / box.height)), Math.min(0.05, below));
    if (!size.x && !size.y) return;
    renderer.autoClear = false;
    renderer.render(scene, camera);
    renderer.autoClear = true;
  }
  return Object.assign(soften, {
    ready: () => renderer.compileAsync(scene, camera),
    rehearse: () => { renderer.autoClear = false; renderer.render(scene, camera); renderer.autoClear = true; },
  });
}

export function random(seed: number) {
  return (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * (seed / 2147483647); };
}

/** Small cubes that drift in the air. `place` gives each one its home; they need lights in the scene. */
export function createFragments(count: number, place: (rnd: ReturnType<typeof random>) => Triple, seed = 23) {
  const rnd = random(seed);
  const group = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ roughness: 0.45 }), count);
  group.frustumCulled = false;
  const bits = Array.from({ length: count }, (_, i) => {
    group.setColorAt(i, rnd() < 0.4 ? new THREE.Color(1, 0.17, 0.045) : new THREE.Color(0.03, 0.035, 0.05));
    return { home: place(rnd), size: [0.015, 0.02, 0.03, 0.055][Math.floor(rnd(0, 3.99))], turn: rnd(0, 6), pace: rnd(0.4, 1) };
  });
  const at = new THREE.Object3D();
  return {
    group,
    draw(time: number) {
      bits.forEach(({ home, size, turn, pace }, i) => {
        at.position.set(home[0] + 0.1 * Math.sin(time * 0.3 * pace + turn), home[1] + 0.14 * Math.sin(time * 0.4 * pace + turn * 2), home[2]);
        at.rotation.set(turn + time * 0.3 * pace, turn * 2 + time * 0.22 * pace, 0);
        at.scale.setScalar(size);
        at.updateMatrix();
        group.setMatrixAt(i, at.matrix);
      });
      group.instanceMatrix.needsUpdate = true;
    },
  };
}
