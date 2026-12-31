// What makes a body more than a coat hanger: weight on one leg at a time, and parts that arrive late and swing past.

import type { PersonRig } from './rig.ts';

/** Hips over the floor. Legs reach 0.99 m, so this is knees unlocked and no more. A bouncing band goes down from here. */
export const STAND = 0.955;

/** A value on a spring: it follows, overshoots a little and settles. */
export class Spring {
  private speed = 0;
  constructor(
    public at = 0,
    private readonly stiff = 190,
    private readonly damp = 17,
  ) {}
  to(target: number, dt: number): number {
    // Two small steps for one big one, or a slow frame makes it explode.
    const step = Math.min(dt, 0.1) / 4;
    for (let i = 0; i < 4; i++) {
      this.speed += ((target - this.at) * this.stiff - this.speed * this.damp) * step;
      this.at += this.speed * step;
    }
    return this.at;
  }
}

/** Heads are heavy and hang on to where they were. */
export const heavy = (): Spring => new Spring(0, 170, 15);
/** Hips and chests are heavier and overshoot less. */
export const solid = (): Spring => new Spring(0, 120, 17);

/** Hips go this far to the side, in meters, and the chest leans back over the foot by this many radians for each. */
const [SWAY, LEAN_BACK] = [0.045, 1.7];
/** Beats between one leg and the other. */
const CHANGE = 8;
/** How far a foot lifts to tap, in meters. */
const TAP = 0.028;

/**
 * Stands somebody on one leg and then the other, in time with the song. who keeps a band from doing it in step.
 * keen is how much they are into it: 0 only breathes, 1 grooves, more is a chorus.
 */
export function groove(rig: PersonRig, who: number, beat: number, t: number, keen: number): void {
  const turn = Math.sin((beat / CHANGE) * Math.PI + who * 1.9);
  // Quick over the middle and then a while on each leg.
  const side = Math.tanh(turn * 2.6);
  const idle = Math.sin(t * 0.7 + who * 2.3) * 0.3;
  const over = side * (0.45 + 0.55 * Math.min(1, keen)) + idle * (1 - Math.min(1, keen));
  rig.sway = over * SWAY;
  rig.tilt = over * SWAY * LEAN_BACK;
  rig.twist += Math.sin(beat * Math.PI * 0.5 + who) * 0.07 * keen;
  rig.head.rotation.z -= rig.tilt * 0.9;
  rig.head.rotation.y += Math.sin(beat * Math.PI * 0.25 + who * 2) * 0.14 * keen + idle * 0.25;
  const free = rig.legs[over > 0 ? 0 : 1];
  free.to.y += Math.max(0, Math.sin(beat * Math.PI * 2)) * TAP * Math.min(1, keen) * Math.abs(side);
  free.to.x += free.s * 0.035;
  free.to.z += 0.05;
}

/** Breathing, in radians of a chest that opens. */
export const breath = (t: number, who: number): number => Math.sin(t * 1.9 + who * 1.3) * 0.012;
