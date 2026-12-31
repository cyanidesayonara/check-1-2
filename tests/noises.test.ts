import { describe, expect, it } from 'vitest';
import { JET_S, jetNoise, rainNoise, vanNoise } from '../src/audio/noises.ts';
import { createShow, stepShow } from '../src/sim/show.ts';
import { sectionAt } from '../src/sim/song.ts';

const RATE = 44100;
const size = (a: Float32Array) => Math.sqrt(a.reduce((sum, v) => sum + v * v, 0) / a.length);
const most = (a: Float32Array) => a.reduce((m, v) => Math.max(m, Math.abs(v)), 0);

describe('sounds made here', () => {
  it('are whole numbers of the size a speaker can take', () => {
    for (const make of [rainNoise, vanNoise, jetNoise]) {
      const a = make(RATE);
      expect(a.every(Number.isFinite)).toBe(true);
      expect(size(a)).toBeGreaterThan(0.03);
      expect(most(a)).toBeLessThan(3);
    }
  });

  it('goes round in the van without a click', () => {
    const a = vanNoise(RATE);
    let step = 0;
    for (let i = 1; i < a.length; i++) step = Math.max(step, Math.abs(a[i]! - a[i - 1]!));
    expect(Math.abs(a[0]! - a[a.length - 1]!)).toBeLessThanOrEqual(step);
  });

  it('lets a jet die before the player has to listen again', () => {
    const a = jetNoise(RATE);
    expect(a.length).toBe(Math.round(RATE * JET_S));
    expect(size(a.subarray(RATE))).toBeLessThan(size(a.subarray(0, RATE / 4)) * 0.15);
    expect(Math.abs(a[a.length - 1]!)).toBeLessThan(0.001);
  });

  it('blows the jets once for every chorus, on its first beat', () => {
    const s = createShow(5);
    s.mode = 'show';
    s.watch = true;
    let [jets, choruses, was] = [0, 0, false];
    for (let i = 0; i < 60 * (s.song.len - 1); i++) {
      jets += stepShow(s, { mx: 0, my: 0 } as never, 1 / 60).filter((e) => e.type === 'sfx' && e.name === 'jet').length;
      const big = /Chorus|Big/.test(sectionAt(s.song, s.songTime));
      if (big && !was) choruses++;
      was = big;
    }
    expect(choruses).toBeGreaterThan(1);
    expect(jets).toBe(choruses);
  });
});
