// Cuts are for watching. Nobody may lose sight of the roadie while there is something to do.

import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createShow, startGig, stepShow, type ShowState } from '../src/sim/show.ts';
import { Director, type Faces } from '../src/view/director.ts';

const IDLE = { moveX: 0, moveY: 0, useDown: false, usePressed: false, crouchDown: false };
const PIT_Z = 3.1;

/** Runs until done and tells for every frame whether it was filmed. */
function film(s: ShowState, input: (s: ShowState) => typeof IDLE, until: (s: ShowState) => boolean, each: (s: ShowState, d: Director, pos: THREE.Vector3) => void): void {
  const d = new Director(), pos = new THREE.Vector3(), look = new THREE.Vector3();
  const face: Faces = (k) => [s.band[k].x, 1.5, s.band[k].z];
  for (let i = 0; i < 60 * 240 && !until(s); i++) {
    stepShow(s, input(s), 1 / 60);
    const beat = (s.songTime * s.song.bpm) / 60;
    d.sync(s, beat, 1 / 60, face, true, pos, look);
    each(s, d, pos);
  }
}
const start = (kind: 'show' | 'watch'): ShowState => {
  const s = createShow(8);
  startGig(s, kind, { skipSetup: true });
  return s;
};

describe('the director', () => {
  it('shows every player as they are introduced and hands the camera back before the first note', () => {
    let [cuts, last] = [0, true];
    film(start('show'), () => IDLE, (s) => s.mode === 'show', (_s, d) => { if (d.cut && d.filming) cuts++; last = d.filming; });
    expect(cuts).toBe(6);
    expect(last).toBe(false);
  });

  it('gives the camera back as soon as the player walks, for the rest of the walk-on', () => {
    let filmed = 0;
    film(start('show'), (s) => (s.walkOnT < 6 && s.walkOnT > 5.8 ? { ...IDLE, moveX: 1 } : IDLE), (s) => s.mode === 'show', (s, d) => { if (d.filming && s.walkOnT < 5.7) filmed++; });
    expect(filmed).toBe(0);
  });

  it('never cuts away between the first note and the last', () => {
    let filmed = 0, bow = 0;
    film(start('show'), () => IDLE, (s) => s.mode === 'review', (s, d) => { if (s.mode === 'show' && d.filming) { if (s.endingT > 0) bow++; else filmed++; } });
    expect(filmed).toBe(0);
    expect(bow).toBeGreaterThan(60);
  });

  it('keeps cutting for somebody who only watches, never from inside the front rows, and stays wide while they choose a plug', () => {
    let [cuts, shortest, since] = [0, 99, 0];
    const s = start('watch');
    film(s, () => IDLE, (q) => q.mode === 'title' || q.endingT > 0, (_q, d, pos) => {
      since += 1 / 60;
      if (d.cut && d.filming) { if (cuts++ > 1) shortest = Math.min(shortest, since); since = 0; }
      // Low and behind the edge of the stage is somebody's hat.
      if (d.filming && pos.z > PIT_Z) expect(pos.y).toBeGreaterThan(1.9);
    });
    expect(cuts).toBeGreaterThan(12);
    expect(shortest).toBeGreaterThan(1.8);
    const again = start('watch'), d = new Director(), v = new THREE.Vector3();
    for (let i = 0; i < 200; i++) stepShow(again, IDLE, 1 / 60);
    again.watchPickT = 1;
    expect(d.sync(again, 9, 1 / 60, () => [0, 1.5, 0], true, v, v.clone())).toBeNull();
  });
});
