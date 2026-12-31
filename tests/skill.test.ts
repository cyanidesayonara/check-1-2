// Ears win the show and guessing does not. A sample of shows, because any four seeds can happen to agree with you.

import { describe, expect, it, vi } from 'vitest';
import { FAULT_SOUNDS, type FaultSound } from '../src/sim/ears.ts';
import { BLAME } from '../src/sim/words.ts';
import { fill, PLAYERS, type PlayerKind } from '../src/sim/roster.ts';
import { createShow, startGig, stepShow, UNLOCK_STARS, VENUE_ORDER, type ShowState, type VenueId } from '../src/sim/show.ts';
import { looksHealthy } from '../src/view/animate.ts';
import { playSeededShow } from './bot.ts';

/** A sample of shows takes a second or two, more on a busy machine. */
vi.setConfig({ testTimeout: 30_000 });

const IDLE = { moveX: 0, moveY: 0, useDown: false, usePressed: false, crouchDown: false };
const play = (shows: number, accuracy: number, listenSeconds: number, venue: VenueId) =>
  Array.from({ length: shows }, (_, i) => playSeededShow(500 + i, accuracy, listenSeconds, venue));
const share = (shows: ShowState[], is: (s: ShowState) => boolean) => shows.filter(is).length / shows.length;
const passed = (s: ShowState) => !s.stormedOff && s.report!.stars >= UNLOCK_STARS;

describe.each(VENUE_ORDER)('skill in %s', (venue) => {
  it('lets good ears finish every show, also slow ones', () => {
    for (const listenSeconds of [2, 5]) {
      const shows = play(8, 0.9, listenSeconds, venue);
      expect(share(shows, passed)).toBe(1);
    }
  });

  it.each([['patient', 3], ['quick', 0.5]] as const)('sends a %s guesser home, but for the very lucky', (_, listenSeconds) => {
    const shows = play(30, 0, listenSeconds, venue);
    expect(share(shows, (s) => s.stormedOff)).toBeGreaterThan(0.75);
    expect(share(shows, passed)).toBeLessThan(0.12);
  });
});

it('never has the singer give the broken instrument away', () => {
  for (const pointing of [true, false]) {
    for (const guilty of ['drums', 'guitar', 'bass', 'piano', 'other'] as const) {
      for (let seed = 1; seed <= 12; seed++) {
        const s = createShow(seed);
        s.settings.pointing = pointing;
        startGig(s, 'show', { skipSetup: true });
        const said: string[] = [];
        while (s.songTime < 14) {
          s.dueFaultT = Infinity;
          if (s.songTime > 9 && !s.gear[guilty].fault) Object.assign(s, { pendingBlame: guilty, blameTimer: 1 }).gear[guilty].fault = 'cut';
          for (const e of stepShow(s, IDLE, 1 / 60)) if (e.type === 'caption' && e.text.startsWith(`${s.cast.vocals.short}:`)) said.push(e.text);
        }
        expect(said.length).toBeGreaterThan(0);
        const told = BLAME[guilty].map((line) => fill(line, s.cast));
        for (const line of said) expect(told.some((t) => line.includes(t)), `${guilty}: ${line}`).toBe(false);
      }
    }
  }
});

it('lets somebody who is right half the time get through the first venue more often than not', () => {
  expect(share(play(30, 0.5, 3, 'cellar'), passed)).toBeGreaterThan(0.5);
});

it('has the sound desk say what broke only to whoever asked', () => {
  const heard = (kind: PlayerKind, sound: FaultSound, naming: boolean) => {
    const s = createShow(8);
    s.settings.naming = naming;
    startGig(s, 'show', { skipSetup: true });
    const said: string[] = [];
    while (s.songTime < 30 && !s.stormedOff) {
      s.dueFaultT = Infinity;
      if (s.songTime > 9) s.gear[kind].fault = sound;
      for (const e of stepShow(s, IDLE, 1 / 60)) if (e.type === 'caption' && e.text.startsWith('Sound desk')) said.push(e.text);
    }
    return said;
  };
  const vague = PLAYERS.flatMap((k) => FAULT_SOUNDS[k].map((f) => heard(k, f, false)));
  // The same words whatever broke, so there is nothing to work out from them.
  for (const said of vague) expect(said).toEqual(vague[0]);
  expect(vague[0]).toHaveLength(2);
  expect(heard('guitar', 'cut', true).join()).toMatch(/guitar.*guitar/i);
});

it('shows nothing of a dead track by eye, unless the desk is on or it is the microphone', () => {
  const s = createShow(3);
  startGig(s, 'show', { skipSetup: true });
  while (s.mode !== 'show') stepShow(s, IDLE, 1 / 60);
  for (const k of PLAYERS) {
    s.gear[k].fault = 'cut';
    expect(looksHealthy(s, k), k).toBe(k !== 'vocals');
    s.settings.desk = true;
    expect(looksHealthy(s, k), k).toBe(false);
    s.settings.desk = false;
  }
});
