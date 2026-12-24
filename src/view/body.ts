// The shapes people are made of: tapered limbs, shoulders, a jaw, ears, hands and shoes.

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

/** An egg with a jaw. Same size as the ball it replaces, because every hat and beard is fitted to it. */
export function skullGeometry(): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(0.165, 22, 16);
  const p = g.attributes.position!;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i) / 0.165;
    const low = Math.max(0, -y);
    const front = Math.max(0, p.getZ(i) / 0.165);
    p.setXYZ(
      i,
      p.getX(i) * (0.97 - 0.2 * low * low),
      p.getY(i) * 1.14,
      p.getZ(i) * (1 - 0.08 * low) + 0.02 * low * front,
    );
  }
  g.computeVertexNormals();
  return g;
}

/** Palm, thumb and three curled fingers, pointing along +y like the forearm that carries them. */
export function buildHand(mat: THREE.Material, side: number): THREE.Group {
  const g = new THREE.Group();
  const palm = solid(new THREE.SphereGeometry(0.052, 12, 10), mat, 0, 0.012, 0);
  palm.scale.set(0.95, 1.12, 0.68);
  g.add(palm);
  for (let i = 0; i < 3; i++) {
    const finger = solid(taper(0.018, 0.015, 0.042, 6, 2), mat, (i - 1) * 0.029, 0.066, 0.012);
    finger.rotation.x = 0.55;
    g.add(finger);
  }
  const thumb = solid(taper(0.018, 0.014, 0.034, 6, 2), mat, -side * 0.05, 0.028, 0.016);
  thumb.rotation.z = side * 0.85;
  g.add(thumb);
  return g;
}

export function buildShoe(color: number | undefined): THREE.Group {
  const g = new THREE.Group();
  const upper = soft(color ?? 0x1b1a20, 0.42);
  const sole = std(color === undefined ? 0xb8b0a0 : 0x1a171c, 0.85);
  const toe = solid(new THREE.SphereGeometry(0.066, 14, 10), upper, 0, 0.045, 0.115);
  toe.scale.set(1, 0.72, 1.15);
  const heel = solid(new THREE.SphereGeometry(0.06, 14, 10), upper, 0, 0.058, -0.02);
  heel.scale.set(0.95, 0.95, 1);
  const bridge = solid(taper(0.058, 0.05, 0.1), upper, 0, 0.06, 0.045);
  bridge.rotation.x = Math.PI / 2;
  const collar = solid(new THREE.CylinderGeometry(0.054, 0.058, 0.07, 14), upper, 0, 0.115, -0.015);
  const slab = solid(new THREE.CylinderGeometry(0.064, 0.068, 0.028, 18), sole, 0, 0.014, 0.05);
  slab.scale.z = 2.05;
  g.add(toe, heel, bridge, collar, slab);
  for (let i = 0; i < 3; i++) {
    const lace = solid(new THREE.CylinderGeometry(0.006, 0.006, 0.06, 3), sole, 0, 0.105 - i * 0.008, 0.045 + i * 0.026);
    lace.rotation.z = Math.PI / 2;
    g.add(lace);
  }
  return g;
}

export interface Face {
  group: THREE.Group;
  eyes: [THREE.Group, THREE.Group];
  /** Both lids on one hinge: the eyes share a level, so one turn closes them. */
  lids: THREE.Group;
}

/** Eyes, lids and brows. droop: 0 is wide awake, 1 is nearly asleep. */
export function buildFace(skin: THREE.Color, hair: THREE.Color, droop: number): Face {
  const group = new THREE.Group();
  const white = std(0xf6f3ea, 0.22);
  const dark = std(0x141118, 0.15);
  const shine = std(0xffffff, 0.1);
  const lidMat = soft(skin.clone().multiplyScalar(0.8).getHex(), 0.65);
  const browMat = soft(hair.clone().multiplyScalar(0.62).getHex(), 0.9);
  const lids = new THREE.Group();
  lids.position.set(0, 0.16, 0.134);
  const eyes = [-1, 1].map((s) => {
    const eye = new THREE.Group();
    eye.position.set(s * 0.062, 0.16, 0.134);
    eye.add(
      new THREE.Mesh(new THREE.SphereGeometry(0.039, 14, 9), white),
      solid(new THREE.SphereGeometry(0.02, 9, 6), dark, -s * 0.004, 0, 0.024),
      solid(new THREE.SphereGeometry(0.006, 5, 4), shine, 0.007, 0.009, 0.042),
    );
    const lid = solid(new THREE.SphereGeometry(0.0425, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.46), lidMat, s * 0.062);
    lids.add(lid);
    const brow = solid(taper(0.0095, 0.0065, 0.048, 8), browMat, s * 0.064, 0.217, 0.148);
    brow.rotation.z = Math.PI / 2 + s * (0.16 - droop * 0.4);
    if (s < 0) brow.rotation.z += Math.PI;
    group.add(eye, brow);
    return eye;
  }) as [THREE.Group, THREE.Group];
  group.add(lids);
  return { group, eyes, lids };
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

export const EAR = (mat: THREE.Material, s: number): THREE.Mesh => {
  const ear = solid(new THREE.SphereGeometry(0.036, 12, 8), mat, s * 0.158, 0.125, -0.004);
  ear.scale.set(0.45, 1.05, 0.8);
  return ear;
};

