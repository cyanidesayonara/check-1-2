import { describe, expect, it } from 'vitest';
import { nextFault } from '../src/sim/ears.ts';
import { createRng, PLAYERS, STRIP_CAPACITY } from '../src/sim/roster.ts';
import { createShow, skipSetup, startGig, stepShow, TAPE_ROLL, type SimInput } from '../src/sim/show.ts';

const IDLE: SimInput = { moveX: 0, moveY: 0, useDown: false, usePressed: false, crouchDown: false };

describe('pre-show setup and gaffer tape', () => {
  it('starts shows in setup mode with venue tape roll, small talk, and transitions into doors', () => {
    const s = createShow(909, undefined, 'cellar');
    startGig(s, 'show');
    expect(s.mode).toBe('setup');
    // One roll is the venue's, one is in the roadie's pocket.
    expect(s.tapeLeft).toBe(TAPE_ROLL.cellar + 1);

    const captions: string[] = [];
    for (let i = 0; i < 60 * 6; i++) {
      const evs = stepShow(s, IDLE, 1 / 60);
      for (const e of evs) if (e.type === 'caption') captions.push(e.text);
    }
    expect(captions.length).toBeGreaterThanOrEqual(1);
    expect(captions.every((c) => !/\{|\}|undefined/.test(c))).toBe(true);

    skipSetup(s);
    expect(s.mode).toBe('doors');
  });

  it('lets the roadie tape down an amp during setup and hear its soundcheck clip', () => {
    const s = createShow(910, undefined, 'cellar');
    startGig(s, 'show');
    s.roadie.x = s.gear.guitar.x;
    s.roadie.z = s.gear.guitar.z + 0.8;
    const events: string[] = [];
    for (let i = 0; i < 40; i++) {
      const evs = stepShow(s, { ...IDLE, useDown: true, usePressed: i === 0 }, 1 / 60);
      for (const e of evs) if (e.type === 'sfx') events.push(`${e.name}:${e.track ?? ''}`);
    }
    expect(s.gear.guitar.taped).toBe(true);
    expect(s.tapeLeft).toBe(TAPE_ROLL.cellar);
    s.pocket = 'slippers';
    startGig(s, 'show');
    expect(s.tapeLeft).toBe(TAPE_ROLL.cellar);
    expect(events).toContain('clip:guitar');
  });

  it('breaks untaped tracks before taped tracks and protects taped gear from cable-out cuts', () => {
    const s = createShow(911, undefined, 'cellar');
    startGig(s, 'show', { skipSetup: true });
    for (const k of PLAYERS) s.gear[k].taped = k !== 'bass';
    const picked = nextFault({
      gear: s.gear,
      playing: () => true,
      t: 20,
      past: [{ kind: 'drums', sound: 'cut', t: 10 }],
      rng: createRng(7),
    });
    expect(picked?.kind).toBe('bass');

    // When every track is taped, a taped track still avoids loose-plug 'cut' faults.
    s.gear.bass.taped = true;
    for (let i = 0; i < 20; i++) {
      const f = nextFault({
        gear: s.gear,
        playing: () => true,
        t: 25,
        past: [{ kind: 'drums', sound: 'cut', t: 10 }, { kind: 'guitar', sound: 'dull', t: 18 }],
        rng: createRng(100 + i),
      });
      expect(f).not.toBeNull();
      expect(f!.sound).not.toBe('cut');
    }
  });

  it('starts strip 0 overloaded on Ballroom and Mudfest so pre-show load balancing matters', () => {
    const ballroom = createShow(912, undefined, 'ballroom');
    startGig(ballroom, 'show');
    expect(ballroom.strips[0]!.load).toBeGreaterThan(STRIP_CAPACITY);

    const cellar = createShow(912, undefined, 'cellar');
    startGig(cellar, 'show');
    expect(cellar.strips[0]!.load).toBeLessThanOrEqual(STRIP_CAPACITY);
  });
});
