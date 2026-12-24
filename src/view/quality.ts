// Smooth beats pretty: when frames keep arriving late, draw fewer pixels.

/** Frames looked at before deciding. Long enough that one hiccup changes nothing. */
const WINDOW = 50;
/** Slower than this on average, about 42 frames a second, is worth fixing. */
const SLOW_S = 1 / 42;
/** A gap this long is a hidden tab or a loading pause, not a slow picture. */
const IGNORE_S = 0.25;
/** Share of the full resolution at each step down. */
const STEPS = [1, 0.8, 0.64, 0.5] as const;

export class Quality {
  private level = 0;
  private count = 0;
  private sum = 0;

  get scale(): number { return STEPS[this.level] ?? 1; }

  /** Takes the real time between two frames. True means the scale just dropped. It never climbs back, so it cannot flicker. */
  note(dt: number): boolean {
    if (dt > IGNORE_S || this.level >= STEPS.length - 1) return false;
    this.sum += dt;
    if (++this.count < WINDOW) return false;
    const slow = this.sum / this.count > SLOW_S;
    this.count = 0;
    this.sum = 0;
    if (slow) this.level++;
    return slow;
  }
}
