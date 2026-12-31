// Being unseen has to be fair: a warning first, eyes that go where the picture shows them, and one rule for everything solid.

import { describe, expect, it, vi } from 'vitest';
import { createShow, startGig, stepShow, UNLOCK_STARS, VENUE_ORDER, VENUES, type ShowState, type SimEvent, type VenueId } from '../src/sim/show.ts';
import { coverFrom, covers, GAZE_HALF, gazeOn } from '../src/sim/stealth.ts';
import { playSeededShow } from './bot.ts';

vi.setConfig({ testTimeout: 30_000 });

const IDLE = { moveX: 0, moveY: 0, useDown: false, usePressed: false, crouchDown: false };
const LOW = { ...IDLE, crouchDown: true };

/** A show under way in which nothing breaks. */
function quiet(venue: VenueId = 'cellar', seed = 3): ShowState {
  const s = createShow(seed, undefined, venue);
  startGig(s, 'show', { skipSetup: true });
  while (s.mode !== 'show') stepShow(s, IDLE, 1 / 60);
  s.dueFaultT = 1e9;
  return s;
}
const put = (s: ShowState, x: number, z: number) => Object.assign(s.roadie, { x, z, vx: 0, vz: 0, speed: 0 });
/** Runs until the singer has looked around once, with the roadie held in one place, and says what happened. */
function oneLook(s: ShowState, x: number, z: number, input = IDLE): { warnedS: number; seenS: number; onS: number; events: SimEvent[] } {
  let warnedS = 0, seenS = 0, onS = 0, begun = false;
  const events: SimEvent[] = [];
  s.lookT = Math.min(s.lookT, 3);
  for (let i = 0; i < 60 * 14; i++) {
    put(s, x, z);
    s.pools = [];
    events.push(...stepShow(s, input, 1 / 60));
    s.seen = Math.min(s.seen, 60);
    if (s.warnedLook) warnedS += 1 / 60;
    if (s.gaze.sees) seenS += 1 / 60;
    if (gazeOn(s)) onS += 1 / 60;
    if (s.lookActiveT > 0) begun = true;
    else if (begun) break;
  }
  return { warnedS, seenS, onS, events };
}

describe('the singer turning around', () => {
  it('always says so first, long enough to become a case', () => {
    for (let seed = 1; seed <= 24; seed++) {
      const s = quiet('cellar', seed);
      const { warnedS, events } = oneLook(s, -7.5, 0);
      expect(warnedS, s.cast.vocals.habit).toBeGreaterThan(0.33);
      expect(events.some((e) => e.type === 'sfx' && e.name === 'turn')).toBe(true);
    }
  });

  it('finds whoever stands in the open, and the eyes hang on them', () => {
    const s = quiet();
    expect(oneLook(s, 2.4, -0.9).seenS).toBeGreaterThan(0.9);
  });

  it.each([['the flight case', 2.4, -0.9, LOW], ['the drums', 0, -4.35, IDLE], ['the first thing on stage', -2.75, -3.6, IDLE]] as const)('does not find anybody behind %s', (_, x, z, input) => {
    for (const venue of VENUE_ORDER) {
      const s = quiet(venue);
      for (let i = 0; i < 90; i++) { put(s, x, z); s.lookT = 9; stepShow(s, input, 1 / 60); }
      s.seen = 0;
      const { seenS, onS, events } = oneLook(s, x, z, input);
      expect(onS, venue).toBeGreaterThan(0);
      expect(seenS, venue).toBe(0);
      expect(s.fooledCount).toBe(1);
      expect(events.some((e) => e.type === 'toast' && /case|Saw only/.test(e.text))).toBe(true);
    }
  });

  it('sees nothing in the dark', () => {
    const s = quiet();
    s.darkT = 60;
    expect(oneLook(s, 2.4, -0.9).seenS).toBe(0);
  });

  it('comes sooner for somebody running about behind their back, and not for somebody sneaking', () => {
    const until = (speed: number, crouch: boolean) => {
      const s = quiet();
      s.lookT = 10;
      for (let i = 0; i < 1200; i++) {
        if (s.lookActiveT > 0) return i / 60;
        if (i % 120 === 0) Object.assign(s.roadie, { x: s.band.vocals.x + 1.4, z: s.band.vocals.z - 1 });
        stepShow(s, { ...IDLE, moveX: speed * (i % 60 < 30 ? 1 : -1), crouchDown: crouch }, 1 / 60);
        s.seen = 0;
      }
      return 99;
    };
    expect(until(1, false)).toBeLessThan(until(1, true) - 1);
  });
});

it('takes the width of something to hide a person, and kneeling for the low things', () => {
  const amp = { x: 0, z: -2, r: 0.5, name: 'the amp' }, box = { x: 0, z: -2, r: 0.5, low: true, name: 'a box' };
  expect(coverFrom([amp], 0, 1, 0, -3, false)).toBe(amp);
  expect(coverFrom([amp], 0, 1, 1.5, -3, false)).toBeNull();
  expect(coverFrom([amp], 0, 1, 0, -1.2, false)).toBeNull();
  expect(coverFrom([box], 0, 1, 0, -3, false)).toBeNull();
  expect(coverFrom([box], 0, 1, 0, -3, true)).toBe(box);
});

it('has at least eight things to stand behind on every stage, on both sides', () => {
  for (const venue of VENUE_ORDER) {
    const tall = covers(quiet(venue)).filter((c) => !c.low);
    expect(tall.length).toBeGreaterThanOrEqual(8);
    for (const p of VENUES[venue].props) expect(tall.map((c) => c.name)).toContain(p.name);
    expect(tall.some((c) => c.x < -1) && tall.some((c) => c.x > 1)).toBe(true);
  }
});

it('shows a gaze no wider than the one that counts', () => {
  const s = quiet();
  Object.assign(s, { lookActiveT: 2 });
  Object.assign(s.gaze, { t: 1, a: 2 });
  const at = (a: number) => { put(s, s.band.vocals.x + Math.sin(a) * 3, s.band.vocals.z + Math.cos(a) * 3); return gazeOn(s); };
  expect([at(2), at(2 + GAZE_HALF * 0.95), at(2 - GAZE_HALF * 0.95), at(2 + GAZE_HALF * 1.05), at(2 - GAZE_HALF * 1.05)]).toEqual([true, true, true, false, false]);
});

it('is worth the trouble: hiding wins shows that never hiding loses, and is not needed to be perfect', () => {
  const passes = (hide: 'never' | 'late' | 'wise', venue: VenueId) =>
    Array.from({ length: 24 }, (_, i) => playSeededShow(900 + i, 0.9, 3, venue, { hide })).filter((s) => !s.stormedOff && !s.banned && s.report!.stars >= UNLOCK_STARS).length;
  for (const venue of ['ballroom', 'festival'] as const) {
    expect(passes('wise', venue)).toBeGreaterThanOrEqual(22);
    expect(passes('late', venue)).toBeGreaterThanOrEqual(16);
    expect(passes('never', venue)).toBeLessThan(passes('wise', venue) - 4);
  }
});
