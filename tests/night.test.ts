// What makes one night unlike another: passes, pockets, fuses, the follow-spot, the rain and what everybody says.

import { describe, expect, it } from 'vitest';
import { createShow, PASSES, startGig, stepShow, VENUES, type ShowState, type SimEvent, type VenueId } from '../src/sim/show.ts';
import { fill, PLAYERS } from '../src/sim/roster.ts';
import { HABITS } from '../src/sim/habits.ts';
import * as words from '../src/sim/words.ts';

const IDLE = { moveX: 0, moveY: 0, useDown: false, usePressed: false, crouchDown: false };

function night(venue: VenueId = 'cellar', before: (s: ShowState) => void = () => {}, seed = 5): ShowState {
  const s = createShow(seed, undefined, venue);
  before(s);
  startGig(s, 'show', { skipSetup: true });
  while (s.mode !== 'show') stepShow(s, IDLE, 1 / 60);
  s.dueFaultT = s.lookT = 1e9;
  return s;
}
const stand = (s: ShowState, x: number, z: number) => Object.assign(s.roadie, { x, z, vx: 0, vz: 0 });
function getCaught(s: ShowState): SimEvent[] {
  const events: SimEvent[] = [];
  for (let i = 0; i < 400 && s.throwT > 0; i++) stepShow(s, IDLE, 1 / 60);
  // In the open, right in front of the eyes.
  stand(s, 2, 1);
  s.seen = 100;
  s.lookActiveT = 2;
  Object.assign(s.gaze, { t: 1, a: Math.atan2(2 - s.band.vocals.x, 1 - s.band.vocals.z) });
  events.push(...stepShow(s, IDLE, 1 / 60));
  return events;
}

describe('crew passes', () => {
  it('run out on the third time, and that is the end of the night, with no star to show for it', () => {
    const s = night();
    for (let left = PASSES - 1; left >= 0; left--) { getCaught(s); expect(s.passes).toBe(left); }
    expect(s.banned).toBe(true);
    for (let i = 0; i < 60 * 8 && s.mode !== 'review'; i++) stepShow(s, IDLE, 1 / 60);
    expect(s.mode).toBe('review');
    expect(s.report!.failed).toBe(true);
    expect(Object.values(s.report!.stickers).some(Boolean)).toBe(false);
  });

  it('are two on the reunion tour', () => {
    expect(night('cellar', (s) => { s.reunion = true; }).passes).toBe(PASSES - 1);
  });

  it('are safe once with a sandwich in the pocket', () => {
    const s = night('cellar', (st) => { st.pocket = 'sandwich'; });
    expect(s.sandwich).toBe(true);
    getCaught(s);
    expect([s.passes, s.sandwich, s.throwT]).toEqual([PASSES, false, 0]);
    getCaught(s);
    expect(s.passes).toBe(PASSES - 1);
  });
});

it('gives the cellar two fuses, and each one a few seconds of dark', () => {
  const s = night();
  expect(s.fuses).toBe(VENUES.cellar.fuses);
  for (let left = 1; left >= 0; left--) {
    stand(s, -8.5, -2.95);
    for (let i = 0; i < 300 && s.fuses > left; i++) stepShow(s, { ...IDLE, useDown: true, usePressed: i === 1 }, 1 / 60);
    expect(s.fuses).toBe(left);
    let dark = 0;
    for (let i = 0; i < 60 * 12; i++) { stepShow(s, IDLE, 1 / 60); if (s.darkT > 0) { dark += 1 / 60; expect(s.blackout).toBe(true); } }
    expect(dark).toBeGreaterThan(2);
  }
});

it('sends the follow-spot after whoever runs, and home again when nothing moves', () => {
  const s = night('ballroom'), v = s.band.vocals, light = () => s.pools[s.pools.length - 1]!;
  stand(s, 5, 1.2);
  for (let i = 0; i < 240; i++) { if (s.roadie.x < 1) stand(s, 5, 1.2); stepShow(s, { ...IDLE, moveX: -1 }, 1 / 60); s.seen = 0; }
  expect(Math.abs(light().x - s.roadie.x)).toBeLessThan(3.2);
  expect(light().x).toBeGreaterThan(1);
  for (let i = 0; i < 60 * 5; i++) { stand(s, 5, 1.2); stepShow(s, IDLE, 1 / 60); s.seen = 0; }
  expect(Math.hypot(light().x - v.x, light().z - v.z)).toBeLessThan(1);
});

it('rains twice on the festival, says so first, and only what has no tape on it crackles', () => {
  const s = night('festival');
  for (const k of PLAYERS) s.gear[k].taped = k !== 'bass';
  s.dueFaultT = 3;
  const said: string[] = [], wet: string[] = [];
  let showers = 0, was = 0, warnedAt = -1, beganAt = -1;
  for (let i = 0; i < 60 * 150 && s.mode === 'show'; i++) {
    stand(s, -7.5, 0);
    s.ego = 90;
    for (const e of stepShow(s, IDLE, 1 / 60)) if (e.type === 'toast') { said.push(e.text); if (e.text === 'Rain is coming' && warnedAt < 0) warnedAt = s.songTime; }
    if (s.rain > 0 && was === 0) { showers++; if (beganAt < 0) beganAt = s.songTime; }
    was = s.rain;
    if (s.rain > 0.5) for (const k of PLAYERS) if (s.gear[k].fault === 'crackle') wet.push(k);
  }
  expect(showers).toBe(2);
  expect(beganAt - warnedAt).toBeGreaterThan(2.5);
  for (const k of new Set(wet)) expect(k).toBe('bass');
});

it('has nothing left unsaid: every line is filled in for every singer', () => {
  const lines: string[] = [];
  const collect = (v: unknown): void => {
    if (typeof v === 'string') lines.push(v);
    else if (Array.isArray(v)) v.forEach(collect);
    else if (v && typeof v === 'object') Object.values(v).forEach(collect);
  };
  collect({ ...words });
  collect(HABITS);
  expect(lines.length).toBeGreaterThan(250);
  for (let seed = 1; seed <= 12; seed++) {
    const { cast } = createShow(seed);
    for (const line of lines) expect(fill(line, cast), line).not.toMatch(/[{}]|undefined|null|NaN/);
  }
});
