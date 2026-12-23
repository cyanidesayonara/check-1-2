// A player's own song, as Stemma writes it (docs/specs/stems.md). Pure: no DOM and no audio
// context, so every naming and silence rule is a test. The files are only ever read here, on
// the player's device.

export const TRACKS = ['vocals', 'drums', 'bass', 'guitar', 'piano', 'other'] as const;
export type Track = (typeof TRACKS)[number];

/** Best first: a song that has both keeps the lossless one. */
const FORMATS = ['wav', 'flac', 'mp3', 'ogg', 'm4a'] as const;

export interface Picked<F> { path: string; file: F }
export interface Song<F> { title: string; tracks: Map<Track, F> }

/** "vocals.wav", and the "My Song_vocals.wav" that other splitters write. */
export function trackOf(fileName: string): { track: Track; rank: number; before: string } | null {
  const m = /^(?:(.*?)[\s_\-.(\[]+)?(vocals|drums|bass|guitar|piano|other)[)\]]?\.([a-z0-9]+)$/i.exec(fileName);
  if (!m) return null;
  const rank = FORMATS.indexOf(m[3]!.toLowerCase() as (typeof FORMATS)[number]);
  if (rank < 0) return null;
  return { track: m[2]!.toLowerCase() as Track, rank, before: (m[1] ?? '').trim() };
}

/** Stemma's own library names a song's folder with twelve hex digits. That is not a title. */
const LIBRARY_ID = /^[0-9a-f]{12}$/;
export const UNTITLED = 'Untitled';

/** One song for each folder that holds tracks, in the order they were picked. */
export function songsIn<F>(picked: Iterable<Picked<F>>): Song<F>[] {
  const songs = new Map<string, Song<F> & { ranks: Map<Track, number> }>();
  for (const { path, file } of picked) {
    const parts = path.split(/[\\/]/).filter(Boolean), name = parts.pop() ?? '', hit = trackOf(name);
    if (!hit || name.startsWith('.')) continue;
    const folder = parts.join('/'), key = `${folder}|${hit.before.toLowerCase()}`, last = parts.at(-1) ?? '';
    let song = songs.get(key);
    if (!song) {
      const title = hit.before || (LIBRARY_ID.test(last) ? '' : last) || UNTITLED;
      songs.set(key, song = { title, tracks: new Map(), ranks: new Map() });
    }
    if (hit.rank < (song.ranks.get(hit.track) ?? Infinity)) { song.tracks.set(hit.track, file); song.ranks.set(hit.track, hit.rank); }
  }
  return [...songs.values()].map(({ title, tracks }) => ({ title, tracks }));
}

// Who is in the band. A separator always writes every track its model knows, so a song with no
// piano still has a piano.wav, with a little of everything else leaking into it.
export const WINDOW_S = 0.4;
/** This far under the song's loud moments a track is leakage, not playing. */
export const LEAK_DB = -32;
/** Nobody hears this, whatever the rest does. */
export const FLOOR_DB = -60;
/** A musician plays at least this share of the song, or was never booked. */
export const BOOKED_SHARE = 0.04;

/** Loudness of each window of one channel, in dB below full scale. */
export function levels(samples: Float32Array, rate: number): Float32Array {
  const size = Math.max(1, Math.round(rate * WINDOW_S)), out = new Float32Array(Math.ceil(samples.length / size));
  for (let w = 0; w < out.length; w++) {
    const from = w * size, to = Math.min(samples.length, from + size);
    let sum = 0;
    for (let i = from; i < to; i++) sum += samples[i]! * samples[i]!;
    out[w] = 10 * Math.log10(sum / (to - from) + 1e-12);
  }
  return out;
}

/** The tracks somebody has to stand on stage for. */
export function band(byTrack: ReadonlyMap<Track, Float32Array>): Track[] {
  const all = [...byTrack.values()].flatMap((l) => [...l]).sort((a, b) => a - b);
  const loud = all[Math.floor(all.length * 0.95)] ?? -Infinity, bar = Math.max(FLOOR_DB, loud + LEAK_DB);
  return TRACKS.filter((t) => {
    const l = byTrack.get(t);
    return !!l && l.length > 0 && l.reduce((n, v) => n + (v > bar ? 1 : 0), 0) / l.length >= BOOKED_SHARE;
  });
}
