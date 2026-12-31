// The plain version of a head, for when all of it is twenty dots tall: the same points and hairs with fewer triangles under them.

import type { Hide } from './sculpt.ts';

/** Under this many dots for each meter a dot is 5 millimeters wide or more, so a head can lose its small triangles and nobody sees it. The hairs stay: without them hair looks like plastic. */
export const PLAIN = 190;
/** Points this close together become one, in meters. Hair hides the lump under it, so that can take more than a face. */
export const [HAIR_CELL, FACE_CELL] = [0.017, 0.0085] as const;

/** For each point the one that stands for it: the first in its small box that faces roughly the same way. */
export function stand(h: Hide, cell: number, keep: (i: number) => boolean = () => false): Uint32Array {
  const first = new Map<string, number>();
  return Uint32Array.from(h.finish, (_, i) => {
    if (keep(i)) return i;
    const at = [0, 1, 2].map((k) => Math.floor(h.pos[i * 3 + k]! / cell) * 8 + (h.normal[i * 3 + k]! > 0 ? 1 : 0)).join();
    const known = first.get(at);
    if (known === undefined) first.set(at, i);
    return known ?? i;
  });
}

/** The triangles that are left when points merge. */
export function merged(index: readonly number[], to: Uint32Array): number[] {
  const out: number[] = [];
  for (let t = 0; t < index.length; t += 3) {
    const [a, b, c] = [to[index[t]!]!, to[index[t + 1]!]!, to[index[t + 2]!]!];
    if (a !== b && b !== c && c !== a) out.push(a, b, c);
  }
  return out;
}
