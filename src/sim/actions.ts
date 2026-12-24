// Roadie interactions with amps, plugs and bargain power strips, plus watch-mode plug pulling.

import { buildReview, CREDIT, FIX_LABEL, FOUND_LABEL, restSeconds } from './ears.ts';
import { fill, GEAR, KINDS, PLAYERS, STRIP_CAPACITY, type GearKind, type PlayerKind } from './roster.ts';
import {
  BREAKER_HOLD_S, CHECK_HOLD_S, clamp, gearHealth, recomputeLoads, REPAIR_EGO, WRONG_CHECK_EGO,
  type ShowState, type SimEvent,
} from './types.ts';

export interface ActionSpec {
  id: string;
  text: string;
  hold: number;
  warn?: boolean;
  quiet?: boolean;
  run: () => void;
}

export function toggleWatchPlug(state: ShowState, kind: PlayerKind): SimEvent[] {
  if (!state.watch || state.mode !== 'show' || !state.gear[kind].has) return [];
  const g = state.gear[kind];
  const unplugging = g.fault === null;
  g.fault = unplugging ? 'cut' : null;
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
  const say = (tmpl: string, secs = 3.0) =>
    events.push({ type: 'caption', text: `${state.cast.vocals.short}: \u201c${fill(tmpl, state.cast)}\u201d`, secs, aid: true });
  const repaired = (kind: GearKind | null, detail?: string) => {
    state.fixesTotal++;
    state.ego = clamp(state.ego + REPAIR_EGO, 0, 100);
    state.dueFaultT = state.songTime + restSeconds(state.pastFaults.length);
    const msg = kind ? `${detail ? `${detail}. ` : ''}${GEAR[kind].short} back` : 'Power back';
    events.push({ type: 'toast', text: msg }, { type: 'sfx', name: 'cheer' });
    if (state.mode === 'show' && !state.stormedOff) {
      state.creditT = 2.6;
      state.bows++;
      say(CREDIT[state.bows % CREDIT.length] ?? CREDIT[0]!, 2.8);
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
      const attached = KINDS.filter((k) => state.gear[k].strip === idx);
      const pick = attached.sort((a, b) => GEAR[a].weight - GEAR[b].weight)[0];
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
            s.retripT = 0;
            recomputeLoads(state);
            events.push({ type: 'sfx', name: 'pop' });
          },
        });
      }
    }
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
          run: () => {
            g.plug = 'hand';
            r.carryingPlug = k;
            events.push({ type: 'sfx', name: 'plug', quiet: true });
          },
        });
      }
      continue;
    }
    if (state.mode === 'show' && d < 1.48) {
      const ill = gearHealth(state, k);
      offer(d, {
        id: `fix:${k}`,
        text: state.settings.desk && ill ? FIX_LABEL[ill] : `Check ${GEAR[k].the}`,
        hold: CHECK_HOLD_S,
        run: () => {
          const how = gearHealth(state, k);
          if (!how) {
            state.wrongStreak++;
            state.wrongTotal++;
            state.ego = clamp(state.ego + WRONG_CHECK_EGO, 0, 100);
            events.push({ type: 'sfx', name: 'step' }, { type: 'bump', strong: 0.12, weak: 0.3, ms: 90 }, { type: 'toast', text: `Nothing wrong with ${GEAR[k].the}` });
            return;
          }
          state.foundTotal++;
          if (state.wrongStreak === 0) state.firstTryTotal++;
          state.wrongStreak = 0;
          g.fault = null;
          events.push({ type: 'bump', strong: 0.9, weak: 0.6, ms: 180 });
          if (how === 'cut') {
            g.strip = null;
            g.plug = 'floor';
            g.px = clamp(g.x + (g.x > 0 ? 0.85 : -0.85), -5.5, 5.5);
            g.pz = clamp(g.z + 0.5, -3.0, 2.3);
            recomputeLoads(state);
            events.push({ type: 'sfx', name: 'pop' }, { type: 'toast', text: FOUND_LABEL.cut, bad: true });
            return;
          }
          events.push({ type: 'sfx', name: how === 'dull' ? 'thump' : 'plug' });
          repaired(k, FOUND_LABEL[how]);
        },
      });
    }
  }
  return best;
}

export function finishShow(state: ShowState): void {
  state.mode = 'review';
  state.prompt = null;
  state.report = buildReview({
    cast: state.cast,
    customSong: state.song.custom,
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
