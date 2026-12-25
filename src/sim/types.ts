// Types, tuning constants and health helpers shared across the pure show simulation.

import type { FaultSound, GigReport, PastFault } from './ears.ts';
import { GEAR, KINDS, STRIP_CAPACITY, type Cast, type GearKind, type OtherInstrument, type PlayerKind, type Rng } from './roster.ts';
import type { SongSpec } from './song.ts';
import type { VenueId } from './venues.ts';

/** Walking speed in meters per second across the stage boards. */
export const WALK_SPEED = 5.2;
/** Crouched sneaking speed in meters per second. */
export const CROUCH_SPEED = 1.75;
/** Seconds crouching still before the flight-case lid drops over you. */
export const DISGUISE_STILL_S = 0.28;
/** Half-width of the lit stage between the wing curtains, in meters. */
export const STAGE_EDGE_X = 6.1;
/** Walkable bounds including both backstage wings. */
export const BOUNDS = { minX: -10.2, maxX: 10.2, minZ: -4.2, maxZ: 2.65 } as const;
/** Seconds to hold when inspecting a suspected amp before its specific fix starts. */
export const CHECK_HOLD_S = 0.5;
/** Seconds to hold when resetting a tripped bargain power strip. */
export const BREAKER_HOLD_S = 1.0;
/** Quick taps needed to wiggle a loose jack back into contact. */
export const WIGGLE_TAPS = 3;
/** Sharp wallops needed to knock a muffled amp back to full treble. */
export const THUMP_HITS = 2;
/** Seconds holding up a sagging vocal mic stand center stage while the singer keeps singing. */
export const DROOP_HOLD_S = 1.45;
/**
 * Ego lost for each healthy thing checked in a row. One mistake is cheap and trying them all is not: with a flat price
 * a player who only guessed kept two Cellar shows out of three, and with this one about one in seven (tests/skill.test.ts).
 */
const WRONG_CHECK_EGO = [-2.5, -5, -9, -14, -20] as const;
/** From this many wrong in a row the player is told that the singer minds. */
export const GUESSING_STREAK = 2;

export function wrongCheckEgo(streak: number): number {
  return WRONG_CHECK_EGO[Math.min(streak, WRONG_CHECK_EGO.length) - 1] ?? 0;
}
/** Ego boost when a broken track comes back to life. */
export const REPAIR_EGO = 6;
/** Seconds of broken audio before the sound desk offers a helpful ear hint, and later a direct whisper. */
export const HINT_DELAY_S = 7.5;
export const DEEP_HINT_DELAY_S = 15;
/** Seconds before a chorus/solo/break when stage lights black out for a clean dash. */
export const BLACKOUT_LEAD_S = 1.75;
/** Seconds the singer glares back upstage, and warning lead before turning. */
export const SINGER_LOOK_S = 2.1;
export const SINGER_WARN_S = 0.9;
/** Starting singer ego out of 100. */
export const INITIAL_EGO = 68;
/** Seconds into the song when the first fault is allowed to strike so the full band groove settles first. */
export const FIRST_FAULT_S = 8.5;
/** Seconds before the end of the song when new faults stop spawning. */
export const END_GRACE_S = 10;

export type ShowMode = 'title' | 'setup' | 'doors' | 'show' | 'review';
export type SfxName = 'step' | 'case' | 'plug' | 'pop' | 'thump' | 'tap' | 'sticks' | 'splat' | 'boo' | 'cheer' | 'roadieCheck' | 'squeak' | 'onetwo' | 'clip';

export type SimEvent =
  | { type: 'sfx'; name: SfxName; track?: PlayerKind; quiet?: boolean }
  | { type: 'caption'; text: string; secs: number; lyric?: boolean; aid?: boolean }
  | { type: 'toast'; text: string; bad?: boolean; boo?: boolean; at?: readonly [number, number] }
  | { type: 'spark'; x: number; y: number; z: number }
  | { type: 'puff'; x: number; y: number; z: number; color?: number }
  | { type: 'bump'; strong: number; weak: number; ms: number };

export interface ShowSettings {
  /** Shows the channel desk and fault lamps on screen for players who cannot play by ear. */
  desk: boolean;
  /** Shows lyric, blame and sound-desk captions at the top of the screen. */
  captions: boolean;
  /** Lets the sound desk name the broken instrument, for players who cannot hear which one it is. */
  naming: boolean;
  /** Lets the singer turn and point at an innocent scapegoat when a track fails. */
  pointing: boolean;
}

export interface GearState {
  kind: GearKind;
  has: boolean;
  placed: boolean;
  x: number;
  z: number;
  strip: number | null;
  plug: 'in' | 'floor' | 'hand';
  px: number;
  pz: number;
  fault: FaultSound | null;
  /** True after checking a broken amp (or when Desk aid is on), revealing its specific physical fix. */
  diagnosed: boolean;
  /** Progress count for multi-tap fixes (wiggle jack, thump amp). */
  fixHits: number;
  /** Forward tilt angle in radians for a sagging vocal mic stand. */
  micTilt: number;
  /** True when the roadie slapped gaffer tape across this cable run during pre-show setup. */
  taped: boolean;
  /** True after checking this healthy amp during the current fault so you do not re-check it by mistake. */
  checkedFine: boolean;
}

export interface StripState {
  x: number;
  z: number;
  load: number;
  tripped: boolean;
  retripT: number;
}

export interface MusicianState {
  kind: PlayerKind;
  x: number;
  z: number;
  hx: number;
  hz: number;
  yaw: number;
  there: boolean;
}

export interface RoadieState {
  x: number;
  z: number;
  yaw: number;
  speed: number;
  crouch: boolean;
  cased: boolean;
  holding: boolean;
  carryingPlug: GearKind | null;
  scared: boolean;
}

export interface PromptOption {
  id: string;
  text: string;
  hold: number;
  progress: number;
  warn?: boolean;
  quiet?: boolean;
}

export interface LightPool {
  x: number;
  z: number;
  r: number;
}

export interface TomatoArc {
  ax: number;
  az: number;
  bx: number;
  by: number;
  bz: number;
  k: number;
  hit: boolean;
}

export interface SimInput {
  moveX: number;
  moveY: number;
  useDown: boolean;
  usePressed: boolean;
  crouchDown: boolean;
  /** Optional audio-clock song time in seconds when Web Audio is running. */
  audioTime?: number | null;
}

export interface ShowState {
  seed: number;
  rng: Rng;
  venue: VenueId;
  mode: ShowMode;
  watch: boolean;
  tutorial: boolean;
  tutorialStep: number;
  tutorialHoldT: number;
  t: number;
  songTime: number;
  song: SongSpec;
  cast: Cast;
  otherPick: OtherInstrument | 'random';
  otherActive: OtherInstrument;
  /** What OTHER brings to the next show. Known a show ahead, so its sound has time to load. */
  otherNext: OtherInstrument;
  settings: ShowSettings;
  ego: number;
  seen: number;
  section: string;
  bigSection: boolean;
  blackout: boolean;
  inPool: boolean;
  stormedOff: boolean;
  endingT: number;
  lookT: number;
  lookActiveT: number;
  warnedLook: boolean;
  creditT: number;
  bows: number;
  scapegoat: PlayerKind | null;
  scapegoatT: number;
  pendingBlame: PlayerKind | 'power' | null;
  blameTimer: number;
  badT: number;
  hinted: boolean;
  deepHinted: boolean;
  dueFaultT: number;
  pastFaults: PastFault[];
  deadSeconds: Record<PlayerKind, number>;
  deadStreakT: number;
  powerOutSeconds: number;
  wrongStreak: number;
  wrongTotal: number;
  foundTotal: number;
  firstTryTotal: number;
  fixesTotal: number;
  thrownCount: number;
  throwT: number;
  trippedCount: number;
  tomatoesHit: number;
  splatT: number;
  booCooldown: number;
  lobCooldown: number;
  tapLatch: boolean;
  stepTimer: number;
  stillTimer: number;
  holdKey: string;
  holdProgress: number;
  usedHold: boolean;
  setupT: number;
  tapeLeft: number;
  smallTalkT: number;
  smallTalkIdx: number;
  lineOrder: PlayerKind[];
  lineIndex: number;
  walkOnT: number;
  walkOnTotal: number;
  stickCount: number;
  watchPick: PlayerKind | null;
  watchPickT: number;
  watchStickLatch: number;
  shake: number;
  cheerLevel: number;
  booLevel: number;
  prompt: PromptOption | null;
  pools: LightPool[];
  tomatoes: TomatoArc[];
  roadie: RoadieState;
  gear: Record<GearKind, GearState>;
  strips: StripState[];
  band: Record<PlayerKind, MusicianState>;
  report: GigReport | null;
}

export const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

export function gearHealth(state: ShowState, kind: GearKind): FaultSound | null {
  const g = state.gear[kind];
  // A musician the song has no part for was never booked. Nothing of theirs can be broken.
  if (!g.has) return null;
  if (!g.placed || g.strip === null) return 'cut';
  if (state.strips[g.strip]?.tripped) return 'cut';
  return g.fault;
}

/** Who is on stage tonight. The singer always turns up, also when the song has nothing to sing: the roadie hides from somebody. */
export function onStageTonight(state: ShowState, kind: PlayerKind): boolean {
  return kind === 'vocals' || state.gear[kind].has;
}

export function trackHealth(state: ShowState, kind: PlayerKind): FaultSound | null {
  return gearHealth(state, kind);
}

export function recomputeLoads(state: ShowState): void {
  state.strips.forEach((s, idx) => {
    s.load = KINDS.reduce((sum, k) => sum + (state.gear[k].strip === idx ? GEAR[k].load : 0), 0);
  });
}

/** The flight cases waiting in the wings, with their size and turn. */
export const WING_CASES = [
  { x: -9.9, z: -3.8, scale: 0.8, turn: 0.1 }, { x: -9.9, z: 2.0, scale: 0.7, turn: 0.3 },
  { x: 9.95, z: 1.3, scale: 0.78, turn: 0.2 }, { x: 9.9, z: 0.3, scale: 0.62, turn: -0.1 },
] as const;
export const CATERING = { x: 9, z: -3.1 } as const;
/** What the roadie walks around backstage, as circles. The table is long, so it is two. */
export const WING_OBSTACLES: readonly { x: number; z: number; r: number }[] = [
  ...WING_CASES.map((c) => ({ x: c.x, z: c.z, r: c.scale * 0.55 + 0.2 })),
  ...[-0.45, 0.45].map((dx) => ({ x: CATERING.x + dx, z: CATERING.z, r: 0.68 })),
];

/** While `throwT` is above this the roadie is in the air. Below it, back in the wings and catching a breath. */
export const THROW_LANDS_S = 1.5;

/**
 * The plug worth pulling from a strip. When it is overloaded that is the least missed one that
 * brings it back under the limit on its own, so a single trip across the stage is enough.
 */
export function plugToMove(state: ShowState, idx: number): GearKind | null {
  const strip = state.strips[idx];
  if (!strip) return null;
  const byWeight = KINDS.filter((k) => state.gear[k].strip === idx).sort((a, b) => GEAR[a].weight - GEAR[b].weight);
  const excess = strip.load - STRIP_CAPACITY;
  if (excess <= 0) return byWeight[0] ?? null;
  return byWeight.find((k) => GEAR[k].load >= excess) ?? byWeight.sort((a, b) => GEAR[b].load - GEAR[a].load)[0] ?? null;
}
