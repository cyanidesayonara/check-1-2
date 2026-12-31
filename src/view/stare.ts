// Light that comes out of somebody's eyes. One set of numbers for everything it falls on: boards, amps, shirts and faces,
// so what looks lit is what the show counts as seen, and what is in the shade of something is not.

import * as THREE from 'three';
import type { ShowState } from '../sim/show.ts';
import { covers, GAZE_HALF } from '../sim/stealth.ts';

/** Rays across the wedge. Enough that the shade of an amp has a straight edge. */
export const RAYS = 128;
/** How high the eyes are, in meters. */
export const EYES_Y = 1.72;

/** How far the look goes over the boards. */
export const REACH = 9.5;
/** The boards it can fall on: from the back wall to the lip, never down into the crowd. */
export const BOARDS = { x: 19, back: -4.7, front: 3.0 } as const;

const far = new THREE.DataTexture(new Float32Array(RAYS), RAYS, 1, THREE.RedFormat, THREE.FloatType);
far.minFilter = far.magFilter = THREE.NearestFilter;

/** Shared by every material the look can fall on. */
export const STARE = {
  /** Where the eyes are, x and z, which way they look, and how strong it is: 0 is nobody looking. */
  uStare: { value: new THREE.Vector4(0, 0, 0, 0) },
  uStareColor: { value: new THREE.Color(0xffffff) },
  /** How far each ray gets before something solid stops it. */
  uStareFar: { value: far as THREE.Texture },
};
export const farOf = (): Float32Array => far.image.data as Float32Array;
export const farChanged = (): void => {
  far.needsUpdate = true;
};

/** Writes how far each ray gets before something as tall as a person stops it. The rule of `coverFrom`, seen from the light's side. */
export function reachOf(state: ShowState, out: Float32Array): void {
  const { x, z } = state.band.vocals;
  const solid = covers(state).filter((c) => !c.low);
  for (let i = 0; i < RAYS; i++) {
    const a = state.gaze.a + (((i + 0.5) / RAYS) * 2 - 1) * GAZE_HALF;
    const [dx, dz] = [Math.sin(a), Math.cos(a)];
    let far = REACH;
    for (const c of solid) {
      const [cx, cz] = [c.x - x, c.z - z];
      const [along, off] = [cx * dx + cz * dz, Math.abs(cx * dz - cz * dx)];
      if (along > 0.35 && off < c.r) far = Math.min(far, along - Math.sqrt(c.r * c.r - off * off) * 0.6);
    }
    // Not down into the crowd, nor up the back wall.
    if (dz > 0.01) far = Math.min(far, (BOARDS.front - z) / dz);
    if (dz < -0.01) far = Math.min(far, (BOARDS.back - z) / dz);
    out[i] = Math.max(0.36, far);
  }
}

/** How far off the middle a point is, -1 to 1 inside the look, and how far out. Then whether anything is in between. */
export const STARE_WHERE = `
uniform vec4 uStare;
uniform vec3 uStareColor;
uniform sampler2D uStareFar;
vec3 stareAt(vec2 xz) {
  vec2 d = xz - uStare.xy;
  float a = atan(d.x, d.y) - uStare.z;
  a = atan(sin(a), cos(a)) / ${GAZE_HALF.toFixed(3)};
  return vec3(a, length(d), texture2D(uStareFar, vec2(clamp(a * 0.5 + 0.5, 0.0, 0.999), 0.5)).r);
}
`;

const FALLS = `${STARE_WHERE}
varying vec3 vStareAt;
vec3 stareOn(vec3 color, vec3 n) {
  if (uStare.w < 0.01) return vec3(0.0);
  vec3 s = stareAt(vStareAt.xz);
  // The front of what stops the light is lit. Whoever stands behind it is not.
  float reaches = (1.0 - smoothstep(0.9, 1.03, abs(s.x))) * (1.0 - smoothstep(s.z + 0.25, s.z + 0.6, s.y)) * smoothstep(0.35, 0.8, s.y);
  if (reaches < 0.01) return vec3(0.0);
  vec3 to = normalize((viewMatrix * vec4(uStare.x, ${EYES_Y.toFixed(2)}, uStare.y, 1.0)).xyz + vViewPosition);
  return (color + 0.02) * uStareColor * uStare.w * reaches * (0.12 + 0.88 * saturate(dot(n, to))) * 3.2 / (1.0 + s.y * 0.3);
}
`;

interface Shader {
  uniforms: Record<string, THREE.IUniform>;
  vertexShader: string;
  fragmentShader: string;
}
/** Lets a lit material be looked at. Call it inside onBeforeCompile. */
export function letStare(shader: Shader): void {
  Object.assign(shader.uniforms, STARE);
  shader.vertexShader = `varying vec3 vStareAt;\n${shader.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvStareAt = (modelMatrix * vec4(transformed, 1.0)).xyz;')}`;
  shader.fragmentShader = shader.fragmentShader
    .replace('void main() {', `${FALLS}\nvoid main() {`)
    .replace('#include <opaque_fragment>', 'outgoingLight += stareOn(diffuseColor.rgb, normal);\n#include <opaque_fragment>');
}
