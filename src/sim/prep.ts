// Pre-show setup & soundcheck: tape down cables, balance bargain power strips, hear clips and survive backstage small talk.
// Pure and deterministic from its seed: no browser, no clock (tools/check.mjs).

import { fill, GEAR, KINDS, pickOne, PLAYERS, STRIP_CAPACITY, type PlayerKind } from './roster.ts';
import { recomputeLoads, type ShowState, type SimEvent } from './types.ts';
import type { VenueId } from './venues.ts';

/** Seconds of pre-show stage prep before doors automatically open (players can also open doors early). */
export const SETUP_DURATION_S = 22;
/** Hold duration to slap silver gaffer tape across a cable run and soundcheck the amp. */
export const TAPE_HOLD_S = 0.45;
/** Seconds between painfully awkward backstage small-talk lines during setup. */
export const SMALL_TALK_EVERY_S = 4.6;
/** Limited strips of gaffer tape per venue so you must choose what to protect. */
export const TAPE_ROLL: Record<VenueId, number> = {
  cellar: 3,
  ballroom: 3,
  festival: 2,
};

export interface PrepAction {
  id: string;
  text: string;
  hold: number;
  warn?: boolean;
  quiet?: boolean;
  run: () => void;
}

const SMALL_TALK: Record<PlayerKind, readonly string[]> = {
  vocals: [
    'Do you have room-temperature water? Not cold. Not warm. Room.',
    'Make sure the spotlight hits my good side. Both sides are good. Hit both.',
    'Nobody make eye contact while I warm up my posture.',
    'Tell the crowd I am running late on purpose.',
  ],
  drums: [
    'Is it bad if I forgot my snare key? I brought a butter knife.',
    'Can you tape my stool down? Last gig I slid into {bass}.',
    'My cymbals sound a little shy tonight. Hit them for me?',
  ],
  bass: [
    'Am I plugged in? I genuinely never check.',
    'I brought one spare string. It\u2019s a guitar string.',
    'Just point me at the crowd when it starts.',
  ],
  guitar: [
    'Can you turn my amp up to eleven? Or twelve?',
    'If anything squeals out there, just blame {keys}.',
    'I tuned three of the strings. The rest have character.',
  ],
  piano: [
    'The keyboard stand wobbles slightly left. I mention it for your peace of mind.',
    'Is there a piano bench? No? I shall hover.',
  ],
  other: [
    '\u2026',
    '(nods once, very slowly)',
  ],
};

/** On Ballroom and Mudfest, starts strip 0 overloaded so balancing power before doors open pays off. */
export function applyPreShowLoads(state: ShowState): void {
  if (state.venue === 'cellar') return;
  const g = state.gear.guitar;
  if (g.has) {
    g.strip = 0;
    recomputeLoads(state);
  }
}

export function beginWalkOn(state: ShowState): SimEvent[] {
  if (state.mode !== 'setup') return [];
  if (state.roadie.carryingPlug) {
    const g = state.gear[state.roadie.carryingPlug];
    g.plug = 'floor';
    g.px = state.roadie.x;
    g.pz = state.roadie.z;
    state.roadie.carryingPlug = null;
  }
  state.holdKey = '';
  state.holdProgress = 0;
  state.prompt = null;
  // Arm any still-overloaded strip to trip shortly into the show: what you skipped is what breaks.
  for (const s of state.strips) {
    if (s.load > STRIP_CAPACITY) s.retripT = 6.0;
  }
  state.mode = 'doors';
  state.lineOrder = (['drums', 'bass', 'guitar', 'piano', 'other', 'vocals'] as const).filter((k) => state.gear[k].has);
  state.lineIndex = -1;
  state.walkOnTotal = state.lineOrder.length * 1.15 + 3.2;
  state.walkOnT = state.walkOnTotal;
  state.stickCount = 4;
  return [{ type: 'caption', text: 'Doors open! Back to the wings!', secs: 2.2 }];
}

export function stepSmallTalk(state: ShowState, dt: number, events: SimEvent[]): void {
  state.smallTalkT -= dt;
  if (state.smallTalkT > 0) return;
  state.smallTalkT = SMALL_TALK_EVERY_S;
  const speakers = PLAYERS.filter((k) => state.gear[k].has);
  if (speakers.length === 0) return;
  const who = state.smallTalkIdx === 0 && state.gear.vocals.has
    ? 'vocals'
    : speakers[state.smallTalkIdx % speakers.length]!;
  state.smallTalkIdx++;
  const line = fill(pickOne(SMALL_TALK[who], state.rng), state.cast);
  const label = who === 'other' ? 'OTHER' : state.cast[who].short;
  events.push({ type: 'caption', text: `${label}: \u201c${line}\u201d`, secs: 3.6, aid: true });
}

export function setupAction(state: ShowState, events: SimEvent[]): PrepAction | null {
  const r = state.roadie;
  if (r.carryingPlug) {
    const k = r.carryingPlug;
    const g = state.gear[k];
    const stripIdx = state.strips.findIndex((s) => Math.hypot(r.x - s.x, r.z - s.z) < 1.35);
    if (stripIdx >= 0) {
      const strip = state.strips[stripIdx]!;
      const nextLoad = strip.load + GEAR[k].load;
      const over = nextLoad > STRIP_CAPACITY;
      return {
        id: `plug:${k}:${stripIdx}`,
        text: `Plug in: ${GEAR[k].short} (${nextLoad}/${STRIP_CAPACITY}${over ? ', overloaded!' : ''})`,
        hold: 0,
        warn: over,
        run: () => {
          g.strip = stripIdx;
          g.plug = 'in';
          r.carryingPlug = null;
          recomputeLoads(state);
          events.push(
            { type: 'sfx', name: 'plug' },
            { type: 'bump', strong: 0.7, weak: 0.4, ms: 110 },
            { type: 'toast', text: over ? 'Strip still overloaded' : `${GEAR[k].short} balanced (${strip.load}/${STRIP_CAPACITY})`, bad: over },
          );
        },
      };
    }
    return {
      id: `drop:${k}`,
      text: 'Drop the plug',
      hold: 0,
      quiet: true,
      run: () => { g.plug = 'floor'; g.px = r.x; g.pz = r.z; r.carryingPlug = null; },
    };
  }

  let best: PrepAction | null = null;
  let bestDist = 9;
  const offer = (dist: number, spec: PrepAction) => { if (dist < bestDist) { bestDist = dist; best = spec; } };

  state.strips.forEach((s, idx) => {
    const d = Math.hypot(r.x - s.x, r.z - s.z);
    if (d > 1.35) return;
    const attached = KINDS.filter((k) => state.gear[k].strip === idx);
    if (attached.length === 0) return;
    const pick = s.load > STRIP_CAPACITY
      ? attached.sort((a, b) => GEAR[b].load - GEAR[a].load)[0]
      : attached.sort((a, b) => GEAR[a].weight - GEAR[b].weight)[0];
    if (!pick) return;
    const over = s.load > STRIP_CAPACITY;
    offer(d + (over ? -0.35 : 0.25), {
      id: `unplug:${pick}`,
      text: `Move plug: ${GEAR[pick].short} (${s.load}/${STRIP_CAPACITY}${over ? ', overloaded!' : ''})`,
      hold: 0,
      warn: over,
      quiet: !over,
      run: () => {
        const g = state.gear[pick];
        g.strip = null;
        g.plug = 'hand';
        r.carryingPlug = pick;
        s.retripT = 0;
        recomputeLoads(state);
        events.push({ type: 'sfx', name: 'pop' });
      },
    });
  });

  for (const k of PLAYERS) {
    const g = state.gear[k];
    if (!g.has) continue;
    const d = Math.hypot(r.x - g.x, r.z - g.z);
    const dp = g.plug === 'floor' ? Math.hypot(r.x - g.px, r.z - g.pz) : 9;
    if (g.strip === null) {
      const reach = Math.min(d - 0.15, dp);
      if (reach < 1.45) {
        offer(reach - 0.25, {
          id: `cable:${k}`,
          text: `Take the ${GEAR[k].short.toLowerCase()} plug`,
          hold: 0,
          run: () => { g.plug = 'hand'; r.carryingPlug = k; events.push({ type: 'sfx', name: 'plug', quiet: true }); },
        });
      }
      continue;
    }
    if (d >= 1.5) continue;
    if (!g.taped && state.tapeLeft > 0) {
      offer(d, {
        id: `tape:${k}`,
        text: `Tape & check ${GEAR[k].the} (${state.tapeLeft} tape left)`,
        hold: TAPE_HOLD_S,
        run: () => {
          g.taped = true;
          state.tapeLeft--;
          events.push(
            { type: 'sfx', name: 'case', quiet: true },
            { type: 'sfx', name: 'clip', track: k },
            { type: 'bump', strong: 0.45, weak: 0.35, ms: 100 },
            { type: 'toast', text: `Taped & checked: ${GEAR[k].short}` },
          );
        },
      });
    } else {
      offer(d + 0.15, {
        id: `check:${k}`,
        text: `Soundcheck ${GEAR[k].the}`,
        hold: 0,
        quiet: true,
        run: () => {
          events.push(
            { type: 'sfx', name: 'clip', track: k },
            { type: 'toast', text: `Checking ${GEAR[k].short.toLowerCase()}\u2026` },
          );
        },
      });
    }
  }
  return best;
}
