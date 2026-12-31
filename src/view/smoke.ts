// Smoke that drifts: one small picture of smooth lumps, looked up twice at two sizes that slide through each other.

import * as THREE from 'three';

/** Lumps along one side of the picture, and dots to a lump. It repeats without a seam. */
const [LUMPS, DOTS] = [16, 8] as const;

function lumps(): THREE.DataTexture {
  const size = LUMPS * DOTS, data = new Uint8Array(size * size), high = new Float32Array(LUMPS * LUMPS);
  let seed = 77;
  for (let i = 0; i < high.length; i++) {
    seed = (seed * 16807) % 2147483647;
    high[i] = seed / 2147483647;
  }
  const at = (x: number, y: number) => high[(y % LUMPS) * LUMPS + (x % LUMPS)]!;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const [i, j] = [Math.floor(x / DOTS), Math.floor(y / DOTS)];
      const [u, v] = [(x % DOTS) / DOTS, (y % DOTS) / DOTS].map((f) => f * f * (3 - 2 * f)) as [number, number];
      const top = at(i, j) * (1 - u) + at(i + 1, j) * u, low = at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u;
      data[y * size + x] = Math.round((top * (1 - v) + low * v) * 255);
    }
  }
  const t = new THREE.DataTexture(data, size, size, THREE.RedFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

/** Whatever uses SMOKE needs this among its uniforms. */
export const SMOKE_UNIFORMS = { uSmoke: { value: lumps() } };
export const SMOKE = `
uniform sampler2D uSmoke;
float smoke(vec2 p, float t) { return texture2D(uSmoke, (p + t * 0.35) / ${LUMPS.toFixed(1)}).r * 0.65 + texture2D(uSmoke, (p * 2.7 - t * 0.5) / ${LUMPS.toFixed(1)}).r * 0.35; }
`;

/** One clock for everything that drifts, in seconds. */
export const DRIFT = { value: 0 };

/** Makes the cone of a lamp soft at its edges and lets the smoke in the room show in it. */
export function smoky(mat: THREE.MeshBasicMaterial): THREE.MeshBasicMaterial {
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, SMOKE_UNIFORMS, { uDrift: DRIFT });
    shader.vertexShader = `varying vec3 vRoom;\nvarying vec3 vOut;\nvarying vec3 vEye;\n${shader.vertexShader.replace(
      '#include <project_vertex>',
      '#include <project_vertex>\nvRoom = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvOut = normalMatrix * vec3(normal.x, 0.0, normal.z);\nvEye = mvPosition.xyz;',
    )}`;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vRoom;\nvarying vec3 vOut;\nvarying vec3 vEye;\nuniform float uDrift;\n${SMOKE}`)
      .replace(
        '#include <opaque_fragment>',
        `float across = abs(dot(normalize(vOut), normalize(vEye)));
  // Only the near side is drawn, for both. Most in the middle and nothing at the rim, which is how much lit air there is to look through.
  diffuseColor.a *= smoothstep(0.0, 0.85, across) * (0.6 + 2.1 * smoke(vec2(vRoom.x + vRoom.z * 0.6, vRoom.y * 0.8) * 0.9, uDrift * 0.5));
  #include <opaque_fragment>`,
      );
  };
  mat.customProgramCacheKey = () => 'smoky';
  return mat;
}
