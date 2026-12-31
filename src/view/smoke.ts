// Smoke, as numbers a shader can work out for itself: two sizes of smooth lumps that drift through each other. No picture to load.

import * as THREE from 'three';

export const SMOKE = `
float lump(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  vec4 h = fract(sin(mod(vec4(0.0, 1.0, 57.0, 58.0) + dot(i, vec2(1.0, 57.0)), 1024.0) * 12.9898) * 4375.85);
  return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y);
}
float smoke(vec2 p, float t) { return lump(p + t * 0.35) * 0.65 + lump(p * 2.7 - t * 0.5) * 0.35; }
`;

/** One clock for everything that drifts, in seconds. */
export const DRIFT = { value: 0 };

/** Makes the cone of a lamp soft at its edges and lets the smoke in the room show in it. */
export function smoky(mat: THREE.MeshBasicMaterial): THREE.MeshBasicMaterial {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uDrift = DRIFT;
    shader.vertexShader = `varying vec3 vRoom;\nvarying vec3 vOut;\nvarying vec3 vEye;\n${shader.vertexShader.replace(
      '#include <project_vertex>',
      '#include <project_vertex>\nvRoom = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvOut = normalMatrix * vec3(normal.x, 0.0, normal.z);\nvEye = mvPosition.xyz;',
    )}`;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vRoom;\nvarying vec3 vOut;\nvarying vec3 vEye;\nuniform float uDrift;\n${SMOKE}`)
      .replace(
        '#include <opaque_fragment>',
        `float across = abs(dot(normalize(vOut), normalize(vEye)));
  // Twice the middle and nothing at the rim, which is how much lit air there is to look through.
  diffuseColor.a *= smoothstep(0.0, 0.85, across) * (0.35 + 1.25 * smoke(vec2(vRoom.x + vRoom.z * 0.6, vRoom.y * 0.8) * 0.9, uDrift * 0.5));
  #include <opaque_fragment>`,
      );
  };
  mat.customProgramCacheKey = () => 'smoky';
  return mat;
}
