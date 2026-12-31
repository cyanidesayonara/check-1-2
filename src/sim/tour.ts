// The tour: what is unlocked, the stickers on the roadie's case, what is in the pocket, and when it is all over.
// Pure module: no browser, no storage, no clock (tools/check.mjs).

import { UNLOCK_STARS, VENUE_ORDER, VENUES, type VenueId } from './venues.ts';

/** Three things to be proud of in each venue. Nobody else will be. */
export const STICKERS = ['ears', 'ghost', 'hands'] as const;
export type Sticker = (typeof STICKERS)[number];
export const STICKER_TEXT: Record<Sticker, readonly [name: string, how: string]> = {
  ears: ['Golden ears', 'Right first time, every time.'],
  ghost: ['Never here', 'Nobody saw you all night.'],
  hands: ['Fast hands', 'Under 40 seconds of trouble in the whole show.'],
};

/** One thing fits in the pocket. Each is a different kind of evening. */
export const POCKETS = ['tape', 'slippers', 'sandwich'] as const;
export type Pocket = (typeof POCKETS)[number];
export const POCKET_TEXT: Record<Pocket, readonly [name: string, does: string]> = {
  tape: ['Spare tape', 'One more cable taped before the doors open.'],
  slippers: ['Soft slippers', 'You sneak much faster.'],
  sandwich: ['A sandwich', 'The first time you are caught, the singer takes the sandwich instead.'],
};
/** Which stop has to be finished before each thing turns up in the van. */
const POCKET_FROM: Record<Pocket, VenueId | null> = { tape: null, slippers: 'cellar', sandwich: 'ballroom' };

export interface TourProgress {
  unlocked: Record<VenueId, boolean>;
  bestStars: Record<VenueId, number>;
  /** Best stars on the reunion tour, which opens when the first one is done. */
  reunionStars: Record<VenueId, number>;
  stickers: Record<VenueId, Record<Sticker, boolean>>;
  pocket: Pocket;
  /** The last page has been read. */
  ended: boolean;
  gigsPlayed: number;
  netEur: number;
}

const perVenue = <T>(make: (id: VenueId) => T): Record<VenueId, T> => ({ cellar: make('cellar'), ballroom: make('ballroom'), festival: make('festival') });
const noStickers = (): Record<Sticker, boolean> => ({ ears: false, ghost: false, hands: false });

export function createTourProgress(): TourProgress {
  return {
    unlocked: perVenue((id) => id === 'cellar'),
    bestStars: perVenue(() => 0),
    reunionStars: perVenue(() => 0),
    stickers: perVenue(noStickers),
    pocket: 'tape',
    ended: false,
    gigsPlayed: 0,
    netEur: 0,
  };
}

export function isVenueId(value: unknown): value is VenueId {
  return value === 'cellar' || value === 'ballroom' || value === 'festival';
}

export function nextVenueOf(id: VenueId): VenueId | null {
  return VENUE_ORDER[VENUE_ORDER.indexOf(id) + 1] ?? null;
}

const record = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' ? (v as Record<string, unknown>) : {});
const starsIn = (v: unknown) => (Number.isFinite(Number(v)) ? Math.max(0, Math.min(5, Math.round(Number(v)))) : 0);

/** Reads whatever the browser kept, also from before there were stickers, and believes none of it blindly. */
export function parseTourProgress(raw: unknown): TourProgress {
  const base = createTourProgress();
  if (!raw || typeof raw !== 'object') return base;
  const obj = record(raw);
  const [u, b, r, st] = [obj.unlocked, obj.bestStars, obj.reunionStars, obj.stickers].map(record) as [Record<string, unknown>, Record<string, unknown>, Record<string, unknown>, Record<string, unknown>];
  for (const id of VENUE_ORDER) {
    if (id !== 'cellar' && typeof u[id] === 'boolean') base.unlocked[id] = u[id];
    base.bestStars[id] = starsIn(b[id]);
    base.reunionStars[id] = starsIn(r[id]);
    for (const s of STICKERS) base.stickers[id][s] = record(st[id])[s] === true;
  }
  if (Number.isFinite(Number(obj.gigsPlayed))) base.gigsPlayed = Math.max(0, Math.round(Number(obj.gigsPlayed)));
  if (Number.isFinite(Number(obj.netEur))) base.netEur = Number(obj.netEur);
  base.ended = obj.ended === true && tourComplete(base);
  if (POCKETS.includes(obj.pocket as Pocket) && pocketUnlocked(base, obj.pocket as Pocket)) base.pocket = obj.pocket as Pocket;
  return base;
}

/** What a finished show leaves behind, as far as the tour cares. */
export interface GigResult {
  stars: number;
  netEur: number;
  /** The singer walked out, or the roadie was walked out. */
  failed: boolean;
  stickers: Readonly<Record<Sticker, boolean>>;
  reunion?: boolean;
}

export function recordGigResult(prev: TourProgress, venueId: VenueId, gig: GigResult): { tour: TourProgress; unlockedNext: VenueId | null; fresh: Sticker[] } {
  const tour: TourProgress = {
    ...prev,
    unlocked: { ...prev.unlocked, cellar: true },
    bestStars: { ...prev.bestStars },
    reunionStars: { ...prev.reunionStars },
    stickers: { ...prev.stickers, [venueId]: { ...prev.stickers[venueId] } },
    gigsPlayed: prev.gigsPlayed + 1,
    netEur: Math.round((prev.netEur + gig.netEur) * 100) / 100,
  };
  const best = gig.reunion ? tour.reunionStars : tour.bestStars;
  if (!gig.failed) best[venueId] = Math.max(best[venueId], gig.stars);
  const fresh = gig.failed ? [] : STICKERS.filter((s) => gig.stickers[s] && !tour.stickers[venueId][s]);
  for (const s of fresh) tour.stickers[venueId][s] = true;
  const next = nextVenueOf(venueId);
  let unlockedNext: VenueId | null = null;
  if (next && !gig.failed && gig.stars >= UNLOCK_STARS && !tour.unlocked[next]) {
    tour.unlocked[next] = true;
    unlockedNext = next;
  }
  return { tour, unlockedNext, fresh };
}

export function tourTotalStars(tour: TourProgress): number {
  return VENUE_ORDER.reduce((sum, id) => sum + tour.bestStars[id], 0);
}

export function tourStickers(tour: TourProgress): number {
  return VENUE_ORDER.reduce((sum, id) => sum + STICKERS.filter((s) => tour.stickers[id][s]).length, 0);
}

export function tourComplete(tour: TourProgress): boolean {
  return VENUE_ORDER.every((id) => tour.bestStars[id] >= UNLOCK_STARS);
}

export function pocketUnlocked(tour: TourProgress, pocket: Pocket): boolean {
  const from = POCKET_FROM[pocket];
  return from === null || tour.bestStars[from] >= UNLOCK_STARS;
}

export function pocketHint(pocket: Pocket): string {
  const from = POCKET_FROM[pocket];
  return from ? `Turns up in the van after ${VENUES[from].name}.` : POCKET_TEXT[pocket][1];
}

export function roadieRank(tour: TourProgress): string {
  const stars = tourTotalStars(tour) + tourStickers(tour);
  if (stars >= 22) return 'Legend of the Backstage Wings';
  if (stars >= 16) return 'Ghost of the Mixing Desk';
  if (stars >= 11) return 'Shadow Tech';
  if (stars >= 6) return 'Senior Lifter of Things';
  if (stars >= 3) return 'Duct-Tape Apprentice';
  return 'Unpaid Intern';
}
