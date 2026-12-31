// The light of the look is what a player steers by, so it has to tell the truth: lit is seen, and in the shade is hidden.

import { expect, it } from 'vitest';
import { createShow, startGig, stepShow, VENUE_ORDER } from '../src/sim/show.ts';
import { coverFrom, covers, GAZE_HALF, onStage } from '../src/sim/stealth.ts';
import { RAYS, reachOf } from '../src/view/stare.ts';

/** Someone at the very edge of a shade can go either way, by a ray or a hand's width. No more than that. */
const EDGE_M = 0.12;

it.each(VENUE_ORDER)('falls on whoever is seen and on nobody who is hidden, on the %s stage', (venue) => {
  const s = createShow(5, undefined, venue);
  startGig(s, 'show', { skipSetup: true });
  while (s.mode !== 'show') stepShow(s, { moveX: 0, moveY: 0, useDown: false, usePressed: false, crouchDown: false }, 1 / 60);
  const v = s.band.vocals, list = covers(s), reach = new Float32Array(RAYS);
  const hidden = (x: number, z: number) => coverFrom(list, v.x, v.z, x, z, false) !== null;
  let [seen, shaded] = [0, 0];
  const wrong: string[] = [];
  for (let x = -6; x <= 6; x += 0.25) {
    for (let z = -2.4; z <= 2.2; z += 0.25) {
      const len = Math.hypot(x - v.x, z - v.z);
      s.roadie.x = x;
      if (!onStage(s) || len < 1) continue;
      const is = hidden(x, z);
      // Standing in a thing is no place to stand, and at an edge the two may differ.
      if (list.some((c) => !c.low && Math.hypot(c.x - x, c.z - z) < c.r + EDGE_M)) continue;
      const [ox, oz] = [((z - v.z) / len) * EDGE_M, (-(x - v.x) / len) * EDGE_M];
      if (hidden(x + ox, z + oz) !== is || hidden(x - ox, z - oz) !== is) continue;
      s.gaze.a = Math.atan2(x - v.x, z - v.z) + GAZE_HALF * 0.4;
      reachOf(s, reach);
      const lit = reach[Math.floor((-0.4 * 0.5 + 0.5) * RAYS)]! > len;
      if (is) shaded++;
      else seen++;
      if (lit === is) wrong.push(`${x},${z} is ${is ? 'hidden' : 'seen'}`);
    }
  }
  expect(wrong).toEqual([]);
  expect(seen).toBeGreaterThan(100);
  expect(shaded).toBeGreaterThan(20);
});
