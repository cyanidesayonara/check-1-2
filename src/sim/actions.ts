// Roadie interactions with amps, plugs and bargain power strips, plus watch-mode plug pulling.

import { FIX_LABEL, FOUND_LABEL, restSeconds, type FaultSound } from './ears.ts';
import { freshLine } from './prep.ts';
import { buildReview } from './review.ts';
import { fill, GEAR, KINDS, PLAYERS, STRIP_CAPACITY, type GearKind, type PlayerKind } from './roster.ts';
import {
  BREAKER_HOLD_S, CHECK_HOLD_S, clamp, DROOP_HOLD_S, FUSE_BOX, FUSE_DARK_S, FUSE_HOLD_S, gearHealth, HUM_HOLD_S, NEEDLE_GOOD, needleAt, plugToMove,
  recomputeLoads, REPAIR_EGO, REPAIR_EGO_LATE, SQUEAL_HOLD_S, THUMP_HITS, TUNE_HITS, WIGGLE_TAPS, wrongCheckEgo, GUESSING_STREAK, type ShowState, type SimEvent,
} from './types.ts';
import { VENUES } from './venues.ts';
import { CREDIT, FUSE } from './words.ts';

/** Share of the usual rest between faults on the reunion tour. */
const REUNION_REST = 0.85;
/** Holding to repair, by fault. The others are taps, hits and a needle. */
const HOLD_FIX: Partial<Record<FaultSound, number>> = { droop: DROOP_HOLD_S, hum: HUM_HOLD_S, squeal: SQUEAL_HOLD_S };

export interface ActionSpec {
  id: string;
  text: string;
  hold: number;
  warn?: boolean;
  quiet?: boolean;
  needle?: number;
  run: () => void;
}

export function toggleWatchPlug(state: ShowState, kind: PlayerKind): SimEvent[] {
  if (!state.watch || state.mode !== 'show' || !state.gear[kind].has) return [];
  const g = state.gear[kind];
  const unplugging = g.fault === null;
  g.fault = unplugging ? 'cut' : null;
  g.diagnosed = false;
  g.fixHits = 0;
  state.watchPick = kind;
  state.watchPickT = 2.5;
  const who = kind === 'other' ? 'OTHER' : `${state.cast[kind].short} (${GEAR[kind].short.toLowerCase()})`;
  const m = state.band[kind];
  const events: SimEvent[] = [
    { type: 'sfx', name: unplugging ? 'pop' : 'plug' },
    { type: 'bump', strong: 0.7, weak: 0.4, ms: 130 },
    { type: 'toast', text: `${who} is ${unplugging ? 'out' : 'back'}`, bad: unplugging, at: [m.x, m.z] },
  ];
  if (unplugging) events.push({ type: 'spark', x: g.x, y: 1.0, z: g.z + 0.3 });
  return events;
}

export function currentAction(state: ShowState, events: SimEvent[]): ActionSpec | null {
  if (state.mode !== 'doors' && state.mode !== 'show') return null;
  if (state.watch || state.throwT > 0) return null;
  const r = state.roadie;
  const venue = VENUES[state.venue];
  const say = (tmpl: string, secs = 3.0) =>
    events.push({ type: 'caption', text: `${state.cast.vocals.short}: \u201c${fill(tmpl, state.cast)}\u201d`, secs, aid: true });
  const repaired = (kind: GearKind | null, detail?: string) => {
    state.fixesTotal++;
    state.ego = clamp(state.ego + (state.wrongStreak === 0 ? REPAIR_EGO : REPAIR_EGO_LATE), 0, 100);
    state.wrongStreak = 0;
    state.dueFaultT = state.songTime + restSeconds(state.pastFaults.length) * venue.restScale * (state.reunion ? REUNION_REST : 1);
    for (const p of PLAYERS) state.gear[p].checkedFine = false;
    const msg = kind ? `${detail ? `${detail}. ` : ''}${GEAR[kind].short} back` : 'Power back';
    events.push({ type: 'toast', text: msg }, { type: 'sfx', name: 'cheer' });
    if (state.mode === 'show' && !state.stormedOff) {
      state.creditT = 2.6;
      state.bows++;
      say(freshLine(CREDIT, state), 2.8);
    }
  };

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
        text: `Plug in: ${GEAR[k].short} (${nextLoad}/${STRIP_CAPACITY}${over ? ', too much' : ''})`,
        hold: 0,
        warn: over,
        run: () => {
          g.strip = stripIdx;
          g.plug = 'in';
          g.diagnosed = false;
          g.fixHits = 0;
          r.carryingPlug = null;
          recomputeLoads(state);
          events.push({ type: 'sfx', name: 'plug' }, { type: 'bump', strong: 1, weak: 0.5, ms: 130 }, { type: 'spark', x: strip.x, y: 0.25, z: strip.z });
          if (strip.load > STRIP_CAPACITY) {
            strip.retripT = 5.5;
            events.push({ type: 'toast', text: 'That strip is overloaded', bad: true });
          } else if (state.mode === 'show' && gearHealth(state, k) === null) {
            repaired(k);
          }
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
    if (d > 1.3) return;
    if (s.tripped) {
      offer(d - 0.5, {
        id: `reset:${idx}`,
        text: 'Reset the breaker',
        hold: BREAKER_HOLD_S,
        run: () => {
          s.tripped = false;
          events.push({ type: 'sfx', name: 'plug' }, { type: 'bump', strong: 0.9, weak: 0.4, ms: 160 });
          if (s.load > STRIP_CAPACITY) {
            s.retripT = 8;
            events.push({ type: 'toast', text: 'It will trip again. Unplug something', bad: true });
          } else repaired(null);
        },
      });
    } else if (s.load > STRIP_CAPACITY) {
      const pick = plugToMove(state, idx);
      if (pick) {
        offer(d + 0.2, {
          id: `unplug:${pick}`,
          text: `Unplug: ${GEAR[pick].short} (${s.load}/${STRIP_CAPACITY})`,
          hold: 0,
          warn: true,
          run: () => {
            const g = state.gear[pick];
            g.strip = null;
            g.plug = 'hand';
            r.carryingPlug = pick;
            recomputeLoads(state);
            if (s.load <= STRIP_CAPACITY) s.retripT = 0;
            events.push({ type: 'sfx', name: 'pop' });
          },
        });
      }
    }
  });

  const toBox = Math.hypot(r.x - FUSE_BOX.x, r.z - FUSE_BOX.z);
  if (venue.fuses > 0 && state.mode === 'show' && toBox < 1.5) {
    offer(toBox, state.fuses > 0 && state.darkT <= 0
      ? {
        id: 'fuse', text: `Pull the fuse (${state.fuses} left)`, hold: FUSE_HOLD_S,
        run: () => {
          state.fuses--;
          state.darkT = FUSE_DARK_S;
          events.push({ type: 'sfx', name: 'pop' }, { type: 'bump', strong: 0.8, weak: 0.5, ms: 180 }, { type: 'spark', x: FUSE_BOX.x, y: 1.5, z: FUSE_BOX.z });
          say(freshLine(FUSE, state));
        },
      }
      : { id: 'nofuse', text: state.darkT > 0 ? 'Go! It is dark' : 'No fuses left', hold: 0, quiet: true, run: () => {} });
  }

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
          run: () => {
            g.plug = 'hand';
            r.carryingPlug = k;
            events.push({ type: 'sfx', name: 'plug', quiet: true });
          },
        });
      }
      continue;
    }
    if (k === 'wind' || state.mode !== 'show' || d >= 1.48) continue;

    const ill = gearHealth(state, k);
    const known = Boolean(ill && (g.diagnosed || state.settings.desk));

    const mend = (kind: PlayerKind, was: FaultSound) => {
      if (!g.diagnosed) {
        state.foundTotal++;
        if (state.wrongStreak === 0) state.firstTryTotal++;
      }
      g.fault = null;
      g.diagnosed = false;
      g.fixHits = 0;
      repaired(kind, FOUND_LABEL[was]);
    };

    // Distinct physical fixes once the fault on this amp is found (or revealed by the desk aid).
    if (known && ill === 'crackle') {
      offer(d, {
        id: `wiggle:${k}`,
        text: `${FIX_LABEL.crackle} (${g.fixHits}/${WIGGLE_TAPS})`,
        hold: 0,
        warn: true,
        run: () => {
          g.fixHits++;
          events.push({ type: 'sfx', name: 'plug', quiet: true }, { type: 'spark', x: g.x, y: 0.9, z: g.z + 0.25 }, { type: 'bump', strong: 0.35, weak: 0.55, ms: 90 });
          if (g.fixHits >= WIGGLE_TAPS) {
            events.push({ type: 'sfx', name: 'plug' }, { type: 'bump', strong: 0.85, weak: 0.45, ms: 160 });
            mend(k, 'crackle');
          }
        },
      });
      continue;
    }

    if (known && ill === 'dull') {
      offer(d, {
        id: `thump:${k}`,
        text: `${FIX_LABEL.dull} (${g.fixHits}/${THUMP_HITS})`,
        hold: 0,
        warn: true,
        run: () => {
          g.fixHits++;
          state.shake = Math.max(state.shake, 0.55);
          events.push({ type: 'sfx', name: 'thump' }, { type: 'puff', x: g.x, y: 1.0, z: g.z + 0.15 }, { type: 'bump', strong: 0.95, weak: 0.65, ms: 160 });
          if (g.fixHits >= THUMP_HITS) mend(k, 'dull');
        },
      });
      continue;
    }

    if (known && ill === 'wobble') {
      const needle = needleAt(state.t);
      offer(d, {
        id: `tune:${k}`,
        text: `Stop it in the middle (${g.fixHits}/${TUNE_HITS})`,
        hold: 0,
        warn: true,
        needle,
        run: () => {
          if (Math.abs(needle - 0.5) > NEEDLE_GOOD) {
            events.push({ type: 'sfx', name: 'step' }, { type: 'toast', text: needle < 0.5 ? 'Too flat' : 'Too sharp', bad: true });
            return;
          }
          g.fixHits++;
          events.push({ type: 'sfx', name: 'plug', quiet: true }, { type: 'bump', strong: 0.4, weak: 0.4, ms: 90 });
          if (g.fixHits >= TUNE_HITS) mend(k, 'wobble');
        },
      });
      continue;
    }

    const holdFix = known && ill ? HOLD_FIX[ill] : undefined;
    if (ill && holdFix !== undefined) {
      offer(d, {
        id: `${ill === 'droop' ? 'brace' : ill}:${k}`,
        text: FIX_LABEL[ill],
        hold: holdFix,
        warn: true,
        run: () => {
          events.push({ type: 'sfx', name: 'plug' }, { type: 'bump', strong: 0.75, weak: 0.35, ms: 150 });
          mend(k, ill);
        },
      });
      continue;
    }

    offer(d, {
      id: `fix:${k}`,
      text: state.settings.desk && ill
        ? FIX_LABEL[ill]
        : g.checkedFine
          ? `${GEAR[k].short} sounds fine`
          : `Check ${GEAR[k].the}`,
      hold: CHECK_HOLD_S,
      quiet: g.checkedFine && !state.settings.desk,
      run: () => {
        const how = gearHealth(state, k);
        if (!how) {
          g.checkedFine = true;
          state.wrongStreak++;
          state.wrongTotal++;
          state.ego = clamp(state.ego + wrongCheckEgo(state.wrongStreak), 0, 100);
          events.push(
            { type: 'sfx', name: 'step' },
            { type: 'bump', strong: 0.12, weak: 0.3, ms: 90 },
            state.wrongStreak < GUESSING_STREAK
              ? { type: 'toast', text: `${GEAR[k].short} sounds fine — keep listening` }
              : { type: 'toast', text: `Fine too. ${state.cast.vocals.short} can tell you\u2019re guessing`, bad: true },
          );
          return;
        }
        state.foundTotal++;
        if (state.wrongStreak === 0) state.firstTryTotal++;
        events.push({ type: 'bump', strong: 0.65, weak: 0.45, ms: 140 });
        if (how === 'cut') {
          g.fault = null;
          g.diagnosed = false;
          g.fixHits = 0;
          g.strip = null;
          g.plug = 'floor';
          g.px = clamp(g.x + (g.x > 0 ? 0.85 : -0.85), -5.5, 5.5);
          g.pz = clamp(g.z + 0.5, -3.0, 2.3);
          recomputeLoads(state);
          events.push({ type: 'sfx', name: 'pop' }, { type: 'toast', text: FOUND_LABEL.cut, bad: true });
          return;
        }
        g.diagnosed = true;
        g.fixHits = 0;
        events.push({ type: 'toast', text: `${FOUND_LABEL[how]}! ${FIX_LABEL[how]}`, bad: true });
      },
    });
  }
  return best;
}

export function finishShow(state: ShowState): void {
  const venue = VENUES[state.venue];
  state.mode = 'review';
  state.prompt = null;
  state.report = buildReview({
    cast: state.cast,
    venue,
    told: state.told,
    banned: state.banned,
    fooled: state.fooledCount,
    rained: venue.showers.length > 0,
    songTitle: state.song.title,
    present: state.song.present,
    deadSeconds: state.deadSeconds,
    ego: state.ego,
    stormedOff: state.stormedOff,
    thrownOut: state.thrownCount,
    trippedCount: state.trippedCount,
    powerSeconds: state.powerOutSeconds,
    tomatoes: state.tomatoesHit,
    windWorking: gearHealth(state, 'wind') === null,
    found: state.foundTotal,
    firstTry: state.firstTryTotal,
    fixes: state.fixesTotal,
    rng: state.rng,
  });
}
