import { describe, expect, it } from 'vitest';
import { fitTo, planFit, ROOM_BYTES } from '../src/audio/fit.ts';

const RATE = 1000;
function sound(channels: number, length: number, fill = 0.5): AudioBuffer {
  const data = Array.from({ length: channels }, () => new Float32Array(length).fill(fill));
  return { numberOfChannels: channels, length, sampleRate: RATE, duration: length / RATE, getChannelData: (c: number) => data[c]! } as unknown as AudioBuffer;
}

describe('fitting an own song in memory', () => {
  it('leaves a song that fits alone', () => {
    const s = sound(2, 3 * RATE);
    const plan = planFit([s], 3);
    expect(plan).toEqual({ lengths: [3 * RATE], mono: false });
    expect(fitTo(sound, s, plan.lengths[0]!, plan.mono)).toBe(s);
  });

  it('drops what comes after the end of the show', () => {
    const out = fitTo(sound, sound(2, 9 * RATE), planFit([sound(2, 9 * RATE)], 4).lengths[0]!, false);
    expect([out.length, out.numberOfChannels]).toEqual([4 * RATE, 2]);
    expect(out.getChannelData(1)[0]).toBe(0.5);
  });

  it('keeps six long tracks inside the room there is', () => {
    const track = { length: 400 * 48000, numberOfChannels: 2, sampleRate: 48000 };
    const plan = planFit(Array(6).fill(track), 240);
    expect(plan.mono).toBe(true);
    expect(plan.lengths.reduce((a, n) => a + n * 4, 0)).toBeLessThan(ROOM_BYTES * 1.1);
  });

  it('is as loud in one channel as it was in two', () => {
    const out = fitTo((c, n) => sound(c, n, 0), sound(2, RATE), RATE, true);
    // A centered panner gives each ear cos(45 degrees) of a single channel.
    expect(out.getChannelData(0)[10]! * Math.cos(Math.PI / 4)).toBeCloseTo(0.5, 5);
  });
});
