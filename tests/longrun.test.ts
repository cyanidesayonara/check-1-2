// Random players do things no script thinks of. Every frame of their shows has to make sense.

import { describe, expect, it } from 'vitest';
import { createRng, KINDS, STRIP_CAPACITY } from '../src/sim/roster.ts';
import { BOUNDS, createShow, startGig, stepShow, VENUE_ORDER } from '../src/sim/show.ts';

/** Shows played. Enough to reach every prompt in every venue, and still a few seconds. */
const SHOWS = 90;

describe('shows played at random', () => {
  it('always end, and never lose a plug, the roadie or an overload', { timeout: 60_000 }, () => {
    const problems = new Map<string, string>();
    for (let seed = 1; seed <= SHOWS; seed++) {
      const s = createShow(seed, undefined, VENUE_ORDER[seed % 3]!);
      const rng = createRng(seed * 77 + 5);
      startGig(s, 'show');
      let moveX = 0, moveY = 0, useDown = false, crouchDown = false, wasDown = false;
      let frame = 0;
      const note = (what: string) => { if (!problems.has(what)) problems.set(what, `seed ${seed} frame ${frame}`); };
      for (; frame < 60 * 200 && s.mode !== 'review'; frame++) {
        if (rng() < 0.05) { moveX = Math.round(rng() * 2 - 1); moveY = Math.round(rng() * 2 - 1); }
        if (rng() < 0.04) useDown = rng() < 0.6;
        if (rng() < 0.02) crouchDown = rng() < 0.2;
        const events = stepShow(s, { moveX, moveY, useDown, usePressed: useDown && !wasDown, crouchDown }, 1 / 60);
        wasDown = useDown;
        const r = s.roadie;
        if (![r.x, r.z, s.ego, s.seen, s.songTime, s.holdProgress].every(Number.isFinite)) note('a number broke');
        if (s.throwT <= 0 && (r.x < BOUNDS.minX || r.x > BOUNDS.maxX || r.z < BOUNDS.minZ || r.z > BOUNDS.maxZ)) note('roadie left the stage area');
        for (const e of events) if ('text' in e && /undefined|NaN|[{}]/.test(e.text)) note(`broken line: ${e.text}`);
        for (const k of KINDS) if (s.gear[k].plug === 'hand' && r.carryingPlug !== k) note(`${k} plug is in nobody's hand`);
        for (const st of s.strips) if (s.mode === 'show' && st.load > STRIP_CAPACITY && !st.tripped && st.retripT <= 0) note('an overloaded strip never trips');
      }
      if (s.mode !== 'review') note('the show never ended');
    }
    expect([...problems]).toEqual([]);
  });
});
