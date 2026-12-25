// The cut of every outfit: how it fits, where it opens and how it shines. What is printed on it is in tailor.ts.

import type { CharacterLook, WearName } from '../sim/roster.ts';

export interface Outfit {
  /** Sleeve width, 1 is ordinary. */
  loose?: number;
  /** Sits close to the body, so it hardly folds. */
  tight?: boolean;
  /** Depth of a neckline that shows the chest, in meters. */
  open?: number;
  neck?: 'round' | 'high';
  /** Radius of the sleeve at the wrist. */
  cuff?: number;
  /** Height of the shirt's edge, from the hips. */
  hem?: number;
  /** Radius of a skirt at the floor. */
  skirt?: number;
  /** Radius of the trousers at the ankle, for bell bottoms. */
  flare?: number;
  knit?: boolean;
  /** 0 is a mirror, 1 is felt. */
  gloss?: number;
  metal?: number;
}

const OUTFITS: Record<WearName, Outfit> = {
  glam: { open: 0.3, tight: true, flare: 0.115, cuff: 0.075, hem: 0.01, gloss: 0.42 },
  sequins: { tight: true, open: 0.1, skirt: 0.4, gloss: 0.34, hem: 0.02 },
  leather: { open: 0.17, gloss: 0.36, hem: 0.0, cuff: 0.05 },
  tails: { gloss: 0.36, hem: -0.09, loose: 1.05 },
  knit: { knit: true, loose: 1.22, cuff: 0.062, hem: -0.08, flare: 0.1, gloss: 0.95 },
  robe: { loose: 1.3, cuff: 0.09, skirt: 0.36, hem: 0.02, gloss: 0.8 },
  bandtee: { loose: 1.1, hem: -0.09 },
  vest: { hem: -0.06 },
  turtleneck: { neck: 'high', tight: true, knit: true, gloss: 0.95 },
  funky: { flare: 0.12, open: 0.12, loose: 1.15, cuff: 0.066, hem: -0.08, gloss: 0.6 },
  stripes: { hem: -0.08 },
  armor: { tight: true, metal: 0.75, gloss: 0.34, neck: 'high', hem: -0.05 },
  tunic: { hem: -0.12, gloss: 0.95 },
  office: { loose: 1.12, hem: -0.0 },
  feathers: { gloss: 0.92, hem: -0.06 },
  cardigan: { knit: true, loose: 1.15, skirt: 0.3, hem: -0.02, gloss: 0.95 },
  trench: { loose: 1.25, cuff: 0.066, skirt: 0.29, hem: 0.0 },
  disco: { open: 0.28, flare: 0.13, tight: true, cuff: 0.06, hem: -0.06, gloss: 0.5 },
  wetsuit: { neck: 'high', tight: true, gloss: 0.42 },
  velvet: { hem: -0.1, gloss: 0.7, cuff: 0.056 },
  chefcoat: { hem: -0.1, loose: 1.1 },
  holes: { knit: true, loose: 1.3, cuff: 0.066, hem: -0.13, gloss: 0.98 },
  tuxedo: { hem: -0.09, gloss: 0.6, cuff: 0.05 },
  crew: { hem: -0.08 },
};

export const outfitOf = (look: CharacterLook): Outfit => OUTFITS[look.wear];
