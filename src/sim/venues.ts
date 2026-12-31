// Three tour venues: each changes the lights, the sneaking, the room, the pay, and has one trick of its own.
// Pure module: no browser, no storage, no clock (tools/check.mjs).

import type { FaultSound } from './ears.ts';

export type VenueId = 'cellar' | 'ballroom' | 'festival';

export const VENUE_ORDER: readonly VenueId[] = ['cellar', 'ballroom', 'festival'];

/** Minimum star rating required on the previous venue (without storming off) to unlock the next tour stop. */
export const UNLOCK_STARS = 3;

export interface VenueSpec {
  readonly id: VenueId;
  readonly name: string;
  readonly short: string;
  readonly blurb: string;
  readonly unlockHint: string;
  /** The one thing only this place does, as the poster says it. */
  readonly trick: string;
  /** Times the roadie may pull the fuse for a few seconds of dark. */
  readonly fuses: number;
  /** The last beam is a follow-spot with a bored operator: it goes after whatever moves. */
  readonly followSpot: boolean;
  /** Showers as shares of the song, each with a length in seconds. Rain gets into everything that is not taped down. */
  readonly showers: readonly { readonly from: number; readonly secs: number }[];
  /** Two tall things on stage that have no business there, and are good to stand behind. */
  readonly props: readonly { readonly x: number; readonly z: number; readonly r: number; readonly name: string }[];
  /** What can go wrong here and nowhere before it. */
  readonly newFaults: readonly FaultSound[];
  /** How much walking up to an amp helps, and how loud the hall repeats everything. */
  readonly nearScale: number;
  readonly echo: number;
  /** Number of active moving spotlights sweeping the stage (3 to 5). */
  readonly moverCount: number;
  /** Radius in meters of each sweeping light pool. */
  readonly poolRadius: number;
  /** Speed multiplier for spotlight sweep motion. */
  readonly poolSpeed: number;
  /** Multiplier on how quickly exposure builds in stage light. */
  readonly seenRate: number;
  /** Minimum seconds and random span between singer glare checks upstage. */
  readonly lookMinS: number;
  readonly lookSpanS: number;
  /** Seconds of pre-chorus blackout window for crossing the stage cleanly. */
  readonly blackoutLeadS: number;
  /** Multiplier on the rest gap between faults. */
  readonly restScale: number;
  /** Multiplier on singer ego drain during broken audio so Stop 1 gives learning time. */
  readonly egoDrainScale: number;
  /** Room impulse response length (s), exponential decay rate, wet mix, and backstage low-pass cutoff (Hz). */
  readonly reverbS: number;
  readonly reverbDecay: number;
  readonly reverbWet: number;
  readonly wingsHz: number;
  /** Evening fee in euros and a venue-specific roadie deduction. */
  readonly feeEur: number;
  readonly extraDeduction: readonly [string, number] | null;
}

export const VENUES: Record<VenueId, VenueSpec> = {
  cellar: {
    id: 'cellar',
    name: 'The Damp Cellar',
    short: 'Cellar',
    blurb: 'A low brick room under a laundry. The beams are slow and so is the audience.',
    unlockHint: 'First stop on the tour.',
    trick: 'Old fuse box in the left wing. Pull it for a few seconds of dark, twice a night.',
    fuses: 2,
    followSpot: false,
    showers: [],
    props: [{ x: -1.62, z: -1.72, r: 0.44, name: 'the boiler' }, { x: 4.4, z: -1.1, r: 0.44, name: 'the beer crates' }],
    newFaults: ['cut', 'crackle', 'dull', 'droop'],
    nearScale: 1,
    echo: 0,
    moverCount: 3,
    poolRadius: 1.35,
    poolSpeed: 1.0,
    seenRate: 1.0,
    lookMinS: 13,
    lookSpanS: 6,
    blackoutLeadS: 1.75,
    restScale: 1.0,
    egoDrainScale: 0.7,
    reverbS: 0.85,
    reverbDecay: 7.6,
    reverbWet: 0.18,
    wingsHz: 6500,
    feeEur: 60,
    extraDeduction: null,
  },
  ballroom: {
    id: 'ballroom',
    name: 'The Civic Ballroom',
    short: 'Ballroom',
    blurb: 'Chandeliers, oak and an echo that arrives late, like everybody here.',
    unlockHint: 'Finish The Damp Cellar with 3+ stars to unlock.',
    trick: 'The follow-spot goes after anything that moves. Sneak the last steps, or stand still until it is bored.',
    fuses: 0,
    followSpot: true,
    showers: [],
    props: [{ x: -1.62, z: -1.72, r: 0.44, name: 'the statue' }, { x: 4.4, z: -1.1, r: 0.44, name: 'the potted palm' }],
    newFaults: ['hum', 'wobble'],
    nearScale: 0.72,
    echo: 0.2,
    moverCount: 4,
    poolRadius: 1.46,
    poolSpeed: 1.2,
    seenRate: 1.12,
    lookMinS: 11.5,
    lookSpanS: 5.5,
    blackoutLeadS: 1.5,
    restScale: 0.92,
    egoDrainScale: 0.8,
    reverbS: 1.55,
    reverbDecay: 4.1,
    reverbWet: 0.3,
    wingsHz: 4800,
    feeEur: 85,
    extraDeduction: ['Formal black shirt hire', -25],
  },
  festival: {
    id: 'festival',
    name: 'Mudfest Main Stage',
    short: 'Mudfest',
    blurb: 'A field, a big stage and a very confident cloud.',
    unlockHint: 'Finish The Civic Ballroom with 3+ stars to unlock.',
    trick: 'It will rain, twice. Whatever is not taped starts to crackle, two at a time, but nobody sees well either.',
    fuses: 0,
    followSpot: false,
    showers: [{ from: 0.24, secs: 19 }, { from: 0.62, secs: 23 }],
    props: [{ x: -1.62, z: -1.72, r: 0.44, name: 'the toilet' }, { x: 4.4, z: -1.1, r: 0.44, name: 'the speakers' }],
    newFaults: ['squeal'],
    nearScale: 1,
    echo: 0,
    moverCount: 5,
    poolRadius: 1.56,
    poolSpeed: 1.38,
    seenRate: 1.22,
    lookMinS: 10.5,
    lookSpanS: 5,
    blackoutLeadS: 1.3,
    restScale: 0.9,
    egoDrainScale: 0.49,
    reverbS: 0.36,
    reverbDecay: 11.5,
    reverbWet: 0.1,
    wingsHz: 11800,
    feeEur: 120,
    extraDeduction: ['Borrowed wellies', -60],
  },
};
