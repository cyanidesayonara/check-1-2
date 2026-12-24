// Song structure, lyric cues and quarter-second activity maps for the pure simulation.
// Keeps "I Did It All Myself" playable in headless tests without decoding audio first.

import { NAMES, PLAYERS, type PlayerKind } from './roster.ts';

/** Activity envelopes sample four times a second so fault checks and stage meters stay light. */
export const ACTIVITY_HZ = 4;
/** Normalized RMS threshold above which a track counts as audible right now. */
export const ACTIVE_LEVEL = 0.09;

export interface SongSection {
  name: string;
  t: number;
  end: number;
}

export interface LyricLine {
  t: number;
  end: number;
  text: string;
}

export interface SongSpec {
  title: string;
  len: number;
  bpm: number;
  phase: number;
  custom: boolean;
  present: ReadonlySet<PlayerKind>;
  sections: readonly SongSection[];
  moments: readonly SongSection[];
  lyrics: readonly LyricLine[];
  /** Normalized 0..1 loudness per track at ACTIVITY_HZ windows. */
  level: Partial<Record<PlayerKind, Float32Array>>;
}

export function isTrackActive(song: SongSpec, kind: PlayerKind, t: number): boolean {
  const env = song.level[kind];
  if (!env || t < 0 || t >= song.len) return false;
  const idx = Math.floor(t * ACTIVITY_HZ);
  return Math.max(env[idx] ?? 0, env[idx + 1] ?? 0) > ACTIVE_LEVEL;
}

export function sectionAt(song: SongSpec, t: number): string {
  let current = song.sections[0]?.name ?? 'Verse';
  for (const sec of song.sections) {
    if (t >= sec.t) current = sec.name;
  }
  return current;
}

export function nextMoment(song: SongSpec, t: number): SongSection | null {
  return song.moments.find((m) => m.t > t - 0.05) ?? null;
}

// ---------- Shipped song: "I Did It All Myself" ----------
export const SHIPPED_BPM = 132;
const STEP_S = 60 / SHIPPED_BPM / 4;
const BAR_S = STEP_S * 16;

const FORM: readonly (readonly [string, number])[] = [
  ['Intro', 4], ['Verse', 8], ['Build', 4], ['Chorus', 8],
  ['Verse', 8], ['Build', 4], ['Chorus', 8], ['Solo', 8],
  ['Break', 4], ['Chorus', 8], ['End', 2],
];

function buildSections(): { sections: SongSection[]; totalBars: number } {
  let bar = 0;
  const sections = FORM.map(([name, bars]) => {
    const sec = { name, t: bar * BAR_S, end: (bar + bars) * BAR_S };
    bar += bars;
    return sec;
  });
  return { sections, totalBars: bar };
}

const BUILT = buildSections();
/** Tail ring-out past the final bar, matching music/render.py. */
const RING_OUT_S = 1.6;
export const SHIPPED_LEN = BUILT.totalBars * BAR_S + RING_OUT_S;

const VERSE_1: readonly (readonly [number, number, string])[] = [
  [0, 1.4, 'I carried every amplifier'],
  [2, 1.4, 'I drove the van all night'],
  [4, 1.4, 'I rigged the lights with just my teeth'],
  [6, 1.4, 'I got the wiring right'],
];

const VERSE_2: readonly (readonly [number, number, string])[] = [
  [0, 1.4, 'I soldered every single cable'],
  [2, 1.4, 'I swept the floor alone'],
  [4, 1.4, 'There\u2019s no man dressed in black behind me'],
  [6, 1.4, 'I\u2019m up here on my own'],
];

const BUILD_LINES: readonly (readonly [number, number, string])[] = [
  [0, 1.6, 'If you see somebody crawling'],
  [2, 1.7, 'that\u2019s my talent passing through'],
];

const CHORUS_LINES: readonly (readonly [number, number, string])[] = [
  [0, 1.45, 'I did it all myself'],
  [2, 1.45, 'I did it all myself'],
  [4, 1.65, 'Nobody helped, nobody helped'],
  [6, 1.65, 'I did it all myself'],
];

const BREAK_LINES: readonly (readonly [number, number, string])[] = [
  [0, 0.9, 'Who did it? I did!'],
  [1, 0.9, 'Who built it? I did!'],
  [2, 0.9, 'Who lit it? I did!'],
  [3, 0.95, 'Who\u2019s the one? Me! Me!'],
];

function buildLyrics(sections: readonly SongSection[]): LyricLine[] {
  const out: LyricLine[] = [];
  let verseIdx = 0;
  let chorusIdx = 0;
  for (const sec of sections) {
    const push = (lines: readonly (readonly [number, number, string])[]) => {
      for (const [barOffset, barsLong, text] of lines) {
        const start = sec.t + barOffset * BAR_S + 2 * STEP_S;
        out.push({ t: start, end: start + barsLong * BAR_S, text });
      }
    };
    if (sec.name === 'Verse') push(verseIdx++ === 0 ? VERSE_1 : VERSE_2);
    else if (sec.name === 'Build') push(BUILD_LINES);
    else if (sec.name === 'Break') push(BREAK_LINES);
    else if (sec.name === 'Chorus') {
      chorusIdx++;
      if (chorusIdx < 3) push(CHORUS_LINES);
      else {
        push(CHORUS_LINES.slice(0, 3));
        const start = sec.t + 6 * BAR_S;
        out.push({ t: start, end: start + 2.8 * BAR_S, text: 'I did it all myseeeelf!' });
      }
    }
  }
  return out;
}

/** Builds the default activity map from the score's bar arrangement before Web Audio decodes the MP3s. */
function buildScoreActivity(sections: readonly SongSection[], len: number): Record<PlayerKind, Float32Array> {
  const bins = Math.ceil(len * ACTIVITY_HZ);
  const out = Object.fromEntries(PLAYERS.map((k) => [k, new Float32Array(bins)])) as Record<PlayerKind, Float32Array>;
  const mark = (kind: PlayerKind, from: number, to: number, val: number) => {
    const a = Math.max(0, Math.floor(from * ACTIVITY_HZ));
    const b = Math.min(bins, Math.ceil(to * ACTIVITY_HZ));
    const arr = out[kind];
    for (let i = a; i < b; i++) arr[i] = Math.max(arr[i] ?? 0, val);
  };
  let verseCount = 0;
  for (const sec of sections) {
    const bars = Math.round((sec.end - sec.t) / BAR_S);
    if (sec.name === 'Intro') {
      mark('drums', sec.t, sec.end, 0.78);
      mark('bass', sec.t, sec.end, 0.82);
      mark('guitar', sec.t, sec.end, 0.8);
      mark('piano', sec.t + 2 * BAR_S, sec.end, 0.65);
      mark('other', sec.t + 2 * BAR_S, sec.end, 0.85);
    } else if (sec.name === 'Verse') {
      verseCount++;
      mark('drums', sec.t, sec.end, 0.82);
      mark('bass', sec.t, sec.end, 0.84);
      mark('guitar', sec.t, sec.end, 0.76);
      mark('piano', sec.t, sec.end, 0.62);
      mark('vocals', sec.t + 0.1, sec.end - 0.15, 0.9);
      if (verseCount > 1) mark('other', sec.t, sec.end, 0.6);
    } else if (sec.name === 'Build') {
      mark('drums', sec.t, sec.end, 0.88);
      mark('bass', sec.t, sec.end, 0.88);
      mark('guitar', sec.t, sec.end, 0.82);
      mark('piano', sec.t, sec.end, 0.75);
      mark('vocals', sec.t, sec.end - 0.1, 0.92);
    } else if (sec.name === 'Chorus') {
      mark('drums', sec.t, sec.end, 0.98);
      mark('bass', sec.t, sec.end, 0.95);
      mark('guitar', sec.t, sec.end, 0.95);
      mark('piano', sec.t, sec.end, 0.88);
      mark('vocals', sec.t, sec.end - 0.1, 1.0);
      for (let i = 1; i < bars; i += 2) {
        mark('other', sec.t + i * BAR_S + 4 * STEP_S, sec.t + (i + 1) * BAR_S, 0.92);
      }
    } else if (sec.name === 'Solo') {
      mark('drums', sec.t, sec.end, 0.92);
      mark('bass', sec.t, sec.end, 0.9);
      mark('guitar', sec.t, sec.end, 1.0);
      mark('piano', sec.t, sec.end, 0.66);
      mark('other', sec.t + 4 * BAR_S, sec.end, 0.78);
    } else if (sec.name === 'Break') {
      mark('drums', sec.t, sec.end, 0.72);
      mark('bass', sec.t, sec.end, 0.55);
      mark('piano', sec.t, sec.end, 0.58);
      mark('vocals', sec.t, sec.end, 0.94);
      mark('guitar', sec.end - BAR_S, sec.end, 0.78);
    } else if (sec.name === 'End') {
      for (const k of PLAYERS) {
        if (k !== 'vocals') mark(k, sec.t, sec.end + 0.5, 0.95);
      }
    }
  }
  return out;
}

export function createShippedSong(levelOverride?: Partial<Record<PlayerKind, Float32Array>>): SongSpec {
  const baseLevels = buildScoreActivity(BUILT.sections, SHIPPED_LEN);
  return {
    title: NAMES.song,
    len: SHIPPED_LEN,
    bpm: SHIPPED_BPM,
    phase: 0,
    custom: false,
    present: new Set<PlayerKind>(PLAYERS),
    sections: BUILT.sections,
    moments: BUILT.sections.filter((s) => /Chorus|Solo|Break/.test(s.name)),
    lyrics: buildLyrics(BUILT.sections),
    level: { ...baseLevels, ...levelOverride },
  };
}
