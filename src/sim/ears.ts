// What can go wrong, how each fault sounds and is fixed, and which one strikes next.
// Pure: no browser, no clock, no unseeded RNG.

import { pickOne, PLAYERS, type PlayerKind, type Rng } from './roster.ts';
import { VENUE_ORDER, VENUES, type VenueId } from './venues.ts';

export type FaultSound = 'cut' | 'crackle' | 'dull' | 'droop' | 'hum' | 'wobble' | 'squeal';

export interface PastFault {
  kind: PlayerKind;
  sound: FaultSound;
  t: number;
}

/** Bass has no treble to lose and a muffled singer is a mercy; vocals get a sagging stand instead. */
export const FAULT_SOUNDS: Record<PlayerKind, readonly FaultSound[]> = {
  vocals: ['cut', 'crackle', 'droop', 'squeal'],
  guitar: ['cut', 'dull', 'crackle', 'hum', 'squeal'],
  bass: ['cut', 'crackle', 'hum'],
  drums: ['cut', 'dull'],
  piano: ['cut', 'crackle', 'hum', 'wobble'],
  other: ['cut', 'dull', 'crackle', 'wobble', 'squeal'],
};

/** Each stop on the tour teaches something new to listen for, and keeps the old ones. */
export function faultsAt(venue: VenueId): ReadonlySet<FaultSound> {
  return new Set(VENUE_ORDER.slice(0, VENUE_ORDER.indexOf(venue) + 1).flatMap((id) => VENUES[id].newFaults));
}

export const FIX_LABEL: Record<FaultSound, string> = {
  cut: 'Find the cable',
  crackle: 'Wiggle the jack',
  dull: 'Thump it',
  droop: 'Hold up the mic stand',
  hum: 'Swap the adapter',
  wobble: 'Tune it: stop the needle in the middle',
  squeal: 'Turn it down',
};

export const FOUND_LABEL: Record<FaultSound, string> = {
  cut: 'The cable is out',
  crackle: 'Loose jack',
  dull: 'Blanket on the amp',
  droop: 'Sagging mic stand',
  hum: 'Humming adapter',
  wobble: 'Seasick circuit',
  squeal: 'Feedback',
};

/** How much the crowd minds each fault compared with complete silence. */
export const FAULT_COST: Record<FaultSound, number> = {
  cut: 1,
  crackle: 0.55,
  dull: 0.5,
  droop: 0.65,
  hum: 0.5,
  wobble: 0.5,
  squeal: 0.4,
};
/** A squeal climbs. Nobody minds the first seconds much and nobody can stand the tenth. */
const SQUEAL_CLIMB = 0.09;
const SQUEAL_WORST = 1.25;
export const squealCost = (seconds: number): number => Math.min(SQUEAL_WORST, FAULT_COST.squeal + seconds * SQUEAL_CLIMB);

/** Seconds a track must keep playing after a fault strikes so noticing it is a fair test. */
export const LOOKAHEAD_S = 8;
/** Share of half-second windows over LOOKAHEAD_S where the track must be audible. */
const ACTIVE_SHARE_MIN = 0.75;
/** Seconds of breathing room after the first repair, shrinking by REST_STEP_S down to REST_MIN_S. */
const REST_START_S = 8;
const REST_STEP_S = 0.5;
const REST_MIN_S = 4.5;

export function restSeconds(faultCount: number): number {
  return Math.max(REST_MIN_S, REST_START_S - faultCount * REST_STEP_S);
}

export interface FaultCandidateGear {
  has: boolean;
  placed: boolean;
  strip: number | null;
  fault: FaultSound | null;
  taped?: boolean;
}

/** Picks the next fair audible fault, or null if nobody eligible will stay playing long enough. */
export function nextFault(opts: {
  gear: Record<PlayerKind, FaultCandidateGear>;
  playing: (kind: PlayerKind, t: number) => boolean;
  t: number;
  past: readonly PastFault[];
  rng: Rng;
  venue?: VenueId;
  /** It is raining: whatever is not taped down crackles. */
  wet?: boolean;
  /** Something is broken already. The next one has to sound like something else. */
  second?: boolean;
}): { kind: PlayerKind; sound: FaultSound } | null {
  const { gear, playing, t, past, rng, venue = 'cellar', wet, second } = opts;
  const beginnerStage = venue === 'cellar', known = faultsAt(venue);
  const last = past[past.length - 1];
  const countOf = (k: PlayerKind) => past.filter((p) => p.kind === k).length;
  // Never the same one twice running, unless nobody else is in the band.
  const alone = PLAYERS.filter((k) => gear[k].has).length === 1;
  const staysAudible = (k: PlayerKind) => {
    let activeWindows = 0;
    const steps = LOOKAHEAD_S * 2;
    for (let i = 0; i < steps; i++) {
      if (playing(k, t + i * 0.5)) activeWindows++;
    }
    return activeWindows / steps > ACTIVE_SHARE_MIN;
  };

  let candidates = PLAYERS.filter((k) => {
    const g = gear[k];
    return g.has && g.placed && g.strip !== null && g.fault === null && (alone || k !== last?.kind) && staysAudible(k);
  });
  // What you skipped taping during setup breaks first, unless every playing track is taped.
  const untaped = candidates.filter((k) => !gear[k].taped);
  if (untaped.length > 0) candidates = untaped;
  // Open the night (and first two Cellar faults) on unmistakable off-center instruments when playing.
  const lead = candidates.filter((k) => k === 'drums' || k === 'guitar');
  if ((past.length === 0 || (beginnerStage && past.length < 2)) && lead.length > 0) {
    candidates = lead;
  }
  if (candidates.length === 0) return null;

  const fewest = Math.min(...candidates.map(countOf));
  candidates = candidates.filter((k) => countOf(k) === fewest);
  const kind = pickOne(candidates, rng);
  const possible = FAULT_SOUNDS[kind].filter((s) => known.has(s));
  if (wet && !gear[kind].taped && possible.includes('crackle')) return { kind, sound: 'crackle' };
  const nonCut = gear[kind].taped || second ? possible.filter((s) => s !== 'cut') : possible;
  const pool = nonCut.length > 0 ? nonCut : possible;
  // The first new thing in a new place comes early, so nobody meets it in the last chorus.
  const fresh = pool.filter((s) => VENUES[venue].newFaults.includes(s) && !past.some((p) => p.sound === s));
  if (!beginnerStage && past.length >= 1 && fresh.length > 0) return { kind, sound: pickOne(fresh, rng) };
  const preferCut = past.length === 0 || (beginnerStage && past.length < 2);
  const ways = pool.filter((s) => (preferCut ? s === 'cut' || Boolean(gear[kind].taped) : s !== last?.sound || pool.length < 2));
  return { kind, sound: pickOne(ways.length ? ways : pool, rng) };
}

/** Picks an innocent bandmate for the singer to accuse; never picks the broken track or the singer. */
export function scapegoat(
  gear: Record<PlayerKind, FaultCandidateGear>,
  guilty: PlayerKind,
  rng: Rng,
): PlayerKind | null {
  const innocent = PLAYERS.filter(
    (k) => k !== guilty && k !== 'vocals' && gear[k].has && gear[k].fault === null && gear[k].strip !== null,
  );
  return innocent.length ? pickOne(innocent, rng) : null;
}
