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

/** A soft dark patch where something meets the floor. */
export function contactShadow(tex: THREE.Texture, w: number, d: number, strength = 0.75): THREE.Mesh {
  const mat = new THREE.MeshBasicMaterial({ map: tex, color: 0x000000, transparent: true, opacity: strength, depthWrite: false });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.012;
  m.renderOrder = 1;
  return m;
}
