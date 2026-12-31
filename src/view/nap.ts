// What cloth and skin are like up close: small repeating tiles of thread, grain and pores, and the shader that lays them on.

import * as THREE from 'three';

/** Height, shade and shine of one point of a tile. Each is 0 to 1, and 0.5 changes nothing for the last two. */
type Point = readonly [number, number, number];

/** Points across a tile. A tile covers about a hand's width, so this is finer than a screen can show at arm's length. */
const POINTS = 256;
/** The steepest step between neighbors that a tile can hold, in heights. */
const STEEP = 1;
/** Turns what a tile holds into heights for each width of the tile. */
export const SLOPE = (STEEP * POINTS) / 2;
const TAU = Math.PI * 2;
const frac = (v: number) => v - Math.floor(v);
const hash = (x: number, y: number) => frac(Math.sin(x * 127.1 + y * 311.7) * 43758.5453);

/** Soft noise that meets itself at the edges of the tile, with n bumps across and tall up. */
function noise(u: number, v: number, n: number, tall = n): number {
  const [x, y] = [u * n, v * tall];
  const [i, j] = [Math.floor(x), Math.floor(y)];
  const [fx, fy] = [x - i, y - j].map((t) => t * t * (3 - 2 * t)) as [number, number];
  const at = (a: number, b: number) => hash((a + n) % n, ((b + tall) % tall) + n * 7);
  return (at(i, j) * (1 - fx) + at(i + 1, j) * fx) * (1 - fy) + (at(i, j + 1) * (1 - fx) + at(i + 1, j + 1) * fx) * fy;
}

/** Distance to the nearest and second nearest of n by n scattered seeds, for creases, pores and scales. */
function cells(u: number, v: number, n: number): [number, number] {
  const [x, y] = [u * n, v * n];
  const [i, j] = [Math.floor(x), Math.floor(y)];
  let [a, b] = [9, 9];
  for (let dy = -1; dy <= 1; dy++)
    for (let dx = -1; dx <= 1; dx++) {
      const [cx, cy] = [(i + dx + n) % n, (j + dy + n) % n];
      const d = Math.hypot(i + dx + 0.15 + hash(cx, cy) * 0.7 - x, j + dy + 0.15 + hash(cy + 31, cx + 17) * 0.7 - y);
      if (d < a) [a, b] = [d, a];
      else if (d < b) b = d;
    }
  return [a, b];
}

/** One stitch of knitting is two fat strands that lean on each other like a V. */
function stitch(u: number, v: number, n: number): number {
  const x = frac(u * n) * 2 - 1;
  const y = frac(v * n * 1.0 + Math.abs(x) * 0.55);
  return Math.max(0, 1 - ((Math.abs(Math.abs(x) - 0.5) / 0.5) ** 2) * 0.9) * (0.45 + 0.55 * Math.sin(y * Math.PI));
}

const weave = (u: number, v: number, n: number) => {
  const [x, y] = [u * n, v * n];
  const over = (Math.floor(x) + Math.floor(y)) % 2 === 0;
  return Math.sin(frac(over ? y : x) * Math.PI) * 0.7 + Math.sin(frac(over ? x : y) * Math.PI) * 0.3;
};

/** How each stuff is made. The big marks are what a player sees from the crowd, the small ones are for close-ups. */
const STUFF = {
  cotton: (u, v) => {
    const slub = noise(u, v * 1, 9);
    return [weave(u, v, 40) * 0.5 + slub * 0.5, 0.42 + slub * 0.16, 0.5];
  },
  denim: (u, v) => {
    const rib = Math.sin((u + v) * 26 * TAU) * 0.5 + 0.5;
    const worn = noise(u, v, 5) * 0.6 + noise(u, v, 23) * 0.4;
    return [rib * 0.7 + worn * 0.3, 0.34 + rib * 0.12 + worn * 0.24, 0.48];
  },
  corduroy: (u, v) => {
    const wale = Math.sin(u * 11 * TAU) * 0.5 + 0.5;
    return [wale ** 0.7, 0.3 + wale * 0.3 + noise(u, v, 40) * 0.05, 0.46];
  },
  knit: (u, v) => {
    const s = stitch(u, v, 9);
    return [s, 0.26 + s * 0.34 + noise(u, v, 60) * 0.06, 0.48];
  },
  twill: (u, v) => {
    const rib = Math.sin((u * 1 - v * 2) * 17 * TAU) * 0.5 + 0.5;
    return [rib * 0.5 + noise(u, v, 60) * 0.5, 0.44 + rib * 0.07 + noise(u, v, 60) * 0.06, 0.5];
  },
  leather: (u, v) => {
    const [a, b] = cells(u, v, 22);
    const crease = Math.min(1, (b - a) * 2.6);
    const fold = noise(u, v, 6);
    return [crease * 0.7 + fold * 0.3, 0.38 + crease * 0.12 + fold * 0.06, 0.4 + (1 - crease) * 0.3 + noise(u, v, 11) * 0.12];
  },
  velvet: (u, v) => {
    const brushed = noise(u, v, 4) * 0.6 + noise(u, v, 13) * 0.4;
    return [noise(u, v, 90) * 0.5 + brushed * 0.3, 0.32 + brushed * 0.36, 0.5];
  },
  silk: (u, v) => {
    const slub = noise(u * 1, v, 3) * 0.5 + Math.sin(v * 48 * TAU) * 0.12;
    return [slub * 0.5, 0.45 + slub * 0.1, 0.44];
  },
  sequin: (u, v) => {
    const row = Math.floor(v * 20);
    const [x, y] = [frac(u * 20 + (row % 2) * 0.5) * 2 - 1, frac(v * 20) * 2 - 1];
    const d = Math.hypot(x, y);
    return [d < 0.92 ? 0.6 + y * 0.3 : 0.1, d < 0.92 ? 0.5 + y * 0.1 : 0.24, d < 0.92 ? 0.36 : 0.6];
  },
  plate: (u, v) => {
    const [a] = cells(u, v, 9);
    return [Math.min(1, a) * 0.8 + noise(u, v, 40) * 0.05, 0.46 + noise(u, v, 7) * 0.08, 0.42 + noise(u, v, 17) * 0.2];
  },
  burlap: (u, v) => {
    const w = weave(u + noise(u, v, 7) * 0.01, v, 15);
    return [w, 0.3 + w * 0.3 + noise(u, v, 15) * 0.1, 0.52];
  },
  rubber: (u, v) => [noise(u, v, 5) * 0.4, 0.48 + noise(u, v, 5) * 0.04, 0.44 + noise(u, v, 9) * 0.12],
  /** Combed hair: long thin ridges, some of them lighter. */
  strand: (u, v) => {
    const [fine, thick, light] = [noise(u, v, 60, 5), noise(u, v, 22, 3), noise(u, v, 34, 2)];
    return [fine * 0.6 + thick * 0.4, 0.24 + light * 0.34 + fine * 0.18, 0.36 + fine * 0.28];
  },
  /** Wool pressed flat, and anything else with a nap: hats, feathers and tight curls. */
  felt: (u, v) => {
    const [fluff, lump] = [noise(u, v, 70), noise(u, v, 16)];
    return [fluff * 0.65 + lump * 0.35, 0.3 + fluff * 0.22 + lump * 0.18, 0.5];
  },
  /** Pores, and the small lines that join them. Shade is blotches: no face is one color. */
  skin: (u, v) => {
    const [a, b] = cells(u, v, 34);
    const pore = Math.min(1, a * 2.4);
    const line = Math.min(1, (b - a) * 3);
    const blotch = noise(u, v, 4) * 0.55 + noise(u, v, 11) * 0.45;
    return [pore * 0.6 + line * 0.25 + noise(u, v, 8) * 0.15, 0.36 + blotch * 0.28, 0.4 + noise(u, v, 17) * 0.2 + (1 - pore) * 0.1];
  },
} as const satisfies Record<string, (u: number, v: number) => Point>;

export type Stuff = keyof typeof STUFF;

const tiles = new Map<Stuff, THREE.DataTexture>();

export function tileOf(stuff: Stuff): THREE.DataTexture {
  const known = tiles.get(stuff);
  if (known) return known;
  const at = STUFF[stuff];
  const made = Array.from({ length: POINTS * POINTS }, (_, i): Point => at(((i % POINTS) + 0.5) / POINTS, (Math.floor(i / POINTS) + 0.5) / POINTS));
  const high = (x: number, y: number) => made[((x + POINTS) % POINTS) + ((y + POINTS) % POINTS) * POINTS]![0];
  const byte = (v: number) => Math.max(0, Math.min(255, Math.round(v * 255)));
  const data = new Uint8Array(POINTS * POINTS * 4);
  for (let y = 0; y < POINTS; y++)
    for (let x = 0; x < POINTS; x++) {
      const i = x + y * POINTS;
      // The slope and not the height: a slope can be read once per point and stays smooth when it is close.
      data.set([byte(0.5 + (high(x + 1, y) - high(x - 1, y)) / STEEP), byte(0.5 + (high(x, y + 1) - high(x, y - 1)) / STEEP), byte(made[i]![1]), byte(made[i]![2])], i * 4);
    }
  const t = new THREE.DataTexture(data, POINTS, POINTS);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  tiles.set(stuff, t);
  return t;
}

/** Width of a tile in meters, depth of its bumps in meters, how much its shade counts, and how much its edges catch light like fluff. */
export const FEEL: Record<Stuff, readonly [number, number, number, number]> = {
  cotton: [0.16, 0.0009, 0.8, 0.15],
  denim: [0.16, 0.0011, 1.1, 0.12],
  corduroy: [0.16, 0.0032, 1, 0.45],
  knit: [0.17, 0.005, 1.1, 0.6],
  twill: [0.13, 0.0008, 0.9, 0.2],
  leather: [0.17, 0.0018, 1, 0],
  velvet: [0.2, 0.0006, 1, 1.1],
  silk: [0.2, 0.0006, 1, 0.25],
  sequin: [0.24, 0.0022, 1, 0],
  plate: [0.26, 0.004, 1, 0],
  burlap: [0.17, 0.0028, 1, 0.3],
  rubber: [0.2, 0.0008, 1, 0],
  strand: [0.14, 0.0009, 0.5, 0.12],
  felt: [0.13, 0.0016, 1, 0.5],
  skin: [0.13, 0.00075, 0.9, 0],
};
