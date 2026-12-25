// Smooth beats pretty: when frames keep arriving late, draw fewer pixels.

/** Frames looked at before deciding. Long enough that one hiccup changes nothing. */
const WINDOW = 50;
/** Slower than this on average, about 42 frames a second, is worth fixing. */
const SLOW_S = 1 / 42;
/** A gap this long is a hidden tab or a loading pause, not a slow picture. */
const IGNORE_S = 0.25;
/** The smallest picture has to take at most this share of the full one's time to be worth looking at. */
const WORTH_IT = 0.9;
/** Share of the full resolution at each step down. */
const STEPS = [1, 0.8, 0.64, 0.5] as const;

export class Quality {
  private level = 0;
  private count = 0;
  private sum = 0;
  private atFull = 0;
  private settled = false;

  get scale(): number { return STEPS[this.level] ?? 1; }

  /**
   * Takes the real time between two frames. True means the scale just changed.
   * It goes down in steps. If the smallest picture is no faster than the full one, pixels were not the problem
   * (a phone saving power shows 30 frames a second whatever is drawn), so it goes back to full, once, and stays.
   */
  note(dt: number): boolean {
    if (dt > IGNORE_S || this.settled) return false;
    this.sum += dt;
    if (++this.count < WINDOW) return false;
    const average = this.sum / this.count;
    this.count = 0;
    this.sum = 0;
    if (this.level === 0) this.atFull = average;
    if (this.level === STEPS.length - 1) {
      this.settled = true;
      if (average < this.atFull * WORTH_IT) return false;
      this.level = 0;
      return true;
    }
    if (average <= SLOW_S) return false;
    this.level++;
    return true;
  }
}
