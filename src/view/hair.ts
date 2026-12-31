// Hair, beards and brows, sculpted onto the skull in one piece with the grooves of a comb.

import * as THREE from 'three';
import type { CharacterLook, PartName } from '../sim/roster.ts';
import { Clay, clamp01, egg, mix, skinOf, smooth, type Field, type Hide, type V3 } from './sculpt.ts';
import type { Traits } from './heads.ts';
import { bristle, COMB, type Grow } from './strands.ts';
import { FINE } from './surface.ts';

const CELL = FINE ? 0.012 : 0.017;

/** A headband pulls the hair in where it sits. */
const banded = (c: Clay, look: CharacterLook): Clay =>
  look.parts.includes('headband') ? c.carve((x, y, z) => Math.max(Math.abs(y - 0.232 - z * 0.05) - 0.022, 0.178 - Math.hypot(x / 0.97, z + 0.018)), 0.02) : c;

/** Combed locks: sharp valleys and round ridges. */
const comb = (u: number, deep: number) => (Math.abs(Math.sin(u)) ** 0.6 - 0.6) * deep;
const curl = (x: number, y: number, z: number, f: number) =>
  Math.sin(x * f + Math.sin(y * f * 0.6) * 0.9) * Math.sin(y * f + 1.1 + Math.sin(z * f * 0.7)) * Math.sin(z * f + 2.3);

/** One tuft: its color, a shade darker in the grooves, and how dull it is. */
function tuft(clay: Clay | Field, color: number, lo: V3, hi: V3, finish = 0.62, cell = CELL): Hide {
  const base = new THREE.Color(color);
  // Black hair with no light in it is a hole in the picture.
  if (base.r + base.g + base.b < 0.05) base.lerp(new THREE.Color(0x6a5a70), 0.12);
  base.multiplyScalar(base.r + base.g + base.b > 1.9 ? 0.62 : 0.85);
  const root = base.clone().multiplyScalar(0.72);
  return skinOf(typeof clay === 'function' ? clay : clay.at, lo, hi, cell, {
    color: (o, x, y, z) => {
      o.copy(base).lerp(root, 0.5 + 0.5 * Math.sin(x * 61 + z * 47 + y * 13));
    },
    finish,
    depth: 0.8,
  });
}

const LONG: Grow = { way: COMB.crown, thick: 2.6, long: 0.062, wide: 0.004 };
const SHORT: Grow = { way: COMB.down, thick: 5, long: 0.03, wide: 0.0026, lift: 0.22, wild: 0.35 };
const FRIZZ: Grow = { way: COMB.swirl, thick: 5, long: 0.042, wide: 0.004, lift: 0.38, wild: 0.35, curl: 0.55 };

/** Everything a comb can reach: the skull without the face, ending behind the ears. */
const scalp = (puff = 1): Clay =>
  new Clay()
    .blob([0, 0.168, -0.022], [0.166 * puff, 0.176 * puff, 0.172 * puff], 0.03)
    .tube([0, 0.09, -0.11], [0, -0.01, -0.105], 0.07, 0.055, 0.04)
    .carve(egg([0, 0.085, 0.155], [0.128, 0.162, 0.135]), 0.035)
    .carve(egg([0, 0.02, 0.05], [0.24, 0.085, 0.11]), 0.03);

const HAIR: Partial<Record<PartName, (look: CharacterLook) => Hide[]>> = {
  mane: (o) => {
    const c = scalp(1.06).blob([0, 0.3, 0.02], [0.15, 0.075, 0.15], 0.05).blob([0.05, 0.315, 0.1], [0.09, 0.055, 0.06], 0.04, -0.35);
    for (const s of [-1, 1]) c.blob([s * 0.155, 0.17, -0.04], [0.05, 0.13, 0.09], 0.04);
    return [
      bristle(tuft(
        c.rough((x, y, z) => comb(Math.atan2(x, z + 0.05) * 13 + y * 14, 0.011)),
        o.hair,
        [-0.24, -0.08, -0.25],
        [0.24, 0.42, 0.22],
      ), LONG),
    ];
  },
  beehive: (o) => {
    const c = scalp(1.05).tube([0, 0.24, -0.03], [0.012, 0.58, -0.07], 0.172, 0.095, 0.05).blob([0, 0.27, 0.075], [0.135, 0.06, 0.08], 0.04);
    c.rough((x, y, z) => comb(y * 46 + Math.atan2(x, z + 0.04) * 1.5, 0.013) * smooth(0.18, 0.26, y));
    const curls = [-1, 1].map((s) => {
      const f: Field = (x, y, z) => {
        const a = y * 62;
        return Math.hypot(x - s * (0.158 + Math.cos(a) * 0.016), z - 0.055 - Math.sin(a) * 0.016, Math.max(0, y - 0.15, -0.1 - y)) - 0.017;
      };
      return bristle(tuft(f, o.hair, [s * 0.158 - 0.05, -0.14, 0], [s * 0.158 + 0.05, 0.19, 0.11], 0.4, 0.0095), { ...LONG, way: COMB.down, long: 0.045, lift: 0.04, wild: 0.1, thick: 11, wide: 0.003 });
    });
    return [bristle(tuft(c, o.hair, [-0.22, -0.08, -0.25], [0.22, 0.72, 0.2], 0.45), { ...LONG, way: (x, _y, z) => [z + 0.04, 0.03, -x], long: 0.05, lift: 0.05, wild: 0.12 }), ...curls];
  },
  pompadour: (o) => {
    const c = scalp(1.03)
      .blob([0, 0.325, 0.03], [0.142, 0.085, 0.15], 0.06)
      .tube([-0.075, 0.375, 0.135], [0.075, 0.385, 0.13], 0.078, 0.074, 0.06)
      .blob([0.02, 0.41, 0.17], [0.075, 0.05, 0.05], 0.05);
    c.rough((x, y, z) => comb(x * 62 + Math.sin(z * 14) * 1.3 + y * 6, 0.009));
    return [bristle(tuft(c, o.hair, [-0.22, -0.08, -0.24], [0.22, 0.52, 0.28], 0.4), { ...LONG, way: COMB.back, lift: 0.05, wild: 0.08, thick: 3 })];
  },
  perm: (o) => {
    const c = new Clay()
      .blob([0, 0.23, -0.05], [0.245, 0.22, 0.215], 0.05)
      .blob([0, 0.02, -0.09], [0.2, 0.14, 0.12], 0.08)
      .carve(egg([0, 0.075, 0.18], [0.125, 0.165, 0.17]), 0.04);
    c.rough((x, y, z) => curl(x, y, z, 58) * 0.034 + curl(y, z, x, 120) * 0.008);
    return [bristle(tuft(banded(c, o), o.hair, [-0.31, -0.18, -0.32], [0.31, 0.49, 0.22], 0.7, CELL * 1.05), FRIZZ)];
  },
  spikes: (o) => {
    const c = scalp(1.02);
    for (let i = 0; i < 17; i++) {
      const a = ((i % 7) - 3) * 0.42;
      const b = [0.35, -0.3, -0.95][Math.floor(i / 7)]!;
      const [x, y, z] = [Math.sin(a) * Math.cos(b * 0.6), Math.cos(a) * Math.cos(b * 0.8), Math.sin(b)];
      const long = 0.3 + ((i * 37) % 11) * 0.009;
      c.tube([x * 0.12, 0.17 + y * 0.12, z * 0.11 - 0.02], [x * long, 0.17 + y * long, z * long * 0.9 - 0.02], 0.052, 0.003, 0.028);
    }
    return [
      bristle(tuft(
        c.rough((x, y, z) => comb(Math.atan2(x, y - 0.1) * 20 + z * 40, 0.006)),
        o.hair,
        [-0.42, -0.08, -0.4],
        [0.42, 0.58, 0.2],
        0.5,
      ), { ...LONG, way: (x, y, z) => [x, y - 0.12, z], long: 0.05, wild: 0.1 }),
    ];
  },
  afro: (o) => {
    const c = new Clay()
      .blob([0, 0.25, -0.055], [0.285, 0.265, 0.25], 0.05)
      .carve(egg([0, 0.08, 0.19], [0.128, 0.165, 0.18]), 0.05)
      .carve(egg([0, -0.09, 0], [0.32, 0.09, 0.3]), 0.06);
    return [
      bristle(tuft(
        c.rough((x, y, z) => curl(x, y, z, 105) * 0.016 + curl(z, x, y, 61) * 0.012),
        o.hair,
        [-0.33, -0.08, -0.34],
        [0.33, 0.55, 0.22],
        0.95,
        CELL * 1.1,
      ), { ...FRIZZ, long: 0.024, thick: 5, wide: 0.0028, lift: 0.5, wild: 0.7 }),
    ];
  },
  mop: (o) => {
    const c = new Clay()
      .blob([0, 0.18, -0.015], [0.194, 0.185, 0.2], 0.04)
      .tube([0, 0.13, -0.06], [0, 0.02, -0.075], 0.165, 0.14, 0.04)
      .carve(egg([0, 0.045, 0.165], [0.118, 0.142, 0.13]), 0.025)
      .carve(egg([0, -0.075, 0.06], [0.3, 0.09, 0.2]), 0.03);
    return [
      bristle(tuft(
        banded(c, o).rough((x, y, z) => comb(Math.atan2(x, z + 0.02) * 11 + Math.sin(y * 20) * 0.7, 0.014)),
        o.hair,
        [-0.24, -0.15, -0.26],
        [0.24, 0.4, 0.22],
      ), LONG),
    ];
  },
  bun: (o) => {
    const c = scalp(1.02).rough((x, y, z) => comb(Math.atan2(x, y - 0.1) * 13 + z * 5, 0.007));
    const knot = new Clay().blob([0, 0.385, -0.075], [0.088, 0.072, 0.085], 0.02);
    knot.rough((x, y, z) => comb(Math.atan2(x, z + 0.075) * 3 + (y - 0.38) * 60, 0.012));
    return [bristle(tuft(c, o.hair, [-0.2, -0.08, -0.23], [0.2, 0.37, 0.18]), { ...LONG, way: (x, y, z) => [-x, 0.4 - y, -0.075 - z], long: 0.05, lift: 0.05, wild: 0.12 }), bristle(tuft(knot, o.hair, [-0.11, 0.29, -0.18], [0.11, 0.48, 0.03]), { ...LONG, way: (x, _y, z) => [z + 0.075, 0.02, -x], long: 0.04, wild: 0.15 })];
  },
  combover: (o) => {
    const c = new Clay();
    for (const s of [-1, 1]) c.blob([s * 0.142, 0.14, -0.045], [0.026, 0.06, 0.09], 0.03).blob([s * 0.08, 0.08, -0.14], [0.08, 0.07, 0.045], 0.05);
    for (let i = 0; i < 6; i++) {
      const z = -0.07 + i * 0.03;
      let p: V3 = [-0.148, 0.2, z];
      for (let k = 1; k <= 6; k++) {
        const a = -1.15 + (k / 6) * 2.3;
        const q: V3 = [Math.sin(a) * 0.164, 0.158 + Math.cos(a) * 0.173, z + Math.sin(k + i) * 0.007];
        c.tube(p, q, 0.0085, 0.0085, 0.008);
        p = q;
      }
    }
    return [bristle(tuft(c, o.hair, [-0.19, 0, -0.21], [0.19, 0.36, 0.12], 0.5, CELL * 0.8), { ...LONG, way: (x, y) => [Math.max(0.02, y - 0.158), -x, 0], long: 0.05, lift: 0.02, wild: 0.08, wide: 0.0026, thick: 4 })];
  },
  curtain: (o) => {
    const c = new Clay()
      .blob([0, 0.2, -0.015], [0.185, 0.165, 0.185], 0.05)
      .tube([0, 0.17, -0.005], [0, -0.21, 0.0], 0.186, 0.172, 0.06, 0.96)
      .carve((x, y, z) => y + 0.19 + Math.sin(Math.atan2(x, z) * 9) * 0.035, 0.01);
    c.rough((x, y, z) => comb(Math.atan2(x, z) * 12 + Math.sin(y * 13 + x * 8) * 0.8, 0.02 * smooth(0.36, 0.24, y)));
    return [bristle(tuft(c, o.hair, [-0.23, -0.27, -0.23], [0.23, 0.4, 0.23], 0.55), { ...LONG, long: 0.09, wild: 0.14 })];
  },
  widow: (o) => {
    const c = scalp(1.03).tube([0, 0.3, 0.08], [0, 0.222, 0.142], 0.05, 0.007, 0.03);
    return [
      bristle(tuft(
        c.rough((x, y, z) => comb(x * 70 + z * 6, 0.008) * smooth(-0.1, 0.1, y)),
        o.hair,
        [-0.2, -0.08, -0.22],
        [0.2, 0.38, 0.19],
        0.4,
      ), { ...LONG, way: COMB.back, lift: 0.04, wild: 0.08, thick: 3 }),
    ];
  },
  braids: (o) => {
    const c = new Clay();
    for (const s of [-1, 1])
      for (let i = 0; i < 7; i++) {
        const y = 0.03 - i * 0.05;
        c.blob([s * (0.168 + i * 0.004), y, 0.045 + i * 0.004], [0.036 - i * 0.002, 0.037, 0.03], 0.012, i % 2 ? 0.55 : -0.55);
      }
    const ties = new Clay();
    for (const s of [-1, 1]) ties.tube([s * 0.192, -0.292, 0.07], [s * 0.193, -0.312, 0.071], 0.026, 0.026, 0.01);
    return [bristle(tuft(c, o.hair, [-0.25, -0.34, 0], [0.25, 0.09, 0.13]), { ...SHORT, long: 0.035, lift: 0.1 }), tuft(ties, 0xb3231c, [-0.24, -0.35, 0.02], [0.24, -0.25, 0.12], 0.6)];
  },
  sideburns: (o) => {
    const c = new Clay();
    for (const s of [-1, 1]) c.tube([s * 0.148, 0.19, 0.03], [s * 0.13, 0.045, 0.066], 0.02, 0.033, 0.02);
    return [
      bristle(tuft(
        c.rough((_x, y, z) => comb(z * 95 + y * 25, 0.006)),
        o.hair,
        [-0.2, -0.02, -0.02],
        [0.2, 0.22, 0.13],
        0.7,
        CELL * 0.85,
      ), SHORT),
    ];
  },
  moustache: (o) => {
    const c = new Clay();
    for (const s of [-1, 1])
      c.tube([s * 0.006, 0.07, 0.178], [s * 0.052, 0.06, 0.168], 0.022, 0.024, 0.014).tube([s * 0.052, 0.06, 0.168], [s * 0.1, 0.03, 0.134], 0.024, 0.008, 0.014);
    return [
      bristle(tuft(
        c.rough((x, y) => comb(Math.abs(x) * 55 - y * 130, 0.006)),
        o.hair,
        [-0.13, 0.0, 0.09],
        [0.13, 0.11, 0.22],
        0.7,
        CELL * 0.75,
      ), { ...SHORT, way: (x) => [Math.sign(x) * 0.55, -0.8, 0.25], long: 0.034, thick: 9 }),
    ];
  },
  handlebar: (o) => {
    const c = new Clay();
    for (const s of [-1, 1])
      c.tube([s * 0.005, 0.068, 0.186], [s * 0.06, 0.064, 0.172], 0.014, 0.015, 0.012)
        .tube([s * 0.06, 0.064, 0.172], [s * 0.106, 0.077, 0.148], 0.014, 0.009, 0.012)
        .tube([s * 0.106, 0.077, 0.148], [s * 0.122, 0.106, 0.143], 0.009, 0.006, 0.01)
        .tube([s * 0.122, 0.106, 0.143], [s * 0.104, 0.122, 0.148], 0.006, 0.003, 0.008);
    return [bristle(tuft(c, o.hair, [-0.14, 0.03, 0.09], [0.145, 0.145, 0.22], 0.4, CELL * 0.7), { ...SHORT, way: (x, y) => [Math.sign(x), y > 0.075 ? 1.4 : 0, -0.3], long: 0.028, lift: 0.05, wild: 0.12, thick: 9 })];
  },
  beard: (o) => [bushy(o.hair, 0.09, 0.034)],
  longbeard: (o) => [bushy(o.hair, 0.4, 0.04)],
};

/** A beard with a hole for the mouth, drawn out to a point as long as asked. It moves with the jaw. */
function bushy(color: number, long: number, thick: number): Hide {
  const c = new Clay().blob([0, -0.03, 0.055], [0.125 + thick * 0.5, 0.105, 0.108], 0.05);
  for (const s of [-1, 1])
    c.tube([s * 0.146, 0.13, 0.03], [s * 0.115, 0.0, 0.065], 0.016, 0.055, 0.04).tube([s * 0.012, 0.071, 0.168], [s * 0.08, 0.034, 0.138], 0.017, 0.022, 0.02);
  c.tube([0, -0.08, 0.085], [0, -0.09 - long, 0.095], 0.1, long > 0.2 ? 0.012 : 0.05, 0.05, 0.75);
  c.carve(egg([0, 0.034, 0.17], [0.056, 0.024, 0.1]), 0.012).carve(egg([0, 0.12, 0.13], [0.11, 0.075, 0.1]), 0.02);
  c.rough((x, y, z) => comb(Math.atan2(x, z) * 15 + Math.sin(y * 24 + x * 10) * 1.1, 0.013) + Math.sin(y * 60 + x * 20) * 0.003);
  return bristle(tuft(c, color, [-0.2, -0.14 - long, -0.06], [0.2, 0.16, 0.2], 0.75), { ...SHORT, way: (x, _y, z) => [x * 2.2, -1, z * 1.5], long: long > 0.2 ? 0.065 : 0.045, thick: 8, wide: 0.003 });
}

export function buildHair(part: PartName, look: CharacterLook): Hide[] {
  return HAIR[part]?.(look) ?? [];
}

/** What shows under a hat, on the sides and at the back. */
export function buildHatHair(look: CharacterLook): Hide {
  const c = scalp(1.0)
    .slice([0, 0.25, 0], [0, 1, 0], 0.02)
    .rough((x, y, z) => comb(Math.atan2(x, z + 0.03) * 15 + y * 8, 0.008));
  return bristle(tuft(c, look.hair, [-0.19, -0.07, -0.22], [0.19, 0.27, 0.16]), { ...LONG, long: 0.045 });
}

/** Brows for everybody with a face: the cheapest way to have an opinion. */
export function buildBrows(look: CharacterLook, t: Traits): Hide {
  const c = new Clay();
  const thick = mix(0.0045, 0.0085, look.parts.includes('lashes') ? 0 : t.brow);
  const tilt = mix(0.018, -0.016, clamp01(t.tired * 1.2));
  for (const s of [-1, 1])
    c.tube([s * 0.024, 0.205 - tilt, 0.161], [s * 0.066, 0.214 + tilt * 0.4, 0.156], thick, thick * 1.05, 0.008).tube(
      [s * 0.066, 0.214 + tilt * 0.4, 0.156],
      [s * 0.108, 0.198 + tilt * 0.6, 0.118],
      thick,
      thick * 0.45,
      0.008,
    );
  return bristle(tuft(
    c.rough((x, y) => comb(Math.abs(x) * 160 - y * 120, 0.003)),
    new THREE.Color(look.hair).multiplyScalar(0.8).getHex(),
    [-0.12, 0.16, 0.07],
    [0.12, 0.25, 0.19],
    0.8,
    CELL * 0.6,
  ), { ...SHORT, way: (x) => [Math.sign(x), Math.abs(x) < 0.05 ? 0.55 : 0.05, 0.1], long: 0.021, wide: 0.0017, thick: 26, lift: 0.3 });
}

/** One swinging bunch of a long mane, hanging from its root at the origin. */
export function lockHide(color: number, seed: number): Hide {
  const c = new Clay();
  for (let i = 0; i < 3; i++) {
    const [x, z, long] = [(i - 1) * 0.038, Math.sin(seed + i * 2) * 0.018, 0.33 + Math.sin(seed * 3 + i) * 0.05];
    const mid: V3 = [x * 1.5 + Math.sin(seed + i) * 0.02, -long * 0.5, z + 0.012];
    c.tube([x * 0.5, 0.01, z * 0.4], mid, 0.036, 0.034, 0.018).tube(mid, [x * 1.9 + Math.sin(seed * 2 + i) * 0.03, -long, z - 0.014], 0.034, 0.005, 0.018);
  }
  return bristle(tuft(
    c.rough((x, y, z) => comb(x * 90 + Math.sin(y * 18) * 1.2 + z * 30, 0.007)),
    color,
    [-0.16, -0.42, -0.08],
    [0.16, 0.06, 0.08],
    0.55,
    CELL * 1.1,
  ), { ...LONG, way: COMB.down, long: 0.075, thick: 2.2 });
}
