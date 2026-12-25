// The picture gives up resolution to stay smooth, and only when it has to.

import { describe, expect, it } from 'vitest';
import { Quality } from '../src/view/quality.ts';

const run = (q: Quality, dt: number, frames: number) => { for (let i = 0; i < frames; i++) q.note(dt); };

describe('picture quality', () => {
  it('stays full on a smooth screen, hiccups and hidden tabs included', () => {
    const q = new Quality();
    run(q, 1 / 60, 600);
    q.note(0.12);
    q.note(8);
    run(q, 1 / 60, 600);
    expect(q.scale).toBe(1);
  });

  it('steps down while frames are late, stops at half and does not climb back', () => {
    const q = new Quality();
    run(q, 1 / 25, 50);
    expect(q.scale).toBeLessThan(1);
    run(q, 1 / 30, 2000);
    expect(q.scale).toBe(0.5);
    run(q, 1 / 60, 2000);
    expect(q.scale).toBe(0.5);
  });

  it('gives the full picture back when fewer pixels did not help, and does not try again', () => {
    const q = new Quality();
    run(q, 1 / 30, 150);
    expect(q.scale).toBe(0.5);
    run(q, 1 / 30, 50);
    expect(q.scale).toBe(1);
    run(q, 1 / 30, 2000);
    expect(q.scale).toBe(1);
  });
});
