// Initial show creation, song swapping, band rerolling and gig launch.

import { GEAR, KINDS, OTHERS, pickOne, PLAYERS, rollCast, STRIPS, type GearKind, type OtherInstrument, type PlayerKind, type Rng } from './roster.ts';
import type { SongSpec } from './song.ts';
import { houseSong } from './songs.ts';
import { passesFor } from './stealth.ts';
import { FIRST_FAULT_S, INITIAL_EGO, recomputeLoads, type GazeState, type GearState, type MusicianState, type ShowState, type SimEvent, type StripState } from './types.ts';
import { createRng } from './roster.ts';
import { applyPreShowLoads, beginWalkOn, SETUP_DURATION_S, TAPE_ROLL } from './prep.ts';
import { VENUES, type VenueId } from './venues.ts';

export function rollOtherInstrument(rng: Rng, prev?: OtherInstrument): OtherInstrument {
  const choices = prev ? OTHERS.filter((o) => o !== prev) : OTHERS;
  return pickOne(choices, rng);
}

export function createShow(seed = 12022026, ownSong?: SongSpec, venue: VenueId = 'cellar'): ShowState {
  const rng = createRng(seed);
  const song = ownSong ?? houseSong(venue);
  const cast = rollCast(rng);
  const otherActive = rollOtherInstrument(rng);
  const strips: StripState[] = STRIPS.map(([x, z]) => ({ x, z, load: 0, tripped: false, retripT: 0 }));
  const gear = Object.fromEntries(
    KINDS.map((k) => {
      const spec = GEAR[k];
      const has = k === 'wind' || song.present.has(k);
      const strip = has ? (spec.home[0] < 1 || k === 'wind' ? 0 : 1) : null;
      return [k, { kind: k, has, placed: has, x: spec.home[0], z: spec.home[1], strip, plug: 'in', px: spec.home[0], pz: spec.home[1], fault: null, diagnosed: false, fixHits: 0, faultT: 0, micTilt: 0, taped: false, checkedFine: false } satisfies GearState];
    }),
  ) as Record<GearKind, GearState>;
  const band = Object.fromEntries(
    PLAYERS.map((k) => {
      const [hx, hz] = GEAR[k].stand;
      return [k, { kind: k, x: hx, z: hz, hx, hz, yaw: 0, there: true } satisfies MusicianState];
    }),
  ) as Record<PlayerKind, MusicianState>;

  const state: ShowState = {
    seed, rng, venue, mode: 'title', watch: false, tutorial: false, tutorialStep: 0, tutorialHoldT: 0, t: 0, songTime: 0, song, cast,
    otherPick: 'random', otherActive, otherNext: otherActive,
    settings: { desk: false, captions: true, naming: false, pointing: true },
    pocket: 'tape', sandwich: false, reunion: false, passes: passesFor(false), banned: false, fuses: 0, darkT: 0,
    spot: { x: 0, z: 0.4, x2: 0, z2: 0, boredT: 9 }, gaze: calmGaze(), cover: 'wings', fooledCount: 0, rain: 0, rainSaid: 0, told: new Set(),
    ego: INITIAL_EGO, seen: 0, section: 'Intro', bigSection: false, blackout: false, inPool: false,
    stormedOff: false, endingT: 0, lookT: 11, lookActiveT: 0, warnedLook: false,
    creditT: 0, bows: 0, scapegoat: null, scapegoatT: 0, pendingBlame: null, blameTimer: 0,
    badT: 0, hinted: false, deepHinted: false, dueFaultT: FIRST_FAULT_S[0], pastFaults: [],
    deadSeconds: { vocals: 0, drums: 0, bass: 0, guitar: 0, piano: 0, other: 0 },
    deadStreakT: 0, powerOutSeconds: 0, wrongStreak: 0, wrongTotal: 0, foundTotal: 0, firstTryTotal: 0, fixesTotal: 0,
    thrownCount: 0, throwT: 0, trippedCount: 0, tomatoesHit: 0, splatT: 0, booCooldown: 0, lobCooldown: 0,
    tapLatch: false, stepTimer: 0, stillTimer: 0, holdKey: '', holdProgress: 0, usedHold: false,
    setupT: 0, tapeLeft: TAPE_ROLL[venue], smallTalkT: 0, smallTalkIdx: 0,
    lineOrder: [], lineIndex: -1, walkOnT: 0, walkOnTotal: 1, stickCount: 0,
    watchPick: null, watchPickT: 0, watchStickLatch: 0, shake: 0, cheerLevel: 0, booLevel: 0,
    prompt: null, pools: [], tomatoes: [],
    roadie: { x: -7.2, z: 0.6, yaw: Math.PI / 2, speed: 0, crouch: false, cased: false, holding: false, carryingPlug: null, scared: false },
    gear, strips, band, report: null,
  };
  recomputeLoads(state);
  return state;
}

const calmGaze = (): GazeState => ({ a: 0, dir: 1, t: 0, stareT: 0, sees: false, heardSide: 0, fooled: null });

/** Another stop on the tour. The house song comes with the house, a player's own song comes along. */
export function setVenue(state: ShowState, venue: VenueId): void {
  state.venue = venue;
  if (!state.song.custom && state.song !== houseSong(venue)) setSong(state, houseSong(venue));
}

export function setSong(state: ShowState, song: SongSpec): void {
  state.song = song;
  for (const k of KINDS) {
    const g = state.gear[k];
    g.has = k === 'wind' || song.present.has(k);
    g.placed = g.has;
    g.strip = g.has ? (GEAR[k].home[0] < 1 || k === 'wind' ? 0 : 1) : null;
    g.fault = null;
    g.diagnosed = false;
    g.fixHits = 0;
    g.faultT = 0;
    g.micTilt = 0;
    g.taped = false;
    g.checkedFine = false;
    g.plug = 'in';
  }
  recomputeLoads(state);
}

export function rerollBand(state: ShowState): void {
  state.cast = rollCast(state.rng, state.cast);
  state.scapegoat = null;
}

export function cycleOtherPick(state: ShowState): OtherInstrument | 'random' {
  const order: readonly (OtherInstrument | 'random')[] = ['random', ...OTHERS];
  const next = order[(order.indexOf(state.otherPick) + 1) % order.length] ?? 'random';
  state.otherPick = next;
  state.otherActive = next === 'random' ? rollOtherInstrument(state.rng, state.otherActive) : next;
  state.otherNext = state.otherActive;
  return next;
}

/** Clears every trace of the last show: faults, plugs, boos, tomatoes. The band, song and venue stay. */
export function resetStage(state: ShowState): void {
  state.tutorial = false;
  state.tutorialStep = 0;
  state.tutorialHoldT = 0;
  state.songTime = 0;
  state.ego = INITIAL_EGO;
  state.seen = 0;
  state.stormedOff = false;
  state.endingT = 0;
  state.passes = passesFor(state.reunion);
  state.banned = false;
  state.sandwich = state.pocket === 'sandwich';
  state.fuses = VENUES[state.venue].fuses;
  state.darkT = 0;
  state.spot = { x: 0, z: 0.4, x2: 0, z2: 0, boredT: 9 };
  state.gaze = calmGaze();
  state.cover = 'wings';
  state.fooledCount = 0;
  state.rain = 0;
  state.rainSaid = 0;
  state.lookT = 11;
  state.lookActiveT = 0;
  state.warnedLook = false;
  state.creditT = 0;
  state.scapegoat = null;
  state.scapegoatT = 0;
  state.pendingBlame = null;
  state.blameTimer = 0;
  state.badT = 0;
  state.hinted = false;
  state.deepHinted = false;
  state.dueFaultT = FIRST_FAULT_S[0] + state.rng() * (FIRST_FAULT_S[1] - FIRST_FAULT_S[0]);
  state.pastFaults = [];
  state.deadSeconds = { vocals: 0, drums: 0, bass: 0, guitar: 0, piano: 0, other: 0 };
  state.deadStreakT = 0;
  state.powerOutSeconds = 0;
  state.wrongStreak = 0;
  state.wrongTotal = 0;
  state.foundTotal = 0;
  state.firstTryTotal = 0;
  state.fixesTotal = 0;
  state.thrownCount = 0;
  state.throwT = 0;
  state.trippedCount = 0;
  state.tomatoesHit = 0;
  state.splatT = 0;
  state.tomatoes = [];
  state.report = null;
  state.prompt = null;
  state.blackout = false;
  state.inPool = false;
  state.shake = 0;
  state.booLevel = 0;
  state.cheerLevel = 0;
  state.booCooldown = 0;
  state.lobCooldown = 0;
  state.roadie.carryingPlug = null;
  state.holdKey = '';
  state.holdProgress = 0;
  state.watchPick = null;
  state.watchPickT = 0;

  for (const s of state.strips) { s.tripped = false; s.retripT = 0; }
  for (const k of KINDS) {
    const g = state.gear[k];
    const spec = GEAR[k];
    g.has = k === 'wind' || state.song.present.has(k);
    g.placed = g.has;
    g.x = spec.home[0];
    g.z = spec.home[1];
    g.strip = g.has ? (spec.home[0] < 1 || k === 'wind' ? 0 : 1) : null;
    g.plug = 'in';
    g.fault = null;
    g.diagnosed = false;
    g.fixHits = 0;
    g.faultT = 0;
    g.micTilt = 0;
    g.taped = false;
    g.checkedFine = false;
  }
  recomputeLoads(state);
}

export function startGig(state: ShowState, kind: 'show' | 'watch', opts: { skipSetup?: boolean } = {}): SimEvent[] {
  const events: SimEvent[] = [];
  if (state.mode === 'review') rerollBand(state);
  state.watch = kind === 'watch';
  state.otherActive = state.otherNext;
  if (state.otherPick === 'random') state.otherNext = rollOtherInstrument(state.rng, state.otherActive);
  resetStage(state);
  state.tapeLeft = TAPE_ROLL[state.venue] + (state.pocket === 'tape' ? 1 : 0);
  state.setupT = SETUP_DURATION_S;
  state.smallTalkT = 1.6;
  state.smallTalkIdx = 0;

  if (state.watch) {
    state.mode = 'show';
    state.ego = 85;
    state.lookT = 1e9;
    state.dueFaultT = 1e9;
    state.roadie.x = -30;
    state.roadie.carryingPlug = null;
    for (const k of PLAYERS) {
      state.band[k].x = state.band[k].hx;
      state.band[k].z = state.band[k].hz;
      state.band[k].there = state.gear[k].has;
    }
    events.push({ type: 'caption', text: 'Click or tap a player to pull their plug. Again puts it back.', secs: 5.5 });
    return events;
  }

  state.roadie = { x: -4.2, z: 0.9, yaw: Math.PI / 2, speed: 0, crouch: false, cased: false, holding: false, carryingPlug: null, scared: false };
  PLAYERS.forEach((k, idx) => {
    const m = state.band[k];
    m.x = (k === 'piano' || k === 'bass' ? -8.4 : 8.4) + idx * 0.25;
    m.z = -3.1 + idx * 0.5;
    m.there = false;
  });
  state.mode = 'setup';
  if (opts.skipSetup) {
    state.roadie.x = -7.2;
    state.roadie.z = 0.6;
    return beginWalkOn(state);
  }
  applyPreShowLoads(state);
  events.push({ type: 'caption', text: 'Soundcheck! Tape the cables, balance the strips.', secs: 4.0 });
  return events;
}

export function startTutorial(state: ShowState): SimEvent[] {
  setVenue(state, 'cellar');
  startGig(state, 'show', { skipSetup: true });
  state.tutorial = true;
  state.tutorialStep = 0;
  state.tutorialHoldT = 0;
  state.mode = 'show';
  state.dueFaultT = 1e9;
  state.lookT = 1e9;
  state.roadie = { x: -2.2, z: 0.6, yaw: Math.PI / 2, speed: 0, crouch: false, cased: false, holding: false, carryingPlug: null, scared: false };
  for (const k of PLAYERS) {
    state.band[k].x = state.band[k].hx;
    state.band[k].z = state.band[k].hz;
    state.band[k].there = state.gear[k].has;
  }
  return [];
}

export function skipSetup(state: ShowState): SimEvent[] {
  return beginWalkOn(state);
}
