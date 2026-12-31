import { describe, expect, it } from 'vitest';
import { nextSpot } from '../src/app/padMenu.ts';

// The title screen, roughly: a flyer button, three tickets, three ways to start and a row of small ones.
const SPOTS = [
  { x: 440, y: 230 },
  { x: 125, y: 390 }, { x: 285, y: 390 }, { x: 440, y: 390 },
  { x: 155, y: 490 }, { x: 325, y: 490 }, { x: 455, y: 490 },
  { x: 120, y: 550 }, { x: 265, y: 550 }, { x: 385, y: 550 },
];

describe('menus with a controller', () => {
  it('goes to the button next to this one, and nowhere past the edge', () => {
    expect(nextSpot(SPOTS[4]!, SPOTS, [1, 0])).toBe(5);
    expect(nextSpot(SPOTS[4]!, SPOTS, [0, -1])).toBe(1);
    expect(nextSpot(SPOTS[4]!, SPOTS, [0, 1])).toBe(7);
    expect(nextSpot(SPOTS[4]!, SPOTS, [-1, 0])).toBe(-1);
  });

  it('never jumps over a row because the next one stands a little to the side', () => {
    const rows = [{ x: 265, y: 150 }, { x: 110, y: 210 }, { x: 225, y: 210 }, { x: 340, y: 210 }, { x: 262, y: 290 }];
    expect(nextSpot(rows[0]!, rows, [0, 1])).toBe(2);
    expect(nextSpot(rows[4]!, rows, [0, -1])).toBe(2);
  });

  it('can reach every button from any other', () => {
    for (let start = 0; start < SPOTS.length; start++) {
      const seen = new Set([start]);
      for (const at of seen) {
        for (const dir of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
          const next = nextSpot(SPOTS[at]!, SPOTS, dir);
          if (next >= 0) seen.add(next);
        }
      }
      expect(seen.size).toBe(SPOTS.length);
    }
  });
});
