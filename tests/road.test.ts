import { expect, it } from 'vitest';
import { REUNION_ROAD, ROAD, ROAD_AT, ROAD_S, roadLine } from '../src/sim/road.ts';
import { VENUE_ORDER } from '../src/sim/show.ts';

it('has something to say on the way to every town, and time to read it', () => {
  for (const id of VENUE_ORDER) {
    for (const { lines } of [ROAD[id], REUNION_ROAD]) {
      expect(lines.map((l) => l.who)).toEqual(['vocals', expect.stringMatching(/drums|bass|guitar|piano/), 'roof']);
      lines.forEach((l, i) => {
        const secs = (ROAD_AT[i + 1] ?? ROAD_S) - ROAD_AT[i]!;
        // Slow readers manage about twenty letters a second when the words are easy.
        expect(l.text.length / secs).toBeLessThan(22);
      });
    }
  }
  expect([0, 2.6, 2.7, 5.4, 9].map(roadLine)).toEqual([-1, -1, 0, 1, 2]);
});
