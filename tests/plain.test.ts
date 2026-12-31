import { describe, expect, it } from 'vitest';
import { FACE_CELL, HAIR_CELL, merged, stand } from '../src/view/plain.ts';
import { Clay, skinOf, toGeometry, weld } from '../src/view/sculpt.ts';

describe('the plain version of a head', () => {
  const ball = () => skinOf(new Clay().blob([0, 0, 0], 0.15).at, [-0.2, -0.2, -0.2], [0.2, 0.2, 0.2], 0.0085, { color: (c) => c.set(0xffffff) });

  it('has far fewer triangles, none of them flat, and stays a ball', () => {
    const h = ball(), plain = merged(h.index, stand(h, HAIR_CELL));
    expect(plain.length).toBeLessThan(h.index.length * 0.5);
    expect(plain.length).toBeGreaterThan(h.index.length * 0.05);
    for (let t = 0; t < plain.length; t += 3) {
      expect(new Set(plain.slice(t, t + 3)).size).toBe(3);
      const mid = [0, 1, 2].map((k) => [0, 1, 2].reduce((sum, i) => sum + h.pos[plain[t + i]! * 3 + k]!, 0) / 3);
      expect(Math.hypot(...mid)).toBeGreaterThan(0.14);
    }
  });

  it('never merges a point it was told to keep, so lips can still part', () => {
    const h = ball(), kept = (i: number) => h.pos[i * 3 + 2]! > 0.1, to = stand(h, FACE_CELL, kept);
    to.forEach((at, i) => {
      if (kept(i)) expect(at).toBe(i);
      else expect(kept(at)).toBe(false);
    });
  });

  it('comes first in the list, then the hairs, so both are one stretch to draw', () => {
    const h = ball();
    const all = weld({ ...h, plain: merged(h.index, stand(h, HAIR_CELL)), far: [0, 1, 2] }, ball());
    const g = toGeometry(all), { plain, far, solid } = g.userData.hairs as Record<string, number>;
    expect([plain, far, solid]).toEqual([all.plain!.length, 3, h.index.length * 2]);
    expect(Array.from(g.index!.array).slice(plain!, plain! + 3)).toEqual([0, 1, 2]);
    expect(g.drawRange.count).toBe(far! + solid!);
  });
});
