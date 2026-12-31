import { describe, expect, it } from 'vitest';
import { LOOKAHEAD_S } from '../src/sim/ears.ts';
import { BLAME, BLAME_NOBODY, CREDIT, HINT, VAGUE_DEEP_HINT, VAGUE_HINT, WRONG } from '../src/sim/words.ts';
import { createRng, fill, HIRED_SEATS, PLAYERS, rollCast, type Cast } from '../src/sim/roster.ts';
import {
  createShow, rerollBand, startGig, stepShow, toggleWatchPlug, trackHealth,
  type SimInput,
} from '../src/sim/show.ts';
import { playSeededShow } from './bot.ts';
import { isTrackActive } from '../src/sim/song.ts';

const IDLE: SimInput = { moveX: 0, moveY: 0, useDown: false, usePressed: false, crouchDown: false };

describe('seeded roster and jokes', () => {
  it('never books one player on two seats or repeats anybody two nights running', () => {
    const rng = createRng(99);
    let last: Cast | undefined;
    for (let i = 0; i < 2000; i++) {
      const cast = rollCast(rng, last);
      const names = HIRED_SEATS.map((s) => cast[s].name);
      expect(new Set(names).size).toBe(HIRED_SEATS.length);
      if (last) {
        expect(cast.band.name).not.toBe(last.band.name);
        expect(cast.vocals.name).not.toBe(last.vocals.name);
        for (const n of names) expect(HIRED_SEATS.map((s) => last![s].name)).not.toContain(n);
      }
      last = cast;
    }
  });

  it('fills every blame, credit and desk hint template with no leftover tokens', () => {
    const rng = createRng(42);
    const lines = [
      ...Object.values(WRONG).flat(),
      ...Object.values(BLAME).flat(),
      ...BLAME_NOBODY,
      ...VAGUE_HINT,
      VAGUE_DEEP_HINT,
      ...CREDIT,
      ...Object.values(HINT).flatMap((m) => Object.values(m)),
    ];
    for (let i = 0; i < 60; i++) {
      const cast = rollCast(rng);
      for (const tmpl of lines) {
        const rendered = fill(tmpl, cast);
        expect(rendered).not.toMatch(/\{|\}|undefined/);
      }
    }
  });
});

describe('pure show simulation', () => {
  it('replays identically from the same seed and inputs', () => {
    const a = createShow(777);
    const b = createShow(777);
    startGig(a, 'show');
    startGig(b, 'show');
    for (let i = 0; i < 1200; i++) {
      const inp: SimInput = { moveX: Math.sin(i * 0.05), moveY: Math.cos(i * 0.03), useDown: i % 40 < 10, usePressed: i % 40 === 0, crouchDown: i % 90 > 60 };
      stepShow(a, inp, 1 / 60);
      stepShow(b, inp, 1 / 60);
    }
    expect(a.ego).toBe(b.ego);
    expect(a.roadie).toEqual(b.roadie);
    expect(a.pastFaults).toEqual(b.pastFaults);
  });

  it('only breaks tracks that are playing and will keep playing, and never the same track twice in a row', () => {
    const s = playSeededShow(2026, 0.95, 1.5);
    expect(s.pastFaults.length).toBeGreaterThanOrEqual(4);
    for (let i = 0; i < s.pastFaults.length; i++) {
      const f = s.pastFaults[i]!;
      if (i > 0) expect(f.kind).not.toBe(s.pastFaults[i - 1]!.kind);
      let audible = 0;
      for (let w = 0; w < LOOKAHEAD_S * 2; w++) {
        if (isTrackActive(s.song, f.kind, f.t + w * 0.5)) audible++;
      }
      expect(audible / (LOOKAHEAD_S * 2)).toBeGreaterThan(0.75);
    }
  });

  it('isolates faults in watch mode to the single unplugged track', () => {
    const s = createShow(101);
    startGig(s, 'watch');
    stepShow(s, IDLE, 0.1);
    for (const k of PLAYERS) expect(trackHealth(s, k)).toBeNull();
    toggleWatchPlug(s, 'bass');
    expect(trackHealth(s, 'bass')).toBe('cut');
    for (const k of PLAYERS) {
      if (k !== 'bass') expect(trackHealth(s, k)).toBeNull();
    }
    toggleWatchPlug(s, 'bass');
    expect(trackHealth(s, 'bass')).toBeNull();
    rerollBand(s);
    expect(s.cast.other.name).toBe('OTHER');
  });

  it('requires distinct physical fixes for cut, crackle, dull and drooping mic faults', () => {
    const setupShow = () => {
      const s = createShow(505);
      startGig(s, 'show', { skipSetup: true });
      for (let i = 0; i < 60 * 14; i++) stepShow(s, IDLE, 1 / 60);
      for (const k of PLAYERS) { s.gear[k].fault = null; s.gear[k].diagnosed = false; s.gear[k].fixHits = 0; }
      s.dueFaultT = 999;
      return s;
    };

    // 1. Crackle: inspect then wiggle 3 taps.
    const sCrackle = setupShow();
    sCrackle.gear.bass.fault = 'crackle';
    sCrackle.roadie.x = sCrackle.gear.bass.x;
    sCrackle.roadie.z = sCrackle.gear.bass.z + 0.8;
    for (let i = 0; i < 50; i++) stepShow(sCrackle, { ...IDLE, useDown: true, usePressed: i === 0 }, 1 / 60);
    expect(sCrackle.gear.bass.diagnosed).toBe(true);
    expect(sCrackle.prompt?.id).toBe('wiggle:bass');
    for (let tap = 0; tap < 3; tap++) {
      stepShow(sCrackle, { ...IDLE, useDown: true, usePressed: true }, 1 / 60);
      stepShow(sCrackle, IDLE, 1 / 60);
    }
    expect(trackHealth(sCrackle, 'bass')).toBeNull();

    // 2. Dull: inspect then thump twice.
    const sDull = setupShow();
    sDull.gear.guitar.fault = 'dull';
    sDull.roadie.x = sDull.gear.guitar.x;
    sDull.roadie.z = sDull.gear.guitar.z + 0.8;
    for (let i = 0; i < 50; i++) stepShow(sDull, { ...IDLE, useDown: true, usePressed: i === 0 }, 1 / 60);
    expect(sDull.prompt?.id).toBe('thump:guitar');
    stepShow(sDull, { ...IDLE, useDown: true, usePressed: true }, 1 / 60);
    expect(trackHealth(sDull, 'guitar')).toBe('dull');
    stepShow(sDull, IDLE, 1 / 60);
    stepShow(sDull, { ...IDLE, useDown: true, usePressed: true }, 1 / 60);
    expect(trackHealth(sDull, 'guitar')).toBeNull();

    // 3. Droop: mic tilts down, inspect then hold to brace stand upright.
    const sDroop = setupShow();
    sDroop.gear.vocals.fault = 'droop';
    sDroop.roadie.x = sDroop.gear.vocals.x;
    sDroop.roadie.z = sDroop.gear.vocals.z + 0.8;
    for (let i = 0; i < 30; i++) stepShow(sDroop, IDLE, 1 / 60);
    expect(sDroop.gear.vocals.micTilt).toBeGreaterThan(0.5);
    for (let i = 0; i < 50; i++) stepShow(sDroop, { ...IDLE, useDown: true, usePressed: i === 0 }, 1 / 60);
    expect(sDroop.prompt?.id).toBe('brace:vocals');
    for (let i = 0; i < 100; i++) stepShow(sDroop, { ...IDLE, useDown: true, usePressed: i === 0 }, 1 / 60);
    expect(trackHealth(sDroop, 'vocals')).toBeNull();
    for (let i = 0; i < 30; i++) stepShow(sDroop, IDLE, 1 / 60);
    expect(sDroop.gear.vocals.micTilt).toBeLessThan(0.1);
  });
});

describe('OTHER', () => {
  it('brings a new instrument to every show, and it is known a show ahead', () => {
    const s = createShow(77);
    for (let i = 0; i < 6; i++) {
      const promised = s.otherNext;
      startGig(s, 'show');
      expect(s.otherActive).toBe(promised);
      expect(s.otherNext).not.toBe(promised);
    }
  });
});
