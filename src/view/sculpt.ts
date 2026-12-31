// A lump of clay: round shapes that melt into each other, turned into one closed surface with shaded creases.

import * as THREE from 'three';

/** Distance to a surface in meters, negative inside. */
export type Field = (x: number, y: number, z: number) => number;
export type V3 = readonly [number, number, number];

export const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
export const smooth = (lo: number, hi: number, v: number): number => {
  const t = clamp01((v - lo) / (hi - lo));
  return t * t * (3 - 2 * t);
};
export const mix = (a: number, b: number, t: number): number => a + (b - a) * t;

/** The smaller of two distances with the corner between them rounded over k meters. */
const melt = (a: number, b: number, k: number): number => {
  const h = k - Math.abs(a - b);
  return h > 0 ? Math.min(a, b) - (h * h) / (4 * k) : Math.min(a, b);
};

/** Marks above this far from the surface are never looked at, so they are not worked out. */
const DETAIL_NEAR = 0.05;

/** A ball that holds a whole shape. */
interface Ball {
  x: number;
  y: number;
  z: number;
  r: number;
}
/** Squashed shapes say they are nearer than they are, by no more than this. */
const HONEST = 0.6;

export class Clay {
  private readonly steps: { f: Field; k: number; cut: boolean; ball: Ball | null }[] = [];
  private detail: Field | null = null;

  /** A limb from a to b, thick ra and rb. deep squashes it front to back. */
  tube(a: V3, b: V3, ra: number, rb = ra, k = 0.03, deep = 1): this {
    const r = Math.max(ra, rb) * Math.max(1, deep) + Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) / 2;
    return this.put(tube(a, b, ra, rb, deep), k, { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, z: (a[2] + b[2]) / 2, r });
  }

  /** An egg. turn leans it sideways, around the line from back to front. */
  blob(c: V3, r: V3 | number, k = 0.03, turn = 0, nod = 0): this {
    return this.put(egg(c, r, turn, nod), k, { x: c[0], y: c[1], z: c[2], r: typeof r === 'number' ? r : Math.max(...r) });
  }

  private put(f: Field, k: number, ball: Ball): this {
    this.steps.push({ f, k, cut: false, ball });
    return this;
  }
  add(f: Field, k = 0.03): this {
    this.steps.push({ f, k, cut: false, ball: null });
    return this;
  }
  carve(f: Field, k = 0.02): this {
    this.steps.push({ f, k, cut: true, ball: null });
    return this;
  }

  /** Keeps what lies behind the plane through p facing n. n has length 1. */
  slice(p: V3, n: V3, k = 0.008): this {
    return this.carve((x, y, z) => -((x - p[0]) * n[0] + (y - p[1]) * n[1] + (z - p[2]) * n[2]), k);
  }

  /** Folds, grooves and curls: how far the finished surface sticks out here. */
  rough(f: Field): this {
    this.detail = f;
    return this;
  }

  readonly at: Field = (x, y, z) => {
    let d = 1e3;
    for (const s of this.steps) {
      const b = s.ball;
      if (b) {
        // Too far off to change the answer. Most shapes are, for most points.
        const out = (d + s.k) / HONEST + b.r;
        if (out > 0 && (x - b.x) ** 2 + (y - b.y) ** 2 + (z - b.z) ** 2 > out * out) continue;
      }
      d = s.cut ? -melt(-d, s.f(x, y, z), s.k) : melt(d, s.f(x, y, z), s.k);
    }
    return this.detail && d < DETAIL_NEAR && d > -DETAIL_NEAR ? d - this.detail(x, y, z) : d;
  };
}

export function tube(a: V3, b: V3, ra: number, rb = ra, deep = 1): Field {
  const [ax, ay, az] = a;
  const [dx, dy, dz] = [b[0] - ax, b[1] - ay, (b[2] - az) / deep];
  const inv = 1 / Math.max(1e-9, dx * dx + dy * dy + dz * dz);
  const keep = Math.min(1, deep);
  return (x, y, z) => {
    const [px, py, pz] = [x - ax, y - ay, (z - az) / deep];
    const t = clamp01((px * dx + py * dy + pz * dz) * inv);
    const [qx, qy, qz] = [px - dx * t, py - dy * t, pz - dz * t];
    return (Math.sqrt(qx * qx + qy * qy + qz * qz) - ra - (rb - ra) * t) * keep;
  };
}

export function egg(c: V3, r: V3 | number, turn = 0, nod = 0): Field {
  const [rx, ry, rz] = typeof r === 'number' ? [r, r, r] : r;
  const [ct, st, cn, sn] = [Math.cos(turn), Math.sin(turn), Math.cos(nod), Math.sin(nod)];
  return (x, y, z) => {
    const [px, py, pz] = [x - c[0], y - c[1], z - c[2]];
    const [qx, q1] = [px * ct + py * st, py * ct - px * st];
    const [qy, qz] = [q1 * cn + pz * sn, pz * cn - q1 * sn];
    const [ux, uy, uz] = [qx / rx, qy / ry, qz / rz];
    const near = Math.sqrt(ux * ux + uy * uy + uz * uz);
    if (near < 1e-4) return -Math.min(rx, ry, rz);
    const [gx, gy, gz] = [ux / rx, uy / ry, uz / rz];
    return (near * (near - 1)) / Math.sqrt(gx * gx + gy * gy + gz * gz);
  };
}

export interface Paint {
  /** Writes the color of the surface at a point into out. n is the way it faces. */
  color: (out: THREE.Color, x: number, y: number, z: number, nx: number, ny: number, nz: number) => void;
  /** How dull it is, 0 to 1. */
  finish?: number | ((x: number, y: number, z: number) => number);
  /** What else is around to throw it into shade. */
  shade?: Field;
  /** How dark creases get: 0 not at all, 1 black. */
  depth?: number;
}

/** How far out the creases are felt, in meters, and how much each distance counts. */
const REACH = [
  [0.012, 1.5],
  [0.04, 0.75],
  [0.1, 0.35],
] as const;
const BLOCK = 4;
/** The twelve edges of a cell, each as the corner it starts from and the direction it goes. */
const EDGES = [0, 1, 2, 3, 4, 5, 6, 7].flatMap((c) => [1, 2, 4].flatMap((bit) => (c & bit ? [] : [c, bit])));

/** Everything a surface needs before it is a mesh. Several can be joined into one with `weld`. */
export interface Hide {
  pos: number[];
  normal: number[];
  color: number[];
  finish: number[];
  index: number[];
  /** Hairs, as triangles of their own: a few wide ones to see from afar and a great many fine ones for close up. */
  far?: number[];
  near?: number[];
  /** The index again with fewer triangles, for a head the size of a pea. */
  plain?: number[];
}

/** Walks a grid over the box and puts one point in every cell the surface passes through. */
export function skinOf(field: Field, lo: V3, hi: V3, cell: number, paint: Paint): Hide {
  const n = [0, 1, 2].map((i) => Math.max(BLOCK, Math.ceil(((hi[i]! - lo[i]!) / cell + 2) / BLOCK) * BLOCK)) as [number, number, number];
  const [nx, ny, nz] = n;
  const row = nx;
  const slab = nx * ny;
  const val = new Float32Array(slab * nz).fill(1);
  const busy: [number, number, number][] = [];
  // Only the blocks the surface can reach are worth filling in. A block's middle knows how far off that is.
  const far = cell * Math.sqrt(3) * (BLOCK / 2 + 1);
  for (let bz = 0; bz < nz; bz += BLOCK)
    for (let by = 0; by < ny; by += BLOCK)
      for (let bx = 0; bx < nx; bx += BLOCK) {
        const mid = (BLOCK - 1) / 2;
        const d = field(lo[0] + (bx + mid - 1) * cell, lo[1] + (by + mid - 1) * cell, lo[2] + (bz + mid - 1) * cell);
        const near = Math.abs(d) < far;
        if (near) busy.push([bx, by, bz]);
        if (!near && d > 0) continue;
        for (let k = bz; k < bz + BLOCK; k++)
          for (let j = by; j < by + BLOCK; j++)
            for (let i = bx; i < bx + BLOCK; i++) {
              val[i + j * row + k * slab] = near ? field(lo[0] + (i - 1) * cell, lo[1] + (j - 1) * cell, lo[2] + (k - 1) * cell) : -1;
            }
      }
  const out: Hide = { pos: [], normal: [], color: [], finish: [], index: [] };
  const vert = new Int32Array(slab * nz).fill(-1);
  const corner = Int32Array.from({ length: 8 }, (_, c) => (c & 1) + ((c >> 1) & 1) * row + ((c >> 2) & 1) * slab);
  const cells: number[] = [];
  for (const [bx, by, bz] of busy)
    for (let k = bz; k < Math.min(bz + BLOCK, nz - 1); k++)
      for (let j = by; j < Math.min(by + BLOCK, ny - 1); j++)
        for (let i = bx; i < Math.min(bx + BLOCK, nx - 1); i++) {
          const at = i + j * row + k * slab;
          let inside = 0;
          for (let c = 0; c < 8; c++) if (val[at + corner[c]!]! < 0) inside++;
          // Most cells are all air or all clay.
          if (inside === 0 || inside === 8) continue;
          let sx = 0;
          let sy = 0;
          let sz = 0;
          let hits = 0;
          for (let e = 0; e < EDGES.length; e += 2) {
            const [c, bit] = [EDGES[e]!, EDGES[e + 1]!];
            const a = val[at + corner[c]!]!;
            const b = val[at + corner[c | bit]!]!;
            if (a < 0 === b < 0) continue;
            const t = a / (a - b);
            sx += (c & 1) + (bit === 1 ? t : 0);
            sy += ((c >> 1) & 1) + (bit === 2 ? t : 0);
            sz += ((c >> 2) & 1) + (bit === 4 ? t : 0);
            hits++;
          }
          vert[at] = out.pos.length / 3;
          out.pos.push(lo[0] + (i - 1 + sx / hits) * cell, lo[1] + (j - 1 + sy / hits) * cell, lo[2] + (k - 1 + sz / hits) * cell);
          cells.push(at);
        }
  const steps = [1, row, slab] as const;
  for (const at of cells) {
    const inside = val[at]! < 0;
    const place = [at % row, Math.floor(at / row) % ny, Math.floor(at / slab)] as const;
    // One square for each of the three grid lines that leave this cell's first corner and cross the surface.
    for (let axis = 0; axis < 3; axis++) {
      const [p, q] = [(axis + 1) % 3, (axis + 2) % 3];
      if (!place[p] || !place[q] || val[at + steps[axis]!]! < 0 === inside) continue;
      const [u, v] = [steps[p]!, steps[q]!];
      const [a, b, c, d] = [vert[at]!, vert[at - u]!, vert[at - u - v]!, vert[at - v]!];
      if (a < 0 || b < 0 || c < 0 || d < 0) continue;
      if (inside) out.index.push(a, b, c, a, c, d);
      else out.index.push(a, c, b, a, d, c);
    }
  }
  dress(out, field, cell, paint);
  return out;
}

/** Settles every point onto the real surface and works out which way it faces, its color and its shade. */
function dress(h: Hide, field: Field, cell: number, paint: Paint): void {
  const e = Math.min(0.006, cell * 0.4);
  const around = paint.shade ?? field;
  const depth = paint.depth ?? 0.75;
  const c = new THREE.Color();
  for (let i = 0; i < h.pos.length; i += 3) {
    let [x, y, z] = [h.pos[i]!, h.pos[i + 1]!, h.pos[i + 2]!];
    const a = field(x + e, y - e, z - e);
    const b = field(x - e, y - e, z + e);
    const p = field(x - e, y + e, z - e);
    const q = field(x + e, y + e, z + e);
    let [nx, ny, nz] = [a - b - p + q, -a - b + p + q, -a + b - p + q];
    const len = Math.hypot(nx, ny, nz) || 1;
    [nx, ny, nz] = [nx / len, ny / len, nz / len];
    const off = Math.max(-cell / 2, Math.min(cell / 2, (a + b + p + q) / 4));
    [x, y, z] = [x - nx * off, y - ny * off, z - nz * off];
    let dark = 0;
    for (const [r, w] of REACH) dark += Math.max(0, 1 - around(x + nx * r, y + ny * r, z + nz * r) / r) * w;
    const light = 1 - depth * clamp01(dark / 2.1);
    paint.color(c, x, y, z, nx, ny, nz);
    h.pos[i] = x;
    h.pos[i + 1] = y;
    h.pos[i + 2] = z;
    h.normal.push(nx, ny, nz);
    // Shade is a little warm, as if light came through.
    h.color.push(c.r * light ** 0.9, c.g * light, c.b * light);
    h.finish.push(typeof paint.finish === 'function' ? paint.finish(x, y, z) : (paint.finish ?? 0.8));
  }
}

export function weld(...hides: Hide[]): Hide {
  const out = { pos: [], normal: [], color: [], finish: [], index: [], far: [], near: [], plain: [] } as Required<Hide>;
  for (const h of hides) {
    const base = out.pos.length / 3;
    for (const key of ['pos', 'normal', 'color', 'finish'] as const) for (const v of h[key]) out[key].push(v);
    for (const key of ['index', 'far', 'near'] as const) for (const v of h[key] ?? []) out[key].push(v + base);
    for (const v of h.plain ?? h.index) out.plain.push(v + base);
  }
  return out;
}

/** A plain version has to be this much smaller. */
const WORTH = 0.8;

export function toGeometry(h: Hide): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(h.pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(h.normal, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(h.color, 3));
  g.setAttribute('finish', new THREE.Float32BufferAttribute(h.finish, 1));
  const [far, near] = [h.far ?? [], h.near ?? []];
  // Only worth a list of its own where it saves something.
  const plain = h.plain && h.plain.length < h.index.length * WORTH ? h.plain : [];
  g.setIndex(far.length || plain.length ? plain.concat(far, h.index, near) : h.index);
  if (far.length || plain.length) {
    // Until somebody has looked how close it is, it is far.
    g.userData.hairs = { plain: plain.length, far: far.length, solid: h.index.length, near: near.length };
    g.setDrawRange(plain.length, far.length + h.index.length);
  }
  return g;
}

/** Splits every triangle that crosses the line where `side` is 0, so two pieces of cloth can meet along it. */
export function cut(h: Hide, side: Field): Hide {
  const out: Hide = { pos: [...h.pos], normal: [...h.normal], color: [...h.color], finish: [...h.finish], index: [] };
  const val = Array.from({ length: h.finish.length }, (_, i) => side(h.pos[i * 3]!, h.pos[i * 3 + 1]!, h.pos[i * 3 + 2]!));
  const between = new Map<string, number>();
  const split = (a: number, b: number): number => {
    const key = a < b ? `${a},${b}` : `${b},${a}`;
    const known = between.get(key);
    if (known !== undefined) return known;
    const t = val[a]! / (val[a]! - val[b]!);
    const at = out.finish.length;
    for (const part of ['pos', 'normal', 'color'] as const) for (let k = 0; k < 3; k++) out[part].push(mix(h[part][a * 3 + k]!, h[part][b * 3 + k]!, t));
    out.finish.push(mix(h.finish[a]!, h.finish[b]!, t));
    between.set(key, at);
    return at;
  };
  for (let i = 0; i < h.index.length; i += 3) {
    const tri = [h.index[i]!, h.index[i + 1]!, h.index[i + 2]!] as const;
    const over = tri.map((v) => val[v]! > 0);
    const n = over.filter(Boolean).length;
    if (n === 0 || n === 3) {
      out.index.push(...tri);
      continue;
    }
    // The corner that is alone on its side, then the other two in the same order.
    const lone = over.indexOf(n === 1);
    const [a, b, c] = [tri[lone]!, tri[(lone + 1) % 3]!, tri[(lone + 2) % 3]!];
    const [p, q] = [split(a, b), split(a, c)];
    out.index.push(a, p, q, p, b, c, p, c, q);
  }
  return out;
}
