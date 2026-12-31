// One person from neck to ankle: the layers welded into one skin and hung on nine bones.

import * as THREE from 'three';
import type { CharacterLook } from '../sim/roster.ts';
import { ARMHOLE, SHEET } from './pattern.ts';
import { SKIN } from './heads.ts';
import { along, ARM, armAt, armRest, DOWN, FLOOR, hipOf, LEG, LEG_REST, OUT, sculptLayers, shoulderOf } from './layers.ts';
import { outfitOf } from './outfits.ts';
import { clamp01, Clay, cut, egg, type Field, type Hide, skinOf, smooth, toGeometry, type V3, weld } from './sculpt.ts';
import { clayMaterial, FINE } from './surface.ts';
import { tailor } from './tailor.ts';

// Bones: the body, then upper and lower arm on each side, then thigh and shin on each side.

type Weigh = (x: number, y: number, z: number, into: [number, number, number, number, number, number]) => void;

/** Which bones carry a point: up to three, with their shares. */
function bones(look: CharacterLook, legs: boolean): Weigh {
  // A hem moves with the trousers under it, or they come through it at every step. A skirt has no trousers.
  const hem = look.parts.includes('gown') ? -0.09 : 0;
  return (x, y, z, into) => {
    if (legs || y < hem) {
      const side = x < 0 ? 5 : 7;
      const t = (-0.03 - y) / LEG;
      const thigh = smooth(-0.02, 0.26, t) * smooth(0, 0.045, Math.abs(x));
      const shin = smooth(0.84, 1.16, t);
      into[0] = 0;
      into[1] = side;
      into[2] = side + 1;
      into[3] = 1 - thigh;
      into[4] = thigh * (1 - shin);
      into[5] = thigh * shin;
      return;
    }
    const { t, off, s } = armAt(look, x, y, z);
    const side = s < 0 ? 1 : 3;
    const arm = smooth(-0.22, 0.42, t) * smooth(0.17, 0.09, off);
    const fore = smooth(0.8, 1.2, t);
    into[0] = 0;
    into[1] = side;
    into[2] = side + 1;
    into[3] = 1 - arm;
    into[4] = arm * (1 - fore);
    into[5] = arm * fore;
  };
}

/** Farther than this from the middle of an arm it is somebody's side, in meters. */
const SLEEVE_FAR = 0.115;

/** Over 0 on a sleeve, under 0 on the chest and back, 0 along the armhole. */
function sewn(look: CharacterLook, x: number, y: number, z: number): number {
  const { t, off } = armAt(look, x, y, z);
  return Math.min((t - ARMHOLE) * ARM, SLEEVE_FAR - off);
}

type Sheet = 'none' | 'torso' | 'legs' | 'skirt';

/** Lays the cloth flat: where on the painted sheet each corner of each triangle is. Seams get their points twice. */
function spread(whole: Hide, sheet: Sheet, look: CharacterLook): { hide: Hide; uv: number[] } {
  const h = sheet === 'torso' ? cut(whole, (x, y, z) => sewn(look, x, y, z)) : whole;
  const out: Hide = { pos: [], normal: [], color: [], finish: [], index: [] };
  const uv: number[] = [];
  const made = new Map<number, number>();
  const P = h.pos;
  const place = (region: number, x: number, y: number, z: number): [number, number] => {
    if (sheet === 'none') return SHEET.bare;
    if (region === 2) {
      const { t, s } = armAt(look, x, y, z);
      const [ax, ay] = shoulderOf(look, s);
      const up = (x - ax) * s * DOWN + (y - ay) * OUT;
      return SHEET.sleeve(Math.abs(Math.atan2(z, up)) / Math.PI, t / 2);
    }
    if (sheet === 'legs') {
      const s = x < 0 ? -1 : 1;
      return SHEET.leg(Math.abs(Math.atan2(z, (x - s * 0.105) * s)) / Math.PI, (0.08 - y) / 1.0);
    }
    const front = region === 0 ? 1 : -1;
    const across = Math.atan2(x * front, z * front * 1.35) / Math.PI;
    return sheet === 'skirt' ? SHEET.leg(0.5 + across * 0.94, (0.08 - y) / 1.0) : SHEET.torso(front > 0, across, y);
  };
  for (let i = 0; i < h.index.length; i += 3) {
    const tri = [h.index[i]!, h.index[i + 1]!, h.index[i + 2]!];
    const mid = [0, 1, 2].map((a) => tri.reduce((sum, v) => sum + P[v * 3 + a]!, 0) / 3) as [number, number, number];
    let region = 0;
    if (sheet === 'torso') {
      region = sewn(look, ...mid) > 0 ? 2 : mid[2] < 0 ? 1 : 0;
    } else if (sheet === 'skirt') region = mid[2] < 0 ? 1 : 0;
    for (const v of tri) {
      const key = v * 3 + region;
      let at = made.get(key);
      if (at === undefined) {
        at = out.pos.length / 3;
        made.set(key, at);
        for (const part of ['pos', 'normal', 'color'] as const) out[part].push(h[part][v * 3]!, h[part][v * 3 + 1]!, h[part][v * 3 + 2]!);
        out.finish.push(h.finish[v]!);
        uv.push(...place(region, P[v * 3]!, P[v * 3 + 1]!, P[v * 3 + 2]!));
      }
      out.index.push(at);
    }
  }
  return { hide: out, uv };
}

export function buildFigure(look: CharacterLook, rig: { body: THREE.Bone; limbs: THREE.Bone[] }): THREE.SkinnedMesh {
  const wear = outfitOf(look);
  const w = look.wide ?? 1;
  const { skin, shirt, legs, skirt } = sculptLayers(look, wear);
  const parts = [skin, shirt, legs, skirt].filter((c): c is Clay => c !== null).map((c) => c.at);
  const chin = egg([0, 0.8, 0.02], [0.17, 0.17, 0.17]);
  const shade: Field = (x, y, z) => {
    let d = y > 0.4 ? chin(x, y, z) : 1;
    for (const f of parts) d = Math.min(d, f(x, y, z));
    return d;
  };
  const reach = 0.24 * w + 0.52;
  const cell = FINE ? 0.0205 : 0.03;
  /** Necks and wrists are thinner than sleeves. */
  const bare = FINE ? 0.0155 : 0.022;
  const white = (out: THREE.Color) => {
    out.setRGB(1, 1, 1);
  };
  const flesh = new THREE.Color(look.skin).multiplyScalar(SKIN);
  const cloth = { color: white, shade, depth: 0.85 };
  const gloss = wear.gloss ?? (look.shiny ? 0.4 : 0.88);
  const made: { hide: Hide; uv: number[]; low: boolean; stiff: boolean }[] = [];
  const add = (f: Field, lo: V3, hi: V3, finish: number, sheet: Sheet, c = cell, stiff = false) =>
    made.push({
      ...spread(
        skinOf(
          f,
          lo,
          hi,
          c,
          sheet === 'none'
            ? {
                color: (o, _x, y) => {
                  o.copy(flesh);
                  if (y < 0.6) o.multiplyScalar(0.97);
                },
                shade,
                depth: 0.85,
                finish,
              }
            : { ...cloth, finish },
        ),
        sheet,
        look,
      ),
      low: sheet === 'legs',
      stiff,
    });
  add(shirt.at, [-reach, -0.12, -0.27 * w], [reach, 0.7, 0.29 * w], gloss, 'torso');
  // The skin comes in pieces, so its grid does not have to cover the empty air between them.
  add(skin.at, [-0.24 * w, 0.3, -0.16], [0.24 * w, 0.74, 0.18], 0.7, 'none', wear.open ? cell : bare);
  for (const s of [-1, 1]) {
    const [near_, far] = [0.24 * w, reach];
    add(skin.at, [s < 0 ? -far : near_, 0.02, -0.09], [s < 0 ? -near_ : far, 0.5, 0.09], 0.7, 'none', bare);
  }
  if (legs) add(legs.at, [-0.3 * w, -0.97, -0.22], [0.3 * w, 0.06, 0.22], wear.gloss ?? (look.shiny ? 0.4 : 0.9), 'legs');
  if (look.shorts) add(skin.at, [-0.2, -0.95, -0.12], [0.2, -0.3, 0.12], 0.7, 'none', bare);
  if (skirt) add(skirt.at, [-0.48 * w, FLOOR - 0.03, -0.48 * w], [0.48 * w, 0.09, 0.48 * w], gloss, 'skirt', cell * 1.15, true);

  const all = weld(...made.map((m) => m.hide));
  const geo = toGeometry(all);
  geo.setAttribute(
    'uv',
    new THREE.Float32BufferAttribute(
      made.flatMap((m) => m.uv),
      2,
    ),
  );
  const count = all.pos.length / 3;
  const idx = new Uint8Array(count * 4);
  const share = new Float32Array(count * 4);
  const into: [number, number, number, number, number, number] = [0, 0, 0, 0, 0, 0];
  let v = 0;
  for (const m of made) {
    const weigh = bones(look, m.low);
    for (let i = 0; i < m.hide.pos.length; i += 3, v++) {
      if (m.stiff) {
        share[v * 4] = 1;
        continue;
      }
      weigh(m.hide.pos[i]!, m.hide.pos[i + 1]!, m.hide.pos[i + 2]!, into);
      for (let k = 0; k < 3; k++) {
        idx[v * 4 + k] = into[k]!;
        share[v * 4 + k] = clamp01(into[k + 3]!);
      }
    }
  }
  geo.setAttribute('skinIndex', new THREE.BufferAttribute(idx, 4));
  geo.setAttribute('skinWeight', new THREE.BufferAttribute(share, 4));

  const mesh = new THREE.SkinnedMesh(geo, clayMaterial(tailor(look, wear), wear.metal ?? 0, { of: 'body', ...wear.made, glitter: wear.glitter ?? 0 }));
  const joints: V3[] = [[0, 0, 0]];
  for (const s of [-1, 1]) {
    const S = shoulderOf(look, s);
    joints.push(S, along(S, armRest(s), ARM));
  }
  for (const s of [-1, 1]) {
    const H = hipOf(s);
    joints.push(H, along(H, LEG_REST, LEG));
  }
  const skeleton = new THREE.Skeleton(
    [rig.body, ...rig.limbs],
    joints.map(([x, y, z]) => new THREE.Matrix4().makeTranslation(-x, -y, -z)),
  );
  mesh.bind(skeleton, new THREE.Matrix4());
  mesh.userData.shirt = shirt.at;
  mesh.castShadow = true;
  // Its rest pose says nothing about where it is now.
  mesh.frustumCulled = false;
  return mesh;
}
