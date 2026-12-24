import { describe, expect, it } from 'vitest';
import { band, levels, songsIn, trackOf, UNTITLED, type Track } from '../src/audio/stems.ts';

const pick = (...paths: string[]) => songsIn(paths.map((path) => ({ path, file: path })));
const RATE = 8000;
/** Seconds of noise at a level, only between from and to. */
const noise = (secs: number, db: number, from = 0, to = secs) => {
  const amp = 10 ** (db / 20) * Math.sqrt(3);
  let seed = 7;
  return levels(Float32Array.from({ length: secs * RATE }, (_, i) => {
    seed = (seed * 16807) % 2147483647;
    return i >= from * RATE && i < to * RATE ? (seed / 2147483647 * 2 - 1) * amp : 0;
  }), RATE);
};
const lineUp = (o: Partial<Record<Track, Float32Array>>) => band(new Map(Object.entries(o) as [Track, Float32Array][]));

describe('files from Stemma', () => {
  it('reads an export folder: one file a track, named for the track', () => {
    const [song] = pick(...['vocals', 'drums', 'bass', 'other', 'guitar', 'piano'].map((t) => `Leash Law/${t}.wav`));
    expect(song!.title).toBe('Leash Law');
    expect([...song!.tracks.keys()].sort()).toEqual(['bass', 'drums', 'guitar', 'other', 'piano', 'vocals']);
  });
  it('reads a library folder and leaves the original and the takes alone', () => {
    const songs = pick('0123456789ab/original.mp3', '0123456789ab/vocals.wav', '0123456789ab/other.wav',
      '0123456789ab/recording_take1.wav', '0123456789ab/.separation-complete.json');
    expect(songs).toHaveLength(1);
    expect(songs[0]!.title).toBe(UNTITLED);
    expect([...songs[0]!.tracks.values()]).toEqual(['0123456789ab/vocals.wav', '0123456789ab/other.wav']);
  });
  it('keeps several songs apart', () => {
    expect(pick('Set/One/bass.mp3', 'Set/Two/bass.mp3', 'Set/Two/drums.mp3').map((s) => [s.title, s.tracks.size])).toEqual([['One', 1], ['Two', 2]]);
  });
  it('takes loose files with no folder, as a phone hands them over', () => {
    expect(pick('vocals.mp3', 'drums.mp3')[0]).toMatchObject({ title: UNTITLED });
  });
  it('takes names from other splitters, and the lossless copy when there are two', () => {
    const [song] = pick('My Song_vocals.mp3', 'My Song_vocals.wav', 'My Song (drums).mp3');
    expect(song).toMatchObject({ title: 'My Song' });
    expect(song!.tracks.get('vocals')).toBe('My Song_vocals.wav');
    expect(song!.tracks.has('drums')).toBe(true);
  });
  it.each(['original.mp3', 'cover.jpg', 'bassoon.wav', 'vocals.txt', 'guitars.wav'])('ignores %s', (n) => expect(trackOf(n)).toBeNull());
});

describe('who is in the band', () => {
  it('books nobody for a silent track', () => {
    expect(lineUp({ vocals: noise(60, -18), bass: noise(60, -20), piano: noise(60, -120) })).toEqual(['vocals', 'bass']);
  });
  it('does not mistake leakage for a pianist', () => {
    expect(lineUp({ drums: noise(60, -14), piano: noise(60, -52) })).toEqual(['drums']);
  });
  it('books somebody who only plays the solo', () => {
    expect(lineUp({ drums: noise(100, -14), guitar: noise(100, -20, 60, 72) })).toEqual(['drums', 'guitar']);
  });
  it('does not book somebody for one stray hit', () => {
    expect(lineUp({ drums: noise(100, -14), piano: noise(100, -20, 60, 61) })).toEqual(['drums']);
  });
  it('works on a quiet recording', () => {
    expect(lineUp({ vocals: noise(60, -40), other: noise(60, -44), bass: noise(60, -80) })).toEqual(['vocals', 'other']);
  });
  it('copes with a song that is all silence', () => expect(lineUp({ vocals: noise(10, -120) })).toEqual([]));
});
