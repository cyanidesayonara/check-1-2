import { describe, expect, it } from 'vitest';
import { Clay, cut, egg, skinOf, tube, weld, type Hide } from '../src/view/sculpt.ts';

const paint = { color: () => {} };

/** How often each side of a triangle is used, and how much the surface holds. */
function look(h: Hide): { open: number; volume: number; wrongWay: number } {
  const edges = new Map<string, number>();
  let [volume, wrongWay] = [0, 0];
  const at = (i: number) => [h.pos[i * 3]!, h.pos[i * 3 + 1]!, h.pos[i * 3 + 2]!] as const;
  for (let i = 0; i < h.index.length; i += 3) {
    const [a, b, c] = [h.index[i]!, h.index[i + 1]!, h.index[i + 2]!];
    // Two triangles side by side walk their shared edge in opposite directions.
    for (const [p, q] of [
      [a, b],
      [b, c],
      [c, a],
    ]) {
      const key = p! < q! ? `${p},${q}` : `${q},${p}`;
      edges.set(key, (edges.get(key) ?? 0) + (p! < q! ? 1 : -1));
    }
    const [A, B, C] = [at(a), at(b), at(c)];
    const [u, v] = [[0, 1, 2].map((k) => B[k]! - A[k]!), [0, 1, 2].map((k) => C[k]! - A[k]!)];
    const n = [u[1]! * v[2]! - u[2]! * v[1]!, u[2]! * v[0]! - u[0]! * v[2]!, u[0]! * v[1]! - u[1]! * v[0]!];
    volume += (A[0] * n[0]! + A[1] * n[1]! + A[2] * n[2]!) / 6;
    if (n[0]! * h.normal[a * 3]! + n[1]! * h.normal[a * 3 + 1]! + n[2]! * h.normal[a * 3 + 2]! < -1e-9) wrongWay++;
  }
  return { open: [...edges.values()].filter((n) => n !== 0).length, volume, wrongWay };
}

describe('sculpting', () => {
  it('turns a ball into a closed skin of the right size, facing out', () => {
    const got = look(skinOf(egg([0, 0, 0], 0.1), [-0.13, -0.13, -0.13], [0.13, 0.13, 0.13], 0.01, paint));
    expect(got.open).toBe(0);
    expect(got.wrongWay).toBe(0);
    expect(got.volume).toBeCloseTo((4 / 3) * Math.PI * 0.001, 4);
  });

  it('melts limbs together without leaving a hole', () => {
    const c = new Clay()
      .tube([0, 0, 0], [0.2, 0.05, 0], 0.05, 0.03)
      .tube([0.2, 0.05, 0], [0.2, 0.25, 0.05], 0.03, 0.02)
      .carve(egg([0, 0.04, 0], 0.03));
    const got = look(skinOf(c.at, [-0.1, -0.1, -0.1], [0.3, 0.32, 0.12], 0.012, paint));
    expect(got.open).toBe(0);
    expect(got.wrongWay).toBe(0);
  });

  it('gets the same surface from the shapes it skips as from all of them', () => {
    const [arm, belly] = [tube([0.1, 0.4, 0], [0.5, 0.1, 0.05], 0.05, 0.03), egg([0, 0.2, 0.02], [0.15, 0.25, 0.12])];
    const quick = new Clay().blob([0, 0.2, 0.02], [0.15, 0.25, 0.12], 0.04).tube([0.1, 0.4, 0], [0.5, 0.1, 0.05], 0.05, 0.03, 0.04);
    const slow = new Clay().add(belly, 0.04).add(arm, 0.04);
    for (let i = 0; i < 4000; i++) {
      const p = [Math.sin(i * 1.3) * 0.6, Math.sin(i * 2.1) * 0.6, Math.sin(i * 3.7) * 0.4] as const;
      const [a, b] = [quick.at(...p), slow.at(...p)];
      // Only what is near the surface is ever drawn.
      if (Math.abs(b) < 0.08) expect(Math.abs(a - b)).toBeLessThan(0.002);
    }
  });

  it('keeps every corner on a point when pieces are welded', () => {
    const ball = skinOf(egg([0, 0, 0], 0.05), [-0.07, -0.07, -0.07], [0.07, 0.07, 0.07], 0.012, paint);
    const two = weld(ball, ball);
    expect(two.index.length).toBe(ball.index.length * 2);
    expect(Math.max(...two.index)).toBe((ball.pos.length / 3) * 2 - 1);
  });

  it('cuts cloth along a line without opening a hole in it', () => {
    const ball = skinOf(egg([0, 0, 0], 0.1), [-0.13, -0.13, -0.13], [0.13, 0.13, 0.13], 0.02, paint);
    const side = (x: number, y: number) => x * 0.8 + y * 0.6 - 0.031;
    const got = cut(ball, side);
    expect(look(got).open).toBe(0);
    expect(look(got).volume).toBeCloseTo(look(ball).volume, 6);
    const at = (v: number) => side(got.pos[v * 3]!, got.pos[v * 3 + 1]!);
    for (let i = 0; i < got.index.length; i += 3) {
      const three = [0, 1, 2].map((k) => at(got.index[i + k]!));
      // No triangle has one corner on each piece.
      expect(Math.min(...three) < -1e-9 && Math.max(...three) > 1e-9).toBe(false);
    }
  });
});
