// The one real head everybody wears: read from a file, bent into a cartoon and given a face of its own.
// The file is made by people/heads.mjs. Here centimeters turn into meters from the top of the neck.

import * as THREE from 'three';
import type { CharacterLook } from '../sim/roster.ts';
import { clamp01, mix, smooth } from './sculpt.ts';
import { clayMaterial, FINE } from './surface.ts';

/** What a face can do. The numbers are the places of the morph targets. */
export const MOVE = { jaw: 0, round: 1, smile: 2, frown: 3, blink: 4, down: 5, up: 6, squint: 7 } as const;
export type Move = keyof typeof MOVE;
const MOVES = Object.keys(MOVE) as Move[];

interface Packed {
  at: number;
  scale: number;
}
interface Header {
  vertices: number;
  few: number;
  base: Packed;
  faces: Packed[];
  moves: Record<Move, Packed>;
  uv: number;
  kind: number;
  lips: number;
  lids: number;
  light: number;
  beard: number;
  index: Record<'coarse' | 'mouth' | 'teeth' | 'lashes' | 'fine', { at: number; count: number }>;
  eye: { at: [number, number, number]; r: number };
}
interface Store {
  count: number;
  base: Float32Array;
  faces: Float32Array[];
  moves: Float32Array[];
  uv: Uint16Array;
  kind: Uint8Array;
  lips: Uint8Array;
  lids: Uint8Array;
  light: Uint8Array;
  beard: Uint8Array;
  index: Uint16Array;
  eye: Header['eye'];
  skin: THREE.MeshStandardMaterial;
}
/** How far down a lid comes in a blink, at least, in centimeters. The lower lid hardly moves. */
const LID_FALLS = 0.8;
let store: Store | null = null;

/** The picture keeps this much of its range for plain skin, so blushes and highlights have somewhere to go. */
export const ROOM = 0.72;
/** Pores and creases at full strength belong in a passport photo. */
const BUMPS = 0.3;

export async function loadHeads(): Promise<void> {
  const picture = async (url: string, color: boolean) => {
    const t = await new THREE.TextureLoader().loadAsync(url);
    if (color) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  };
  const [buf, map, bumps] = await Promise.all([
    fetch(new URL('../../assets/people/heads.bin', import.meta.url).href).then((r) => {
      if (!r.ok) throw new Error(`heads.bin: ${r.status}`);
      return r.arrayBuffer();
    }),
    picture(new URL('../../assets/people/skin.webp', import.meta.url).href, true),
    picture(new URL('../../assets/people/skin-bumps.webp', import.meta.url).href, false),
  ]);
  const skin = clayMaterial(map);
  skin.normalMap = bumps;
  skin.normalScale.setScalar(BUMPS);
  readHeads(buf, skin);
}

/** Only the lashes that fall in a blink. The lower ones sink into eyes this big and come out as smudges. */
function upperLashes(index: Uint16Array, blink: Float32Array): number[] {
  const out: number[] = [];
  for (let i = 0; i < index.length; i += 3) {
    const corners = [index[i]!, index[i + 1]!, index[i + 2]!];
    if (corners.every((v) => blink[v * 3 + 1]! < -LID_FALLS / 2)) out.push(...corners);
  }
  return out;
}

/** Unpacks the file. A phone takes the first points only, which make a head of their own. */
export function readHeads(buf: ArrayBuffer, skin: THREE.MeshStandardMaterial, fine = FINE): void {
  const size = new DataView(buf).getUint32(0, true);
  const h = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, size))) as Header;
  const at = 4 + size;
  const count = fine ? h.vertices : h.few;
  const open = (p: Packed, Kind: Int8ArrayConstructor | Int16ArrayConstructor) => Float32Array.from(new Kind(buf, at + p.at, count * 3), (v) => v * p.scale);
  const bytes = (o: number) => new Uint8Array(buf, at + o, count);
  const part = (k: keyof Header['index']) => new Uint16Array(buf, at + h.index[k].at, h.index[k].count);
  const blink = open(h.moves.blink, Int8Array);
  store = {
    count,
    base: open(h.base, Int16Array),
    faces: h.faces.map((f) => open(f, Int8Array)),
    moves: MOVES.map((m) => open(h.moves[m], Int8Array)),
    uv: new Uint16Array(buf, at + h.uv, count * 2),
    kind: bytes(h.kind),
    lips: bytes(h.lips),
    lids: bytes(h.lids),
    light: bytes(h.light),
    beard: bytes(h.beard),
    index: Uint16Array.from(
      [fine ? ('fine' as const) : ('coarse' as const), 'mouth' as const, 'teeth' as const].flatMap((k) => [...part(k)]).concat(upperLashes(part('lashes'), blink)),
    ),
    eye: h.eye,
    skin,
  };
}

/** What makes one face not the next: every number from 0 to 1, mix from 0 to 8. */
export interface Traits {
  nose: number;
  long: number;
  jaw: number;
  cheek: number;
  brow: number;
  tired: number;
  lips: number;
  mix: number;
  lashes: boolean;
}

/** Where the eyes are, for whatever is worn over them. */
export const EYE = { x: 0.066, y: 0.155, z: 0.106, r: 0.046 } as const;
/** Skin is painted this much darker than its color says, or a spotlight bleaches it. */
export const SKIN = 0.74;

export function traitsOf(look: CharacterLook): Traits {
  const seed = (look.skin ^ (look.shirt * 7) ^ (look.hair * 3)) >>> 0;
  const roll = (salt: number) => {
    const v = Math.sin((seed % 9973) * 12.9898 + salt * 78.233) * 43758.5453;
    return v - Math.floor(v);
  };
  const round = look.belly ? 0.35 : 0;
  return {
    nose: roll(1),
    long: roll(2),
    jaw: clamp01(roll(3) * 0.75 + round),
    cheek: clamp01(roll(4) * 0.7 + round),
    brow: roll(5),
    tired: roll(6),
    lips: look.parts.includes('lashes') ? 1 : roll(7) * 0.5,
    mix: roll(8) * 7.99,
    lashes: look.parts.includes('lashes'),
  };
}

/** Meters for a centimeter: across, up and out. Faces are wide and short here, which is most of the joke. */
const [ACROSS, UP, OUT] = [0.02, 0.0172, 0.018];
const EYE_Y = 0.155;
const EYE_Z = 0.106;
/** Eyes this much over life size, fading out over this many eyeballs. */
const BIG_EYES = 0.5;
/** How far a face goes from the average one toward its own. Over 1 is a caricature. */
const CARICATURE = 1.2;

const SKULL = [0.15, 0.163, 0.157] as const;

export interface Bend {
  (x: number, y: number, z: number): [number, number, number];
}

/** Bends the head in meters. The same bend on a moved face gives the movement, so lids still meet and lips still seal. */
function bendFor(t: Traits, eye: [number, number, number], r: number): Bend {
  const nose = mix(0.05, 1.1, t.nose);
  const [jaw, cheek, long] = [mix(-0.12, 0.2, t.jaw), mix(-0.02, 0.2, t.cheek), mix(-0.05, 0.13, t.long)];
  return (x, y, z) => {
    let [px, py, pz] = [x * ACROSS, EYE_Y + (y - eye[1]) * UP, EYE_Z + (z - eye[2]) * OUT];
    // Real necks are nearly as wide as real heads. Under a cartoon head that is a bull.
    const under = smooth(0, 0.07, mix(0.012, -0.058, clamp01((pz + 0.02) / 0.16)) - py);
    px *= 1 - under * 0.36;
    pz = mix(pz, -0.035 + (pz + 0.035) * 0.62, under);
    const low = smooth(0.12, -0.02, py) * (1 - under);
    px *= 1 + jaw * low;
    py -= long * low * 0.1;
    const s = Math.sign(px);
    const round = Math.exp(-(((Math.abs(px) - 0.088) / 0.05) ** 2) - ((py - 0.07) / 0.05) ** 2) * smooth(-0.02, 0.07, pz);
    px += s * round * cheek * 0.07;
    pz += round * cheek * 0.08;
    // The nose grows from where it meets the lip.
    const snout = Math.exp(-((px / 0.036) ** 2) - ((py - 0.088) / 0.045) ** 2) * smooth(0.12, 0.165, pz);
    px *= 1 + snout * nose * 0.75;
    pz += snout * nose * 0.045;
    py += snout * nose * (py - 0.09) * 0.4;
    const [ex, ey, ez] = [px - s * eye[0] * ACROSS, py - EYE_Y, pz - EYE_Z];
    const ball = r * OUT;
    const near = 1 + BIG_EYES * smooth(2.4, 1.0, Math.hypot(ex, ey, ez) / ball);
    // Eyeballs are round however short the head is.
    [px, py, pz] = [s * eye[0] * ACROSS + ex * near, EYE_Y + ey * mix(1, OUT / UP, clamp01(near - 1)) * near, EYE_Z + ez * near];
    // Hats and hair are fitted to an egg. The skull stays inside it, apart from the ears.
    const ear = smooth(6.6, 7.2, Math.abs(x)) * smooth(-4.5, -3, y) * smooth(7.5, 6, y) * smooth(4, 3, z);
    const [ux, uy, uz] = [px / SKULL[0], (py - 0.158) / SKULL[1], (pz + 0.018) / SKULL[2]];
    const over = Math.hypot(ux, uy, uz);
    const tuck = over > 1 ? (1 - 1 / over) * Math.max(smooth(0.208, 0.235, py), smooth(0.03, -0.03, pz) * smooth(0.0, 0.06, py)) * (1 - ear) : 0;
    px -= px * tuck;
    py -= (py - 0.158) * tuck;
    pz -= (pz + 0.018) * tuck;
    return [px, py, pz];
  };
}

/** A head before it is painted. Points come first for skin, then mouth, teeth and lashes. */
export interface HeadShape {
  count: number;
  pos: Float32Array;
  normal: Float32Array;
  moves: Float32Array[];
  moveNormals: Float32Array[];
  light: Uint8Array;
  uv: Uint16Array;
  kind: Uint8Array;
  lips: Uint8Array;
  lids: Uint8Array;
  beard: Uint8Array;
  index: Uint16Array;
}

/** Points in the same place are one point: a seam in the picture must not show in the light. */
function seams(pos: Float32Array): Uint16Array {
  const first = new Map<string, number>();
  return Uint16Array.from({ length: pos.length / 3 }, (_, i) => {
    const key = `${Math.round(pos[i * 3]! * 400)},${Math.round(pos[i * 3 + 1]! * 400)},${Math.round(pos[i * 3 + 2]! * 400)}`;
    const known = first.get(key);
    if (known === undefined) first.set(key, i);
    return known ?? i;
  });
}

function normalsOf(pos: Float32Array, index: Uint16Array, same: Uint16Array): Float32Array {
  const out = new Float32Array(pos.length);
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [index[i]! * 3, index[i + 1]! * 3, index[i + 2]! * 3];
    const [ux, uy, uz] = [pos[b]! - pos[a]!, pos[b + 1]! - pos[a + 1]!, pos[b + 2]! - pos[a + 2]!];
    const [vx, vy, vz] = [pos[c]! - pos[a]!, pos[c + 1]! - pos[a + 1]!, pos[c + 2]! - pos[a + 2]!];
    const [x, y, z] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    for (const p of [a, b, c]) {
      const q = same[p / 3]! * 3;
      out[q]! += x;
      out[q + 1]! += y;
      out[q + 2]! += z;
    }
  }
  for (let i = 0; i < same.length; i++) {
    const q = same[i]! * 3;
    const [x, y, z] = [out[q]!, out[q + 1]!, out[q + 2]!];
    const l = q === i * 3 ? 1 / (Math.hypot(x, y, z) || 1) : 1;
    out[i * 3] = x * l;
    out[i * 3 + 1] = y * l;
    out[i * 3 + 2] = z * l;
  }
  return out;
}

/** Two faces of the eight, pushed past themselves. */
function shares(t: Traits): [number, number][] {
  const a = Math.floor(t.mix) % 8;
  const q = t.mix % 1;
  return [
    [a, (1 - q * 0.5) * CARICATURE],
    [(a + 3) % 8, q * 0.5 * CARICATURE],
  ];
}

/** Half the width of the middle of the eye, where a slit would show. */
const PUPIL = 0.36;
/** Blinks were measured on the average face. How much more it takes for this one's lids to meet. */
function toShut(raw: Float32Array, { count, kind, lids, moves }: Store, eye: readonly [number, number, number]): number {
  const blink = moves[MOVE.blink]!;
  let [lower, upper, fall] = [-Infinity, Infinity, 1];
  for (let i = 0; i < count; i++) {
    const [y, dy] = [raw[i * 3 + 1]!, blink[i * 3 + 1]!];
    if (kind[i] !== 0 || lids[i]! < 20 || Math.abs(Math.abs(raw[i * 3]!) - eye[0]) > PUPIL) continue;
    if (dy > -0.1 && y < eye[1] - PUPIL) lower = Math.max(lower, y);
    if (dy < -LID_FALLS && y < upper) [upper, fall] = [y, -dy];
  }
  return Math.max(1, (upper - lower) / fall);
}

export function shapeHead(t: Traits): HeadShape {
  if (!store) throw new Error('Load the heads before building anybody.');
  const { count, base, faces, moves, eye, kind, index } = store;
  const raw = base.slice();
  for (const [f, w] of shares(t)) {
    const d = faces[f]!;
    for (let i = 0; i < raw.length; i++) raw[i]! += d[i]! * w;
  }
  // Faces differ in where their eyes are. Everybody's go back to where glasses expect them.
  for (const side of [-1, 1]) {
    const off = [0, 0, 0];
    let n = 0;
    for (let i = 0; i < count; i++)
      if (kind[i] === 0 && store.lids[i]! > 120 && base[i * 3]! * side > 0) {
        n++;
        for (let k = 0; k < 3; k++) off[k]! += raw[i * 3 + k]! - base[i * 3 + k]!;
      }
    for (let i = 0; i < count; i++) {
      const w =
        smooth(-1.2, 1.2, base[i * 3]! * side) * smooth(9, 3, Math.hypot(base[i * 3]! - side * eye.at[0], base[i * 3 + 1]! - eye.at[1], base[i * 3 + 2]! - eye.at[2]));
      if (w > 0) for (let k = 0; k < 3; k++) raw[i * 3 + k]! -= (off[k]! / Math.max(1, n)) * w;
    }
  }
  const bend = bendFor(t, eye.at, eye.r);
  const bent = (p: Float32Array): Float32Array => {
    const out = new Float32Array(p.length);
    for (let i = 0; i < p.length; i += 3) {
      const [x, y, z] = bend(p[i]!, p[i + 1]!, p[i + 2]!);
      out[i] = x;
      out[i + 1] = y;
      out[i + 2] = z;
      if (kind[i / 3] === 3) lengthen(out, i, t.lashes ? 0.5 : 0.14);
    }
    return out;
  };
  const pos = bent(raw);
  const same = seams(base);
  const normal = normalsOf(pos, index, same);
  const [out, turned]: [Float32Array[], Float32Array[]] = [[], []];
  const shut = toShut(raw, store, eye.at);
  for (const [n, m] of moves.entries()) {
    const by = n === MOVE.blink ? shut : 1;
    const moved = bent(raw.map((v, i) => v + m[i]! * by));
    if (n === MOVE.blink) for (let i = 0; i < moved.length; i += 3) if (kind[i / 3] === 0 && m[i + 1]! < -0.05) slide(moved, i);
    turned.push(normalsOf(moved, index, same).map((v, i) => v - normal[i]!));
    out.push(moved.map((v, i) => v - pos[i]!));
  }
  return { count, pos, normal, moves: out, moveNormals: turned, light: store.light, uv: store.uv, kind, lips: store.lips, lids: store.lids, beard: store.beard, index };
}

/** Where the eyeballs go and how big they are. */
export function eyeSpot(): { x: number; y: number; z: number; r: number } {
  const e = store!.eye;
  return { x: e.at[0] * ACROSS, y: EYE_Y, z: EYE_Z, r: e.r * OUT * (1 + BIG_EYES) * 0.985 };
}

/** Lids are this much bigger round than the ball under them. */
const LID = 1.05;
/** A lid goes round the ball, not through it. */
function slide(p: Float32Array, i: number): void {
  const e = eyeSpot();
  const s = Math.sign(p[i]!);
  const [x, y, z] = [p[i]! - s * e.x, p[i + 1]! - e.y, p[i + 2]! - e.z];
  const k = (e.r * LID) / Math.hypot(x, y, z);
  if (k <= 1 || z < 0) return;
  p[i] = s * e.x + x * k;
  p[i + 1] = e.y + y * k;
  p[i + 2] = e.z + z * k;
}

/** Lashes grow away from the eyeball. */
function lengthen(p: Float32Array, i: number, by: number): void {
  const e = eyeSpot();
  const [x, y, z] = [p[i]! - Math.sign(p[i]!) * e.x, p[i + 1]! - e.y, p[i + 2]! - e.z];
  const d = Math.hypot(x, y, z);
  const k = d > e.r ? (e.r + (d - e.r) * by) / d : 1;
  p[i] = Math.sign(p[i]!) * e.x + x * k;
  p[i + 1] = e.y + y * k;
  p[i + 2] = e.z + z * k;
}

export const skinMaterial = (): THREE.MeshStandardMaterial => store!.skin;
