// Pre-show setup & soundcheck: tape down cables, balance bargain power strips, hear clips and survive backstage small talk.
// Pure and deterministic from its seed: no browser, no clock (tools/check.mjs).

import { fill, GEAR, KINDS, pickOne, PLAYERS, STRIP_CAPACITY } from './roster.ts';
import type { ActionSpec } from './actions.ts';
import { plugToMove, recomputeLoads, type ShowState, type SimEvent } from './types.ts';
import type { VenueId } from './venues.ts';
import { SMALL_TALK } from './words.ts';

/** Seconds of pre-show stage prep before doors automatically open (players can also open doors early). */
export const SETUP_DURATION_S = 22;
/** Hold duration to slap silver gaffer tape across a cable run and soundcheck the amp. */
export const TAPE_HOLD_S = 0.45;
/** Seconds between painfully awkward backstage small-talk lines during setup. */
export const SMALL_TALK_EVERY_S = 4.6;
/** Limited strips of gaffer tape per venue so you must choose what to protect. A roll in the pocket is one more. */
export const TAPE_ROLL: Record<VenueId, number> = {
  cellar: 2,
  ballroom: 2,
  festival: 2,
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

/** A line nobody has said tonight, or on the nights before, for as long as there are any. */
export function freshLine(lines: readonly string[], state: ShowState): string {
  let left = lines.filter((l) => !state.told.has(l));
  if (left.length === 0) { for (const l of lines) state.told.delete(l); left = [...lines]; }
  const line = pickOne(left, state.rng);
  state.told.add(line);
  return line;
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
  const line = fill(freshLine(SMALL_TALK[who], state), state.cast);
  const label = who === 'other' ? 'OTHER' : state.cast[who].short;
  events.push({ type: 'caption', text: `${label}: \u201c${line}\u201d`, secs: 3.6, aid: true });
}

export function setupAction(state: ShowState, events: SimEvent[]): ActionSpec | null {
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

  let best: ActionSpec | null = null;
  let bestDist = 9;
  const offer = (dist: number, spec: ActionSpec) => { if (dist < bestDist) { bestDist = dist; best = spec; } };

  state.strips.forEach((s, idx) => {
    const d = Math.hypot(r.x - s.x, r.z - s.z);
    if (d > 1.35) return;
    const pick = plugToMove(state, idx);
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
        recomputeLoads(state);
        events.push({ type: 'sfx', name: 'pop' });
      },
    });
  });

  for (const k of KINDS) {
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
    if (k === 'wind' || d >= 1.5) continue;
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
