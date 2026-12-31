// Where each piece of an outfit lies on the sheet it is painted on. Numbers only, so shaders and tests can have it.

/** The torso part of the sheet runs from TOP to BOTTOM, in meters from the hips. */
export const TOP = 0.7;
/** All of that, top to bottom. */
export const TALL = 0.83;

/** Sleeves are sewn on this far down the upper arm. 0 is the shoulder and 1 the elbow. */
export const ARMHOLE = 0.18;
/** Where things are on the sheet, from 0 to 1. */
export const SHEET = {
  /** A white corner, for everything that is not cloth. */
  bare: [0.985, 0.015] as [number, number],
  torso: (front: boolean, across: number, y: number): [number, number] => [
    (front ? 0.25 : 0.75) + across * 0.47,
    0.5 + 0.5 * Math.max(0.005, Math.min(0.995, (y - TOP + TALL) / TALL)),
  ],
  leg: (round: number, down: number): [number, number] => [0.015 + round * 0.46, 0.5 * Math.max(0.01, Math.min(0.99, 1 - down))],
  sleeve: (round: number, down: number): [number, number] => [0.515 + round * 0.44, 0.5 * Math.max(0.01, Math.min(0.99, 1 - down))],
};
