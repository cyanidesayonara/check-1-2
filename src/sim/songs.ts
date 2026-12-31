// Each venue has a song of its own, so listening is a different job in each: a normal rock song, a ballad where players sit out, and a wall of noise.

import { PLAYERS, type PlayerKind } from './roster.ts';
import { SCORES } from './scores.ts';
import { ACTIVITY_HZ, createShippedSong, unpackLevel, type SongSection, type SongSpec } from './song.ts';
import type { VenueId } from './venues.ts';

function fromScore(id: keyof typeof SCORES): SongSpec {
  const s = SCORES[id];
  const sections: SongSection[] = s.sections.map(([name, t, end]) => ({ name, t, end }));
  return {
    title: s.title,
    len: s.len,
    bpm: s.bpm,
    phase: 0,
    custom: false,
    present: new Set<PlayerKind>(PLAYERS),
    sections,
    moments: sections.filter((x) => /Chorus|Solo|Break/.test(x.name)),
    lyrics: s.lyrics.map(([t, end, text]) => ({ t, end, text })),
    level: Object.fromEntries(PLAYERS.map((k) => [k, unpackLevel(s.level[k])])),
  };
}

const MADE: Partial<Record<VenueId, SongSpec>> = {};

/** The song of the house. Always the same object for the same venue, so it can be compared. */
export function houseSong(venue: VenueId): SongSpec {
  return (MADE[venue] ??= venue === 'cellar' ? createShippedSong() : fromScore(venue));
}

/** When everything the song has for this player is over, in seconds. */
export function lastNote(song: SongSpec, kind: PlayerKind): number {
  const env = song.level[kind];
  let i = env?.length ?? 0;
  while (i > 0 && (env![i - 1] ?? 0) < 0.09) i--;
  return i / ACTIVITY_HZ;
}
