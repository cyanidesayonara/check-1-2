import { describe, expect, it } from 'vitest';
import { LEG } from '../src/view/layers.ts';
import { Spring, STAND } from '../src/view/life.ts';
import { bristle, COMB } from '../src/view/strands.ts';

/** Hip joint under the hips and ankle over the floor, as in layers.ts and rig.ts. */
const [JOINT, ANKLE] = [0.03, 0.08];

describe('bodies', () => {
  it('stand on nearly straight legs, not in a squat', () => {
    const reach = STAND - JOINT - ANKLE;
    const knee = Math.PI - 2 * Math.asin(reach / (LEG * 2));
    expect((knee * 180) / Math.PI).toBeLessThan(35);
    // Locked knees leave nothing to bounce with.
    expect(reach).toBeLessThan(LEG * 2 * 0.98);
  });

  it('settle where they were going, also after a long frame', () => {
    for (const dt of [1 / 144, 1 / 60, 1 / 15, 0.5]) {
      const s = new Spring(0, 170, 15);
      let most = 0;
      for (let t = 0; t < 4; t += dt) most = Math.max(most, s.to(1, dt));
      expect(s.at).toBeCloseTo(1, 2);
      expect(most).toBeLessThan(1.35);
    }
  });
});

describe('hair', () => {
  it('grows whole hairs with no broken numbers', () => {
    const lump = { pos: [0, 0.2, 0.1, 0.1, 0.2, 0, 0, 0.3, 0], normal: [0, 0, 1, 1, 0, 0, 0, 1, 0], color: [1, 1, 1, 1, 1, 1, 1, 1, 1], finish: [0.5, 0.5, 0.5], index: [0, 1, 2] };
    for (const way of Object.values(COMB)) {
      const h = bristle(lump, { way, thick: 3, long: 0.05, wide: 0.004, curl: 0.4, lift: 0.7 });
      expect(h.pos.length).toBeGreaterThan(lump.pos.length);
      for (const list of [h.pos, h.normal, h.color, h.finish]) expect(list.every(Number.isFinite)).toBe(true);
      expect(h.pos.length).toBe(h.normal.length);
      expect(h.finish.length).toBe(h.pos.length / 3);
      expect(Math.max(...h.index)).toBeLessThan(h.pos.length / 3);
    }
  });
});
