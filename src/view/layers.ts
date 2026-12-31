// What a person is made of, before anything is painted: skin, shirt, trousers and skirt, measured from the hips.

import type { CharacterLook } from '../sim/roster.ts';
import type { Outfit } from './outfits.ts';
import { Clay, egg, mix, smooth, tube, type V3 } from './sculpt.ts';

/** Bone lengths in meters. The animation counts on these. */
export const ARM = 0.29;
export const LEG = 0.44;
/** Arms are sculpted hanging halfway out, the middle of everything they will be asked to do. */
export const OUT = 0.74;
export const DOWN = Math.sqrt(1 - OUT * OUT);

export const shoulderOf = (look: CharacterLook, s: number): V3 => [s * (0.212 * (look.wide ?? 1) + 0.006), 0.5, -0.005];
export const hipOf = (s: number): V3 => [s * 0.105, -0.03, 0];
export const armRest = (s: number): V3 => [s * OUT, -DOWN, 0];
export const LEG_REST: V3 = [0, -1, 0];
export const along = (a: V3, d: V3, t: number): V3 => [a[0] + d[0] * t, a[1] + d[1] * t, a[2] + d[2] * t];

/** How far down the arm a point is, 0 the shoulder, 1 the elbow and 2 the wrist, and how far off its middle. */
export function armAt(look: CharacterLook, x: number, y: number, z: number): { t: number; off: number; s: number } {
  const s = x < 0 ? -1 : 1;
  const [ax, ay, az] = shoulderOf(look, s);
  const [px, py, pz] = [(x - ax) * s, y - ay, z - az];
  const t = px * OUT - py * DOWN;
  return { t: t / ARM, off: Math.sqrt(Math.max(0, px * px + py * py + pz * pz - t * t)), s };
}

/** Long lazy waves that never line up, for cloth that has been sat in. */
const drape = (x: number, y: number, z: number) => Math.sin(y * 34 + Math.sin(x * 19 + z * 23) * 1.8 + x * 11) * Math.sin(x * 15 - y * 9 + z * 21 + 1.3);
const near = (v: number, at: number, wide: number) => Math.exp(-(((v - at) / wide) ** 2));

export interface Layers {
  skin: Clay;
  shirt: Clay;
  legs: Clay | null;
  skirt: Clay | null;
}

/** How far down from the hips the legs of a pair of shorts part. */
const CROTCH = -0.17;
/** A shirt over trousers, front to back against side to side. Any flatter and the trousers show through it. */
const HEM_DEEP = 0.84;
/** The top of a thigh. */
const HIP = { at: (s: number): V3 => [hipOf(s)[0] * 0.98, -0.06, 0], r: (w: number) => 0.093 * mix(1, w, 0.7) };
/** How far a shirt hangs clear of what is under it, in meters. */
const ROOM = 0.012;
/** What trousers are sat on. */
const SEAT = {
  at: (s: number): V3 => [s * 0.075, -0.07, -0.05],
  size: (w: number, room: number): V3 => [0.08 * mix(1, w, 0.7) + room, 0.095 + room, 0.085 + room],
};
/** Where the hem of a skirt or a robe hangs, measured from the hips. */
export const FLOOR = -0.88;

export function sculptLayers(look: CharacterLook, wear: Outfit): Layers {
  const w = look.wide ?? 1;
  const big = Boolean(look.belly);
  const skin = new Clay();
  const shirt = new Clay();
  const loose = wear.loose ?? 1;
  skin.tube([0, 0.47, -0.02], [0, 0.73, 0.012], 0.066 * w ** 0.5, 0.058 * w ** 0.5);
  if (wear.open)
    skin
      .blob([0, 0.36, 0.0], [0.158 * w, 0.2, 0.112], 0.05)
      .blob([-0.05, 0.41, 0.07], [0.06, 0.045, 0.04], 0.03)
      .blob([0.05, 0.41, 0.07], [0.06, 0.045, 0.04], 0.03);

  shirt.blob([0, 0.37, 0], [0.183 * w, 0.2, 0.128], 0.06);
  if (big) shirt.blob([0, 0.19, 0.035], [0.208 * w, 0.215, 0.205], 0.09).tube([0, 0.1, 0.01], [0, -0.05, 0.01], 0.185 * w, 0.185 * w, 0.08, 0.9);
  else {
    // Thin people's trousers are no thinner from front to back, so their shirts are not either.
    const deep = HEM_DEEP / Math.min(1, w);
    shirt.tube([0, 0.3, 0], [0, 0.1, 0.004], 0.158 * w, 0.15 * w, 0.08, 0.74).tube([0, 0.1, 0.004], [0, -0.06, 0.004], 0.15 * w, 0.178 * w, 0.05, deep);
  }
  for (const s of [-1, 1]) {
    shirt.blob(SEAT.at(s), SEAT.size(w, ROOM), 0.05).blob(HIP.at(s), HIP.r(w) + ROOM, 0.05);
    const S = shoulderOf(look, s);
    const d = armRest(s);
    const [E, W] = [along(S, d, ARM), along(S, d, ARM * 2)];
    shirt.tube([s * 0.03, 0.575, -0.018], S, 0.052, 0.07 * mix(1, w, 0.6), 0.07);
    const thick = mix(1, w, 0.55);
    // Cut on its own and sewn on after: the cut that ends a sleeve would go on through the belly.
    const sleeve = new Clay();
    if (look.sleeves === false) {
      sleeve.tube(S, along(S, d, 0.19), 0.072 * thick, 0.071 * thick + 0.008, 0.05).slice(along(S, d, 0.175), d);
      skin
        .tube(along(S, d, 0.02), E, 0.056 * thick, 0.044 * thick, 0.03)
        .blob(along(S, d, 0.13), [0.055 * thick, 0.055 * thick, 0.058 * thick], 0.05)
        .tube(E, W, 0.044 * thick, 0.031, 0.03)
        .blob(along(E, d, 0.08), [0.048 * thick, 0.05 * thick, 0.046 * thick], 0.05);
    } else {
      const cuff = wear.cuff ?? 0.052;
      sleeve
        .tube(S, E, 0.07 * thick, 0.055 * loose, 0.05)
        .tube(E, along(E, d, 0.27), 0.055 * loose, cuff, 0.04)
        .slice(along(E, d, 0.255), d);
      skin.tube(along(E, d, 0.18), W, 0.034, 0.031, 0.02);
    }
    shirt.add(sleeve.at, 0.05);
  }
  if (wear.open) shirt.carve(tube([0, 0.66, 0.15], [0, 0.62 - wear.open, 0.16], 0.1, 0.004), 0.02);
  const hem = wear.hem ?? -0.045;
  shirt.slice([0, hem, 0], [0, -1, 0]);
  if (wear.neck === 'high') shirt.tube([0, 0.56, -0.01], [0, 0.665, 0.002], 0.078 * w ** 0.5, 0.074 * w ** 0.5, 0.02).slice([0, 0.67, 0], [0, 1, 0]);
  else shirt.carve(egg([0, 0.66, 0.012], [0.078 * w ** 0.5, 0.075, 0.08]), 0.012);
  const puff = wear.tight ? 0.35 : 1;
  shirt.rough((x, y, z) => {
    const { t, off } = armAt(look, x, y, z);
    const arm = smooth(0.1, 0.5, t) * smooth(0.16, 0.1, off);
    const ringed = Math.sin(t * 27 + Math.sin(z * 42 + y * 12) * 1.5) * (near(t, 1, 0.3) * 0.007 + near(t, 1.75, 0.18) * 0.006);
    const waist = Math.sin(y * 88 + Math.sin(x * 16 + z * 9) * 1.9) * near(y, hem + 0.09, 0.07) * 0.005;
    // Cloth pulls from the armpit to the button.
    const pull = Math.sin(Math.abs(x) * 58 + y * 44 + z * 8) * near(y, 0.33, 0.09) * near(Math.abs(x), 0.14, 0.05) * 0.004;
    const pleat = wear.knit ? Math.sin(y * 210) * 0.0016 : 0;
    return puff * (arm * (ringed + drape(x, y, z) * 0.002) + (1 - arm) * (waist + pull + drape(x, y, z) * 0.0035)) + pleat;
  });

  const skirted = look.parts.includes('gown');
  let skirt: Clay | null = null;
  if (skirted) {
    const flare = wear.skirt ?? 0.36;
    skirt = new Clay()
      .tube([0, 0.06, 0.004], [0, FLOOR - 0.1, 0.03], (big ? 0.2 : 0.155) * w, flare * w, 0.05, 0.92)
      .slice([0, FLOOR, 0], [0, -1, 0])
      .slice([0, 0.05, 0], [0, 1, 0]);
    skirt.rough((x, y, z) => {
      const low = smooth(0, -0.6, y);
      const turn = Math.atan2(x, z);
      return Math.sin(turn * 9 + Math.sin(y * 5) * 0.7) * 0.02 * low + Math.sin(turn * 17 + y * 6) * 0.008 * low;
    });
  }

  let legs: Clay | null = null;
  if (!skirted) {
    legs = new Clay().blob([0, -0.02, 0.0], [0.158 * w, 0.12, big ? 0.155 : 0.12], 0.05).tube([0, 0.03, 0], [0, -0.02, 0], 0.15 * w, 0.156 * w, 0.03, big ? 0.95 : 0.76);
    for (const s of [-1, 1]) {
      const H = hipOf(s);
      const [K, A] = [along(H, LEG_REST, LEG), along(H, LEG_REST, LEG * 2)];
      // Short legs keep their thighs apart whatever the width.
      legs.tube(HIP.at(s), K, HIP.r(w), look.shorts ? 0.088 : wear.flare ? 0.06 : 0.066, 0.035);
      legs.blob(SEAT.at(s), SEAT.size(w, 0), 0.05);
      if (look.shorts) {
        legs.slice([K[0], K[1] + 0.02, 0], [0, -1, 0]);
        skin
          .tube([K[0], K[1] + 0.12, 0], K, 0.062, 0.052, 0.03)
          .tube(K, A, 0.05, 0.036, 0.03)
          .blob([K[0], K[1] - 0.12, -0.018], [0.053, 0.1, 0.056], 0.05)
          .blob([K[0], K[1], 0.022], [0.04, 0.045, 0.034], 0.04);
      } else {
        legs.tube(K, A, wear.flare ? 0.06 : 0.063, wear.flare ?? 0.058, 0.03);
      }
    }
    // Two legs, not one: wide thighs would melt into each other down to the knee.
    if (look.shorts) legs.carve((x, y) => Math.max(Math.abs(x) - 0.014, y - CROTCH) * 0.8, 0.02);
    if (!look.shorts) legs.slice([0, -0.03 - LEG * 2 + 0.005, 0], [0, -1, 0]);
    const slack = wear.tight ? 0.3 : 1;
    legs.rough((x, y, z) => {
      const t = (-0.03 - y) / LEG;
      const stack = Math.sin(y * 105 + Math.sin(x * 40 + z * 31) * 1.8) * (near(t, 1, 0.13) * 0.005 + near(t, wear.flare ? 9 : 1.9, 0.16) * 0.008);
      const crotch = Math.sin(Math.abs(x) * 60 - y * 70) * near(y, -0.1, 0.06) * near(z, 0.1, 0.06) * 0.004;
      return slack * (stack + crotch + drape(x, y * 0.6, z) * 0.0028);
    });
  }
  return { skin, shirt, legs, skirt };
}
