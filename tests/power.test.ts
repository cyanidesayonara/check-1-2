// Bargain power strips: what is overloaded trips, one move puts it right, and no plug is lost.

import { describe, expect, it } from 'vitest';
import { KINDS, STRIP_CAPACITY } from '../src/sim/roster.ts';
import { playSeededShow } from './bot.ts';
import {
  createShow, resetStage, skipSetup, startGig, stepShow, trackHealth,
  type ShowState, type SimInput, type VenueId,
} from '../src/sim/show.ts';

const IDLE: SimInput = { moveX: 0, moveY: 0, useDown: false, usePressed: false, crouchDown: false };
const wait = (s: ShowState, secs: number) => { for (let i = 0; i < secs * 60; i++) stepShow(s, IDLE, 1 / 60); };
const press = (s: ShowState) => { stepShow(s, { ...IDLE, useDown: true, usePressed: true }, 1 / 60); stepShow(s, IDLE, 1 / 60); };
const goTo = (s: ShowState, x: number, z: number) => { s.roadie.x = x; s.roadie.z = z; stepShow(s, IDLE, 1 / 60); };

function ignoredOverload(venue: VenueId): ShowState {
  const s = createShow(41, undefined, venue);
  startGig(s, 'show');
  skipSetup(s);
  s.roadie.x = -8.5;
  while (s.mode !== 'show') stepShow(s, IDLE, 1 / 60);
  return s;
}

describe('power strips', () => {
  it('trips a strip nobody balanced, and moving one plug is enough to fix it', () => {
    for (const venue of ['ballroom', 'festival'] as const) {
      const s = ignoredOverload(venue);
      wait(s, 7);
      expect(s.strips[0]!.tripped).toBe(true);
      expect(trackHealth(s, 'vocals')).toBe('cut');

      goTo(s, s.strips[0]!.x, s.strips[0]!.z + 0.3);
      expect(s.prompt?.id).toBe('reset:0');
      for (let i = 0; i < 65; i++) stepShow(s, { ...IDLE, useDown: true, usePressed: i === 0 }, 1 / 60);
      stepShow(s, IDLE, 1 / 60);
      expect(s.strips[0]!.tripped).toBe(false);

      expect(s.prompt?.id.startsWith('unplug:')).toBe(true);
      press(s);
      expect(s.roadie.carryingPlug).not.toBeNull();
      goTo(s, s.strips[1]!.x, s.strips[1]!.z + 0.3);
      press(s);
      expect(s.strips.map((x) => x.load <= STRIP_CAPACITY)).toEqual([true, true]);
      wait(s, 10);
      expect(s.strips.some((x) => x.tripped)).toBe(false);
    }
  });

  it('leaves the show winnable for good ears that skipped the strips at soundcheck', { timeout: 30_000 }, () => {
    for (const venue of ['ballroom', 'festival'] as const) {
      for (const seed of [900, 901, 902]) {
        const s = playSeededShow(seed, 0.92, 1.8, venue, { overload: true });
        expect(s.stormedOff).toBe(false);
        expect(s.report!.stars).toBeGreaterThanOrEqual(3);
      }
    }
  });

  it('lets the wind machine be plugged back in after its plug was dropped', () => {
    for (const stage of ['setup', 'show'] as const) {
      const s = createShow(42, undefined, 'cellar');
      startGig(s, 'show');
      goTo(s, s.strips[0]!.x, s.strips[0]!.z + 0.3);
      expect(s.prompt?.id).toBe('unplug:wind');
      press(s);
      goTo(s, -2, 1.5);
      press(s);
      expect(s.gear.wind.plug).toBe('floor');
      if (stage === 'show') { skipSetup(s); while (s.mode !== 'show') stepShow(s, IDLE, 1 / 60); }
      goTo(s, s.gear.wind.px, s.gear.wind.pz);
      expect(s.prompt?.id).toBe('cable:wind');
      press(s);
      expect(s.roadie.carryingPlug).toBe('wind');
    }
  });
});

describe('after a show', () => {
  it('does not storm off once the song is over', () => {
    const s = createShow(43, undefined, 'cellar');
    startGig(s, 'show', { skipSetup: true });
    while (s.mode !== 'show') stepShow(s, IDLE, 1 / 60);
    s.songTime = s.song.len - 0.2;
    s.gear.drums.fault = 'cut';
    s.ego = 0.5;
    wait(s, 6);
    expect(s.stormedOff).toBe(false);
    expect(s.mode).toBe('review');
  });

  it('puts the stage back for the title', () => {
    const s = createShow(44, undefined, 'ballroom');
    startGig(s, 'show');
    s.gear.vocals.micTilt = 0.6;
    s.gear.bass.fault = 'crackle';
    s.gear.wind.strip = null;
    Object.assign(s, { booLevel: 1, stormedOff: true, blackout: true, shake: 1, tomatoes: [{}], scapegoat: 'bass' });
    s.strips[0]!.tripped = true;
    resetStage(s);
    expect(KINDS.every((k) => s.gear[k].fault === null && s.gear[k].micTilt === 0 && s.gear[k].strip !== null)).toBe(true);
    expect([s.booLevel, s.stormedOff, s.blackout, s.shake, s.tomatoes.length, s.scapegoat, s.strips[0]!.tripped]).toEqual([0, false, false, 0, 0, null, false]);
  });
});
