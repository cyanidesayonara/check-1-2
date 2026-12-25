// Soft shapes and shadows shared by props and people.

import * as THREE from 'three';
import { std } from './materials.ts';
import { withRim } from './surface.ts';

/** Cloth, skin and hair: the ordinary finish plus the rim light. */
export const soft = (color: number, roughness = 0.8, extra: THREE.MeshStandardMaterialParameters = {}) =>
  withRim(std(color, roughness, extra));

const lathe = (pts: readonly (readonly [number, number])[], segs = 20) =>
  new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), segs);

export function solid(geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
}

/** A limb with round ends, from radius a at the bottom to b at the top. Joints meet because their radii do. */
export function taper(a: number, b: number, len: number, segs = 12, caps = 3): THREE.BufferGeometry {
  const pts: [number, number][] = [];
  for (let i = 0; i <= caps; i++) { const q = (i / caps) * (Math.PI / 2); pts.push([Math.sin(q) * a, -len / 2 - Math.cos(q) * a]); }
  for (let i = 0; i <= caps; i++) { const q = (i / caps) * (Math.PI / 2); pts.push([Math.cos(q) * b, len / 2 + Math.sin(q) * b]); }
  return lathe(pts, segs);
}

/** Hips to neck in one surface. y = 0 is the hip joint, 0.52 the shoulders. */
export function torsoGeometry(w: number, belly: boolean, segs = 24): THREE.BufferGeometry {
  const pts: [number, number][] = belly
    ? [[0.001, -0.1], [0.12, -0.09], [0.185, -0.04], [0.212, 0.06], [0.215, 0.17], [0.207, 0.3], [0.196, 0.41], [0.165, 0.51], [0.11, 0.58], [0.075, 0.62], [0.001, 0.63]]
    : [[0.001, -0.1], [0.11, -0.09], [0.168, -0.04], [0.17, 0.04], [0.158, 0.13], [0.172, 0.24], [0.2, 0.36], [0.2, 0.44], [0.17, 0.53], [0.11, 0.59], [0.075, 0.625], [0.001, 0.63]];
  const g = lathe(pts.map(([r, y]) => [r * w, y] as [number, number]), segs);
  g.scale(1, 1, belly ? 1.0 : 0.76);
  return g;
}

/** A soft dark patch where something meets the floor. */
export function contactShadow(tex: THREE.Texture, w: number, d: number, strength = 0.75): THREE.Mesh {
  const mat = new THREE.MeshBasicMaterial({ map: tex, color: 0x000000, transparent: true, opacity: strength, depthWrite: false });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.012;
  m.renderOrder = 1;
  return m;
}
