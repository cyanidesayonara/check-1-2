// Hands that hold things, and shoes. Hands point along y like the forearm that carries them, with the palm facing z.

import * as THREE from 'three';
import { SKIN } from './heads.ts';
import { Clay, skinOf, smooth, toGeometry, weld, type V3 } from './sculpt.ts';
import { clayMaterial, FINE } from './surface.ts';

/** rest: hanging loose. fist: round a stick, a neck or a stand. keys: playing. open: pleading. point: blaming. */
export type Grip = 'rest' | 'fist' | 'keys' | 'open' | 'point';

/** How far each finger bends at the knuckle and at the two joints after it, in radians. */
const BEND: Record<Grip, readonly [number, number]> = { rest: [0.45, 0.4], fist: [1.25, 1.25], keys: [0.75, 0.45], open: [0.06, 0.1], point: [1.3, 1.35] };
const THUMB: Record<Grip, readonly [V3, V3]> = {
  rest: [
    [0.043, 0.055, 0.022],
    [0.04, 0.09, 0.034],
  ],
  fist: [
    [0.036, 0.05, 0.042],
    [0.008, 0.075, 0.058],
  ],
  keys: [
    [0.052, 0.05, 0.02],
    [0.056, 0.085, 0.032],
  ],
  open: [
    [0.06, 0.042, 0.008],
    [0.086, 0.07, 0.012],
  ],
  point: [
    [0.036, 0.05, 0.04],
    [0.006, 0.07, 0.054],
  ],
};

/** The last bone of a finger, which carries the nail, and how big the nail is. */
const LAST = 0.018;
const NAIL = 0.0085;
const made = new Map<string, THREE.BufferGeometry>();

/** side is where the thumb is: a left hand held up, palm out, has it toward minus x. */
function handGeometry(grip: Grip, side: number, skin: number): THREE.BufferGeometry {
  const key = `${grip}|${side}|${skin}`;
  const known = made.get(key);
  if (known) return known;
  const c = new Clay()
    .tube([0, -0.035, 0], [0, 0.015, 0], 0.03, 0.031, 0.02)
    .blob([0, 0.045, -0.002], [0.042, 0.042, 0.021], 0.025)
    .blob([side * 0.022, 0.028, 0.012], [0.021, 0.03, 0.018], 0.018);
  const [knuckle, joint] = BEND[grip];
  const nails: { at: V3; back: V3 }[] = [];
  const knuckles: V3[] = [];
  for (let i = 0; i < 4; i++) {
    const x = side * (0.031 - i * 0.0205);
    const long = [0.95, 1.06, 1, 0.8][i]!;
    const straight = grip === 'point' && i === 0;
    let at: V3 = [x, 0.076 - Math.abs(i - 1.2) * 0.004, 0];
    let turn = straight ? 0.05 : knuckle * (1 + (i - 1.5) * 0.06);
    const spread = side * (grip === 'open' ? 0.16 : 0.05) * (1.4 - i);
    for (const [len, a, b] of [
      [0.036, 0.0128, 0.0118],
      [0.026, 0.0118, 0.0108],
      [LAST, 0.0108, 0.0095],
    ] as const) {
      const L = len * long;
      const next: V3 = [at[0] + Math.sin(spread) * L * Math.cos(turn), at[1] + Math.cos(turn) * L, at[2] + Math.sin(turn) * L];
      c.tube(at, next, a, b, 0.006);
      if (len === LAST) nails.push({ at: [next[0], next[1] + Math.sin(turn) * b, next[2] - Math.cos(turn) * b], back: next });
      else knuckles.push(next);
      at = next;
      turn += straight ? 0.05 : joint;
    }
  }
  const [t1, t2] = THUMB[grip];
  c.tube([side * 0.024, 0.012, 0.008], [side * t1[0], t1[1], t1[2]], 0.0165, 0.0145, 0.012).tube(
    [side * t1[0], t1[1], t1[2]],
    [side * t2[0], t2[1], t2[2]],
    0.0142,
    0.0115,
    0.006,
  );
  const color = new THREE.Color(skin).multiplyScalar(SKIN);
  const warm = color.clone().lerp(new THREE.Color(0xc8402c), 0.28);
  const nail = color.clone().lerp(new THREE.Color(0xe8b9a6), 0.55);
  const off = (p: V3, x: number, y: number, z: number) => Math.hypot(p[0] - x, p[1] - y, p[2] - z);
  const onNail = (x: number, y: number, z: number) => nails.some((n) => off(n.at, x, y, z) < NAIL && off(n.at, x, y, z) < off(n.back, x, y, z));
  const geo = toGeometry(
    skinOf(c.at, [-0.115, -0.06, -0.05], [0.115, 0.2, 0.13], FINE ? 0.0064 : 0.012, {
      // Knuckles and fingertips are pinker than the back of the hand.
      color: (out, x, y, z) => {
        if (FINE && onNail(x, y, z)) out.copy(nail);
        else out.copy(color).lerp(warm, 0.12 + 0.5 * smooth(0.06, 0.1, y) + (knuckles.some((k) => off(k, x, y, z) < 0.0135) ? 0.3 : 0));
      },
      finish: (x, y, z) => (FINE && onNail(x, y, z) ? 0.42 : 0.7),
      depth: 0.8,
    }),
  );
  geo.userData.shared = true;
  made.set(key, geo);
  return geo;
}

export class Hand {
  readonly mesh: THREE.Mesh;
  private grip: Grip = 'rest';
  private readonly side: number;
  private readonly skin: number;

  /** s is the side of the body, 1 for the left hand. */
  constructor(s: number, skin: number, gauntlet = false) {
    this.side = -s;
    this.skin = skin;
    this.mesh = new THREE.Mesh(handGeometry('rest', this.side, skin), gauntlet ? clayMaterial(null, 0.75) : clayMaterial(null, 0, { of: 'flesh' }));
    this.mesh.castShadow = FINE;
  }

  hold(grip: Grip): void {
    if (grip === this.grip) return;
    this.grip = grip;
    this.mesh.geometry = handGeometry(grip, this.side, this.skin);
  }
}

/** The middle of what a fist is closed round, from the wrist. */
export const IN_FIST: V3 = [0, 0.082, 0.028];
/** Where hands go, along a guitar: over the pickups, and on the neck between the first fret and the last. */
export const STRUM = 0.02;
export const NECK = [0.36, 0.64] as const;

export function buildShoe(color: number | undefined, side: number): THREE.Mesh {
  const key = `shoe|${side}|${color}`;
  let geo = made.get(key);
  if (!geo) {
    geo = shoeGeometry(color, side);
    geo.userData.shared = true;
    made.set(key, geo);
  }
  const mesh = new THREE.Mesh(geo, clayMaterial());
  mesh.castShadow = FINE;
  mesh.receiveShadow = true;
  return mesh;
}

function shoeGeometry(color: number | undefined, side: number): THREE.BufferGeometry {
  const boot = color !== undefined;
  const hex = color ?? 0x24222a;
  const upper = new Clay()
    .blob([side * 0.004, 0.044, 0.128], [0.054, 0.04, 0.062], 0.03)
    .tube([0, 0.056, 0.09], [0, 0.07, 0], 0.045, 0.052, 0.04)
    .blob([0, 0.06, -0.022], [0.049, 0.056, 0.05], 0.03)
    .tube([0, 0.08, -0.012], [0, boot ? 0.2 : 0.125, -0.012], 0.053, boot ? 0.066 : 0.056, 0.03)
    .slice([0, boot ? 0.2 : 0.128, 0], [0, 1, 0], 0.012)
    .slice([0, 0.018, 0], [0, -1, 0]);
  const wrinkle = (x: number, y: number, z: number) =>
    Math.sin(z * 170 + Math.sin(x * 60) * 1.2) * 0.0022 * Math.exp(-(((z - 0.075) / 0.035) ** 2)) * (y > 0.06 ? 1 : 0) +
    (boot ? Math.sin(y * 90 + x * 30) * 0.003 * (y > 0.1 ? 1 : 0) : 0);
  upper.rough(wrinkle);
  const sole = new Clay()
    .tube([side * 0.002, 0.012, 0.118], [0, 0.012, -0.018], 0.062, 0.052, 0.02)
    .slice([0, 0.03, 0], [0, 1, 0], 0.006)
    .slice([0, 0.001, 0], [0, -1, 0], 0.004);
  if (boot) sole.carve((x, y, z) => Math.max(Math.abs(z - 0.045) - 0.022, y - 0.014, Math.abs(x) - 0.1), 0.008);
  const lace = (x: number, y: number, z: number) => !boot && y > 0.074 && Math.abs(x) < 0.026 && z > 0.02 && z < 0.105 && Math.sin(z * 300) > 0.2;
  const main = new THREE.Color(hex);
  const pale = new THREE.Color(0xcfc7b6);
  const rubber = new THREE.Color(boot ? 0x1d191b : 0xc9c1b0);
  const cell = FINE ? 0.0115 : 0.0165;
  const box: [V3, V3] = [
    [-0.09, -0.01, -0.1],
    [0.09, 0.23, 0.21],
  ];
  return toGeometry(
    weld(
      skinOf(upper.at, ...box, cell, {
        color: (o, x, y, z) => {
          o.copy(lace(x, y, z) ? pale : main);
        },
        finish: boot ? 0.36 : 0.62,
        depth: 0.8,
      }),
      skinOf(sole.at, ...box, cell, {
        color: (o) => {
          o.copy(rubber);
        },
        finish: 0.85,
      }),
    ),
  );
}
