// Hair that is made of hairs: thin tapered ribbons growing out of a sculpted lump, which stays under them as the shade between.

import * as THREE from 'three';
import { type Hide, type V3 } from './sculpt.ts';
import { PLAIN } from './plain.ts';
import { FINE } from './surface.ts';

export interface Grow {
  /** Which way a hair lies at a point. n is the way out. It need not be flat or of length 1. */
  way: (x: number, y: number, z: number, n: V3) => V3;
  /** How many on each square centimeter. */
  thick: number;
  /** Length and width in meters. */
  long: number;
  wide: number;
  /** How far a hair stands off, as a share of its length. */
  lift?: number;
  /** How far hairs disagree, 0 to 1. */
  wild?: number;
  /** How much a hair bends into a ring by its tip. */
  curl?: number;
  /** The middle of what it grows on. A head's, if nothing else is said. */
  middle?: V3;
  /** Only grows where this says so. */
  where?: (x: number, y: number, z: number, n: V3) => boolean;
}

/** Share of the hairs and how much wider each is: close up, and from where the player stands. A phone only has the second. */
const NEAR = [1, 1] as const;
const FAR = [0.16, 2.3] as const;
/** From this many dots for each meter on, hairs are worth drawing one by one. */
const CLOSE = 420;
/** Heads are this round, so a straight hair does not leave them. */
const ROUND = 0.17;
/** It is dark in between the hairs. */
const ROOTS = 0.5;
const MIDDLE: V3 = [0, 0.14, -0.04];
const luck = (i: number, salt: number) => {
  const v = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453;
  return v - Math.floor(v);
};
const unit = ([x, y, z]: V3): V3 => {
  const l = Math.hypot(x, y, z) || 1;
  return [x / l, y / l, z / l];
};
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** The lump with hair on it. */
export function bristle(h: Hide, g: Grow): Hide {
  const out: Hide = { pos: h.pos.slice(), normal: h.normal.slice(), color: h.color.map((v) => v * ROOTS), finish: h.finish.slice(), index: h.index.slice(), far: [], near: [] };
  grow(h, g, out, out.far!, ...FAR);
  if (FINE) grow(h, g, out, out.near!, ...NEAR);
  return out;
}

function grow(h: Hide, g: Grow, out: Hide, index: number[], share: number, wider: number): void {
  const middle = g.middle ?? MIDDLE;
  const [lift, wild, curl] = [g.lift ?? 0.12, g.wild ?? 0.25, g.curl ?? 0];
  let [owed, seed] = [0.5, 0];
  for (let t = 0; t < h.index.length; t += 3) {
    const [a, b, c] = [h.index[t]!, h.index[t + 1]!, h.index[t + 2]!];
    const at = (list: number[], u: number, v: number): V3 => [0, 1, 2].map((k) => list[a * 3 + k]! * (1 - u - v) + list[b * 3 + k]! * u + list[c * 3 + k]! * v) as unknown as V3;
    const [p, q, r] = [at(h.pos, 0, 0), at(h.pos, 1, 0), at(h.pos, 0, 1)];
    const area = Math.hypot(...cross([q[0] - p[0], q[1] - p[1], q[2] - p[2]], [r[0] - p[0], r[1] - p[1], r[2] - p[2]])) / 2;
    owed += area * 1e4 * g.thick * share;
    for (; owed >= 1; owed--) {
      seed++;
      let [u, v] = [luck(seed, 1), luck(seed, 2)];
      if (u + v > 1) [u, v] = [1 - u, 1 - v];
      const root = at(h.pos, u, v);
      const n = unit(at(h.normal, u, v));
      if (g.where && !g.where(...root, n)) continue;
      const messy = (k: number) => (luck(seed, 3 + k) - 0.5) * 2 * wild;
      let way = unit(g.way(...root, n));
      const off = way[0] * n[0] + way[1] * n[1] + way[2] * n[2];
      // Combed flat, unless it is meant to stand up.
      if (lift < 0.6) way = unit([way[0] - n[0] * off, way[1] - n[1] * off, way[2] - n[2] * off]);
      way = unit([way[0] + messy(0), way[1] + messy(1), way[2] + messy(2)]);
      const side = unit(cross(way, n));
      const long = g.long * (0.65 + 0.7 * luck(seed, 7));
      const half = (g.wide * wider * (0.7 + 0.6 * luck(seed, 8))) / 2;
      const [tone, shine] = [0.72 + 0.62 * luck(seed, 9) ** 1.5, h.finish[a]!];
      const color = at(h.color, u, v);
      // Lit as if the whole head were one ball. A hair on the underside of a lock is as light as its neighbors, not black.
      const round = unit([root[0] - middle[0], root[1] - middle[1], root[2] - middle[2]]);
      const face = unit([n[0] + round[0], n[1] + round[1], n[2] + round[2]]);
      const base = out.pos.length / 3;
      const bend = (luck(seed, 10) - 0.5) * 2;
      for (const [i, s] of [0, 0.55, 1].entries()) {
        const l = long * s;
        const up = lift * l * (1.6 - s * 0.6) - (lift < 0.6 ? (l * l) / (2 * ROUND) : 0) - 0.0015 + curl * l * 0.5 * s;
        const over = bend * l * (0.12 + curl) * s;
        const mid = [0, 1, 2].map((k) => root[k]! + way[k]! * l * (1 - curl * 0.55 * s) + n[k]! * up + side[k]! * over);
        const w = half * (1 - s) ** 0.6;
        const light = tone * (0.7 + 0.42 * s);
        for (const e of i === 2 ? [0] : [-1, 1]) {
          out.pos.push(mid[0]! + side[0] * w * e, mid[1]! + side[1] * w * e, mid[2]! + side[2] * w * e);
          // Rounded across, so each one catches its own line of light.
          out.normal.push(...unit([face[0] + side[0] * e * 0.55, face[1] + side[1] * e * 0.55, face[2] + side[2] * e * 0.55]));
          out.color.push(color[0] * light, color[1] * light, color[2] * light);
          out.finish.push(shine);
        }
      }
      index.push(base, base + 1, base + 2, base + 1, base + 3, base + 2, base + 2, base + 3, base + 4);
    }
  }
}

const eye = new THREE.Vector3();
const here = new THREE.Vector3();
/** Draws only as much hair as can be seen from where the camera is, and none at all in the shadow, which is the shape of the lump. */
export function hairy(mesh: THREE.Mesh): THREE.Mesh {
  const g = mesh.geometry;
  const { plain, far, solid, near } = (g.userData.hairs ?? {}) as { plain: number; far: number; solid: number; near: number };
  if (!plain && !near) return mesh;
  mesh.onBeforeRender = (renderer, _scene, camera) => {
    const away = eye.setFromMatrixPosition(camera.matrixWorld).distanceTo(here.setFromMatrixPosition(mesh.matrixWorld));
    const dots = (renderer.domElement.height * camera.projectionMatrix.elements[5]!) / (2 * Math.max(0.1, away));
    if (plain && dots < PLAIN) g.setDrawRange(0, plain + far);
    else if (near && dots > CLOSE) g.setDrawRange(plain + far, solid + near);
    else g.setDrawRange(plain, far + solid);
  };
  mesh.onBeforeShadow = () => (plain ? g.setDrawRange(0, plain) : g.setDrawRange(plain + far, solid));
  return mesh;
}

const DOWN: V3 = [0, -1, 0];
/** Ways to comb. */
export const COMB = {
  down: () => DOWN,
  /** From the crown outward and then down. */
  crown: (x: number, y: number, z: number): V3 => [x * 4, -0.25 - Math.max(0, 0.28 - y) * 6, (z + 0.03) * 4],
  /** Back over the ears, the way grease wants it. */
  back: (x: number, y: number): V3 => [x * 1.5, y > 0.24 ? 0 : -0.35, -1],
  /** Out from the middle, for brows and moustaches. */
  apart: (x: number): V3 => [Math.sign(x) || 1, -0.35, -0.3],
  /** Round and round, for curls: neighbors nearly agree, and a finger's width on nobody does. */
  swirl: (x: number, y: number, z: number): V3 => [Math.sin(y * 88 + z * 61), Math.sin(z * 83 + x * 67), Math.sin(x * 91 + y * 59)],
} as const;
