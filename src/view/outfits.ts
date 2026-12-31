// The cut of every outfit: how it fits, where it opens and how it shines. What is printed on it is in tailor.ts.

import type { CharacterLook, WearName } from '../sim/roster.ts';
import type { Stuff } from './nap.ts';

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
  /** What the shirt and the trousers are made of. */
  made: { top: Stuff; legs: Stuff };
  /** How much it sparkles. */
  glitter?: number;
}

const OUTFITS: Record<WearName, Outfit> = {
  glam: { open: 0.3, tight: true, flare: 0.115, cuff: 0.075, hem: 0.01, gloss: 0.69, made: { top: 'silk', legs: 'silk' }, glitter: 0.7 },
  sequins: { tight: true, open: 0.1, skirt: 0.4, gloss: 0.64, hem: 0.02, made: { top: 'sequin', legs: 'sequin' }, glitter: 1 },
  leather: { open: 0.17, gloss: 0.65, hem: 0.0, cuff: 0.05, made: { top: 'leather', legs: 'leather' } },
  tails: { gloss: 0.65, hem: -0.09, loose: 1.05, made: { top: 'twill', legs: 'twill' }, glitter: 0.5 },
  knit: { knit: true, loose: 1.22, cuff: 0.062, hem: -0.08, flare: 0.1, gloss: 0.97, made: { top: 'knit', legs: 'corduroy' } },
  robe: { loose: 1.3, cuff: 0.09, skirt: 0.36, hem: 0.02, gloss: 0.90, made: { top: 'velvet', legs: 'velvet' }, glitter: 0.25 },
  bandtee: { loose: 1.1, hem: -0.09, made: { top: 'cotton', legs: 'denim' } },
  vest: { hem: -0.06, made: { top: 'cotton', legs: 'denim' } },
  turtleneck: { neck: 'high', tight: true, knit: true, gloss: 0.97, made: { top: 'knit', legs: 'twill' } },
  funky: { flare: 0.12, open: 0.12, loose: 1.15, cuff: 0.066, hem: -0.08, gloss: 0.79, made: { top: 'silk', legs: 'corduroy' } },
  stripes: { hem: -0.08, made: { top: 'cotton', legs: 'denim' } },
  armor: { tight: true, metal: 0.75, gloss: 0.64, neck: 'high', hem: -0.05, made: { top: 'plate', legs: 'plate' } },
  tunic: { hem: -0.12, gloss: 0.97, made: { top: 'burlap', legs: 'burlap' } },
  office: { loose: 1.12, hem: -0.0, made: { top: 'cotton', legs: 'twill' } },
  feathers: { gloss: 0.97, hem: -0.06, made: { top: 'velvet', legs: 'corduroy' } },
  cardigan: { knit: true, loose: 1.15, skirt: 0.3, hem: -0.02, gloss: 0.97, made: { top: 'knit', legs: 'knit' } },
  trench: { loose: 1.25, cuff: 0.066, skirt: 0.29, hem: 0.0, made: { top: 'twill', legs: 'twill' } },
  disco: { open: 0.28, flare: 0.13, tight: true, cuff: 0.06, hem: -0.06, gloss: 0.73, made: { top: 'silk', legs: 'silk' }, glitter: 0.8 },
  wetsuit: { neck: 'high', tight: true, gloss: 0.69, made: { top: 'rubber', legs: 'rubber' } },
  velvet: { hem: -0.1, gloss: 0.84, cuff: 0.056, made: { top: 'velvet', legs: 'twill' } },
  chefcoat: { hem: -0.1, loose: 1.1, made: { top: 'twill', legs: 'cotton' } },
  holes: { knit: true, loose: 1.3, cuff: 0.066, hem: -0.13, gloss: 0.97, made: { top: 'knit', legs: 'denim' } },
  tuxedo: { hem: -0.09, gloss: 0.79, cuff: 0.05, made: { top: 'twill', legs: 'twill' } },
  crew: { hem: -0.08, made: { top: 'cotton', legs: 'corduroy' } },
};

export const outfitOf = (look: CharacterLook): Outfit => OUTFITS[look.wear];
