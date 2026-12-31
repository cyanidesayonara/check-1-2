// What each singer does all evening. It changes the sneaking, so a different band is a different night.
// Pure: no browser, no clock.

export type HabitName = 'vain' | 'grand' | 'restless' | 'shiny' | 'psychic' | 'magic';

export interface Habit {
  /** As the poster says it. {He} and the rest are filled in for tonight's singer. */
  readonly text: string;
  /** How long between turning around, how long each look lasts, and how long the warning is, against the usual. */
  readonly lookEvery: number;
  readonly lookLasts: number;
  readonly warn: number;
  /** How fast the ego falls and how much it gets back. */
  readonly drain: number;
  readonly regain: number;
  /** Meters walked to each side of the microphone, and whether a beam goes along. */
  readonly roam: number;
  readonly ownBeam: boolean;
  /** Width of every beam. */
  readonly beams: number;
  /** Length of the dark before a big moment. */
  readonly dark: number;
}

const USUAL = { lookEvery: 1, lookLasts: 1, warn: 1, drain: 1, regain: 1, roam: 0.32, ownBeam: false, beams: 1, dark: 1 } as const;

export const HABITS: Record<HabitName, Habit> = {
  vain: { ...USUAL, text: '{He} turn{s} around often, but only for {his} hair.', lookEvery: 0.72, lookLasts: 0.72 },
  grand: { ...USUAL, text: '{He} take{s} offense quickly and forgive{s} for applause.', drain: 1.22, regain: 1.7 },
  restless: { ...USUAL, text: '{He} never stand{s} still, and one beam goes along.', roam: 1.9, ownBeam: true, lookEvery: 1.12 },
  shiny: { ...USUAL, text: '{He} shine{s}. Every beam is a little wider.', beams: 1.14, lookEvery: 1.1 },
  psychic: { ...USUAL, text: '{He} sense{s} things. You get hardly any warning before {he} turn{s} around.', warn: 0, lookEvery: 1.2 },
  magic: { ...USUAL, text: '{He} make{s} the lights vanish for longer. So must you.', dark: 1.75, lookLasts: 1.3 },
};
