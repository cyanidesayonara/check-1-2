// Where the show camera stands: with the action, but never so far off that the roadie leaves the picture.

/** How far in front of the stage the camera stands. */
export const CAMERA_Z = 9.75;
/** It looks a little back toward the middle, so the band stays in the picture from the side. */
export const LOOK_SHARE = 0.82;
export const LOOK_Z = -0.8;
/** Share of the roadie's walk the camera takes part in. */
const FOLLOW = 0.74;
/** The roadie's place is kept within this share of the half picture. The rest is room for the body and the prompt. */
const KEEP_IN = 0.84;

/** The sideways place of the camera. `fov` is in degrees, up and down. */
export function followX(roadieX: number, roadieZ: number, fov: number, aspect: number): number {
  const panLimit = Math.max(1.8, 7.6 - aspect * 1.9);
  const calm = Math.max(-panLimit, Math.min(panLimit, roadieX * FOLLOW));
  const away = CAMERA_Z - roadieZ;
  const half = away * Math.tan((fov * Math.PI) / 360) * aspect * KEEP_IN;
  // The middle of the picture at the roadie's depth, for each meter the camera is off center.
  const middle = 1 - (1 - LOOK_SHARE) * (away / (CAMERA_Z - LOOK_Z));
  return Math.max((roadieX - half) / middle, Math.min((roadieX + half) / middle, calm));
}
