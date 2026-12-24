// What things are made of: the rim light that lifts people off a dark stage, and the room the metal reflects.

import * as THREE from 'three';

/** Shared by every rimmed material. The club tints it with the stage light each frame. */
export const RIM = { value: new THREE.Color(0x000000) };

/** The room in the chrome. Only metal reads it: sampling it for every brick costs a third of the frame. */
const mirror: { tex: THREE.Texture | null; waiting: THREE.MeshStandardMaterial[] } = { tex: null, waiting: [] };
const MIRROR_POWER = 0.75;

export function reflects(mat: THREE.MeshStandardMaterial): void {
  mat.envMapIntensity = MIRROR_POWER;
  if (mirror.tex) mat.envMap = mirror.tex;
  else mirror.waiting.push(mat);
}

/** Adds a soft edge light. For people and props only: on a flat floor it would glow at a distance. */
export function withRim<T extends THREE.MeshStandardMaterial | THREE.MeshLambertMaterial>(mat: T, strength = 1): T {
  mat.userData.rim = true;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uRim = RIM;
    shader.uniforms.uRimPower = { value: strength };
    shader.fragmentShader = `uniform vec3 uRim;\nuniform float uRimPower;\n${shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `float rimEdge = pow(1.0 - saturate(dot(normalize(vViewPosition), normal)), 3.0);
      outgoingLight += uRim * uRimPower * rimEdge * (0.25 + 0.75 * saturate(normal.y + 0.4));
      #include <opaque_fragment>`,
    )}`;
  };
  mat.customProgramCacheKey = () => 'rim';
  return mat;
}

/** A dark room with three soft lamps in it, so chrome and brass have something to reflect. */
export function buildReflections(renderer: THREE.WebGLRenderer): void {
  const room = new THREE.Scene();
  room.background = new THREE.Color(0x0d0b12);
  const panel = (color: number, power: number, w: number, h: number, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
    m.material.color.setHex(color).multiplyScalar(power);
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    room.add(m);
  };
  panel(0xfff0d8, 9, 5, 1.6, 0, 6, 5);
  panel(0xff5a8c, 4, 2.5, 5, -7, 2, -2);
  panel(0x5a7cff, 4, 2.5, 5, 7, 2, -2);
  panel(0x3a2a24, 1, 14, 14, 0, -5, 0);
  const pmrem = new THREE.PMREMGenerator(renderer);
  mirror.tex = pmrem.fromScene(room, 0.03).texture;
  pmrem.dispose();
  for (const mat of mirror.waiting.splice(0)) { mat.envMap = mirror.tex; mat.needsUpdate = true; }
}
