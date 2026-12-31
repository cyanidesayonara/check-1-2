import { describe, expect, it } from 'vitest';
import { playSeededShow } from './bot.ts';
import { PLAYERS, type PlayerKind } from '../src/sim/roster.ts';
import { ACTIVITY_HZ, type SongSpec } from '../src/sim/song.ts';
import { createShow, setSong, startGig, stepShow, trackHealth, type ShowState } from '../src/sim/show.ts';

const LEN_S = 60;
const IDLE = { moveX: 0, moveY: 0, useDown: false, usePressed: false, crouchDown: false };

/** A player's own song in which only these tracks play, all the way through. */
function ownSong(present: readonly PlayerKind[]): SongSpec {
  const sections = [{ name: 'Verse', t: 0, end: 30 }, { name: 'Chorus', t: 30, end: LEN_S }];
  const level = Object.fromEntries(present.map((k) => [k, new Float32Array(LEN_S * ACTIVITY_HZ).fill(0.6)]));
  return { title: 'Mine', len: LEN_S, bpm: 124, phase: 0, custom: true, present: new Set(present), sections, moments: [sections[1]!], lyrics: [], level };
}

function showWith(present: readonly PlayerKind[], seconds: number): ShowState {
  const s = createShow(9);
  setSong(s, ownSong(present));
  startGig(s, 'show', { skipSetup: true });
  for (let f = 0; s.songTime < seconds && s.mode !== 'review' && f < 60 * 120; f++) stepShow(s, IDLE, 1 / 60);
  return s;
}

describe('a song without the whole band', () => {
  it('still breaks something, in a track that is there', () => {
    // Every band there can be: one bit for each track.
    for (let mix = 1; mix < 2 ** PLAYERS.length; mix++) {
      const present = PLAYERS.filter((_, i) => (mix >> i) & 1);
      const s = showWith(present, 25);
      expect(s.pastFaults.length, present.join()).toBeGreaterThan(0);
      expect(present).toContain(s.pastFaults[0]!.kind);
    }
  });

  it('goes on breaking things when only one musician plays', () => {
    const s = createShow(9);
    setSong(s, ownSong(['bass']));
    startGig(s, 'show', { skipSetup: true });
    // Somebody mends each fault after a moment.
    for (let f = 0; s.mode !== 'review' && f < 60 * 120; f++) {
      stepShow(s, IDLE, 1 / 60);
      if (s.badT > 2) s.gear.bass.fault = null;
    }
    expect(s.pastFaults.length).toBeGreaterThan(2);
  });

  it('can be won by ear, with the two and four tracks a splitter writes', () => {
    for (const present of [['vocals', 'other'], ['vocals', 'drums', 'bass', 'other']] as const) {
      for (const seed of [1, 2, 3, 4]) {
        const s = playSeededShow(seed, 0.9, 2, 'cellar', { song: ownSong(present) });
        expect(s.stormedOff, `${present.join()} ${seed}`).toBe(false);
        expect(s.fixesTotal, `${present.join()} ${seed}`).toBeGreaterThan(1);
      }
    }
  });

  it('has its singer on stage when there is nothing to sing', () => {
    const s = showWith(['drums', 'guitar'], 5);
    expect(s.band.vocals.there).toBe(true);
    s.roadie.x = s.band.vocals.x + 0.1;
    s.roadie.z = s.band.vocals.z;
    stepShow(s, IDLE, 1 / 60);
    expect(Math.hypot(s.roadie.x - s.band.vocals.x, s.roadie.z - s.band.vocals.z)).toBeGreaterThan(0.3);
  });

  it('does not take a musician who was never booked for a broken track', () => {
    const s = showWith(['vocals', 'bass'], 1);
    for (const k of PLAYERS) expect(trackHealth(s, k), k).toBe(null);
    expect(s.badT).toBe(0);
  });
});
