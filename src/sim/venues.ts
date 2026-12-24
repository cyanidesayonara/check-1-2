// Three tour venues and pure tour-progression rules: each stage changes lighting, stealth, acoustics and pay.
// Pure module: no browser, no storage, no clock (tools/check.mjs).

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
    blurb: 'Low brick room, three slow beams, tight sound.',
    unlockHint: 'First stop on the tour.',
    moverCount: 3,
    poolRadius: 1.35,
    poolSpeed: 1.0,
    seenRate: 1.0,
    lookMinS: 13,
    lookSpanS: 6,
    blackoutLeadS: 1.75,
    restScale: 1.0,
    egoDrainScale: 0.78,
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
    blurb: 'Four wider beams, long hall echo, heavy oak wings.',
    unlockHint: 'Finish The Damp Cellar with 3+ stars to unlock.',
    moverCount: 4,
    poolRadius: 1.46,
    poolSpeed: 1.2,
    seenRate: 1.12,
    lookMinS: 11.5,
    lookSpanS: 5.5,
    blackoutLeadS: 1.5,
    restScale: 0.92,
    egoDrainScale: 0.86,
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
    blurb: 'Five fast festival beams, open sky, crisp outdoor sound.',
    unlockHint: 'Finish The Civic Ballroom with 3+ stars to unlock.',
    moverCount: 5,
    poolRadius: 1.56,
    poolSpeed: 1.38,
    seenRate: 1.22,
    lookMinS: 10.5,
    lookSpanS: 5,
    blackoutLeadS: 1.3,
    restScale: 0.85,
    egoDrainScale: 0.94,
    reverbS: 0.36,
    reverbDecay: 11.5,
    reverbWet: 0.1,
    wingsHz: 11800,
    feeEur: 120,
    extraDeduction: ['Borrowed wellies', -60],
  },
};

export interface TourProgress {
  unlocked: Record<VenueId, boolean>;
  bestStars: Record<VenueId, number>;
  gigsPlayed: number;
  netEur: number;
}

export function createTourProgress(): TourProgress {
  return {
    unlocked: { cellar: true, ballroom: false, festival: false },
    bestStars: { cellar: 0, ballroom: 0, festival: 0 },
    gigsPlayed: 0,
    netEur: 0,
  };
}

export function isVenueId(value: unknown): value is VenueId {
  return value === 'cellar' || value === 'ballroom' || value === 'festival';
}

export function nextVenueOf(id: VenueId): VenueId | null {
  const idx = VENUE_ORDER.indexOf(id);
  return idx >= 0 && idx + 1 < VENUE_ORDER.length ? VENUE_ORDER[idx + 1]! : null;
}

export function parseTourProgress(raw: unknown): TourProgress {
  const base = createTourProgress();
  if (!raw || typeof raw !== 'object') return base;
  const obj = raw as Record<string, unknown>;
  const u = obj.unlocked && typeof obj.unlocked === 'object' ? (obj.unlocked as Record<string, unknown>) : {};
  const b = obj.bestStars && typeof obj.bestStars === 'object' ? (obj.bestStars as Record<string, unknown>) : {};
  for (const id of VENUE_ORDER) {
    if (id !== 'cellar' && typeof u[id] === 'boolean') base.unlocked[id] = u[id];
    const stars = Number(b[id]);
    if (Number.isFinite(stars)) base.bestStars[id] = Math.max(0, Math.min(5, Math.round(stars)));
  }
  if (Number.isFinite(Number(obj.gigsPlayed))) base.gigsPlayed = Math.max(0, Math.round(Number(obj.gigsPlayed)));
  if (Number.isFinite(Number(obj.netEur))) base.netEur = Number(obj.netEur);
  return base;
}

export function recordGigResult(
  prev: TourProgress,
  venueId: VenueId,
  stars: number,
  stormedOff: boolean,
  netEur: number,
): { tour: TourProgress; unlockedNext: VenueId | null } {
  const tour: TourProgress = {
    unlocked: { ...prev.unlocked, cellar: true },
    bestStars: { ...prev.bestStars },
    gigsPlayed: prev.gigsPlayed + 1,
    netEur: Math.round((prev.netEur + netEur) * 100) / 100,
  };
  if (stars > tour.bestStars[venueId]) tour.bestStars[venueId] = stars;
  const next = nextVenueOf(venueId);
  let unlockedNext: VenueId | null = null;
  if (next && !stormedOff && stars >= UNLOCK_STARS && !tour.unlocked[next]) {
    tour.unlocked[next] = true;
    unlockedNext = next;
  }
  return { tour, unlockedNext };
}

export function tourTotalStars(tour: TourProgress): number {
  return VENUE_ORDER.reduce((sum, id) => sum + tour.bestStars[id], 0);
}

export function tourComplete(tour: TourProgress): boolean {
  return VENUE_ORDER.every((id) => tour.bestStars[id] >= UNLOCK_STARS);
}

export function roadieRank(tour: TourProgress): string {
  const stars = tourTotalStars(tour);
  if (stars >= 13) return 'Legend of the Backstage Wings';
  if (stars >= 9) return 'Ghost of the Mixing Desk';
  if (stars >= 6) return 'Shadow Tech';
  if (stars >= 3) return 'Duct-Tape Apprentice';
  return 'Unpaid Intern';
}
