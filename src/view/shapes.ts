// Small ready-made shapes for props, hats and jewelry. All of them cast a shadow.

import * as THREE from 'three';

const shaded = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number) => {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
};
export const cap = (r: number, len: number, mat: THREE.Material) => shaded(new THREE.CapsuleGeometry(r, len, r < 0.03 ? 2 : 4, r < 0.03 ? 7 : 10), mat, 0, 0, 0);
export const ball = (r: number, mat: THREE.Material, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1) => {
  const m = shaded(new THREE.SphereGeometry(r, ...(r < 0.06 ? ([10, 7] as const) : r < 0.12 ? ([13, 9] as const) : ([18, 12] as const))), mat, x, y, z);
  m.scale.set(sx, sy, sz);
  return m;
};
export const ring = (r: number, tube: number, mat: THREE.Material, x: number, y: number, z: number) => shaded(new THREE.TorusGeometry(r, tube, 8, 28), mat, x, y, z);
export const cone = (r: number, h: number, mat: THREE.Material, x: number, y: number, z: number, rz = 0, rx = 0) => {
  const m = shaded(new THREE.ConeGeometry(r, h, 14), mat, x, y, z);
  m.rotation.set(rx, 0, rz);
  return m;
};
