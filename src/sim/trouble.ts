// What breaks and when: faults, bargain strips and rain. Fair by the rules in ears.ts. Pure and seeded.

import { FAULT_COST, FOUND_LABEL, nextFault, squealCost } from './ears.ts';
import { GEAR, PLAYERS, STRIP_CAPACITY, type PlayerKind } from './roster.ts';
import { isTrackActive } from './song.ts';
import { clearCheckedFine } from './tutorial.ts';
import { DROOP_TILT, END_GRACE_S, clamp, gearHealth, type ShowState, type SimEvent } from './types.ts';

/** Seconds after one fault before rain, or the reunion tour, may add another to it. */
const SECOND_AFTER_S = 9;
/** Share of the song after which the reunion tour breaks two things at once. */
const REUNION_PAIRS_FROM = 0.6;

export function stepStrips(state: ShowState, dt: number, events: SimEvent[]): void {
  for (const s of state.strips) {
    if (s.load > STRIP_CAPACITY && !s.tripped && s.retripT > 0 && (s.retripT -= dt) <= 0) {
      s.tripped = true;
      state.trippedCount++;
      state.shake = 1;
      state.pendingBlame = 'power';
      state.blameTimer = Math.min(state.blameTimer, 1.2);
      events.push(
        { type: 'sfx', name: 'pop' },
        { type: 'bump', strong: 1, weak: 1, ms: 550 },
        { type: 'spark', x: s.x, y: 0.3, z: s.z },
        { type: 'puff', x: s.x, y: 0.4, z: s.z },
        { type: 'toast', text: 'The strip has tripped', bad: true, at: [s.x, s.z] },
      );
    }
    if (s.tripped) state.powerOutSeconds += dt;
  }
}

/** Counts what is broken and what it costs the show right now. */
export function takeStock(state: ShowState, dt: number): { ill: PlayerKind[]; cost: number } {
  const ill: PlayerKind[] = [];
  let cost = 0;
  for (const k of PLAYERS) {
    const how = gearHealth(state, k), g = state.gear[k];
    g.faultT = how ? g.faultT + dt : 0;
    if (!how) continue;
    ill.push(k);
    if (state.watch || !isTrackActive(state.song, k, state.songTime)) continue;
    const price = how === 'squeal' ? squealCost(g.faultT) : FAULT_COST[how];
    state.deadSeconds[k] += dt * price;
    cost += price * GEAR[k].weight * (state.section === 'Solo' && k === 'guitar' ? 1.7 : 1);
  }
  return { ill, cost };
}

/** Strikes the next fault when the last one has been over for long enough. */
export function stepFaults(state: ShowState, ill: PlayerKind[], events: SimEvent[]): void {
  if (state.stormedOff || state.endingT > 0 || state.songTime >= state.song.len - END_GRACE_S) return;
  const pairs = state.rain > 0.5 || (state.reunion && state.songTime > state.song.len * REUNION_PAIRS_FROM);
  const last = state.pastFaults[state.pastFaults.length - 1];
  const second = pairs && ill.length === 1 && last !== undefined && state.songTime - last.t > SECOND_AFTER_S;
  if (ill.length > 0 ? !second : state.songTime < state.dueFaultT) return;
  const picked = nextFault({
    gear: state.gear, playing: (k, t) => isTrackActive(state.song, k, t), t: state.songTime, past: state.pastFaults,
    rng: state.rng, venue: state.venue, wet: state.rain > 0.5, second,
  });
  if (!picked) {
    if (ill.length === 0) state.dueFaultT = state.songTime + 1;
    return;
  }
  const g = state.gear[picked.kind];
  g.fault = picked.sound;
  g.diagnosed = false;
  g.fixHits = 0;
  g.faultT = 0;
  clearCheckedFine(state);
  state.pastFaults.push({ ...picked, t: state.songTime });
  state.wrongStreak = 0;
  if (ill.length === 0) {
    state.badT = 0;
    state.hinted = false;
    state.deepHinted = false;
    state.pendingBlame = picked.kind;
    state.blameTimer = Math.min(state.blameTimer, 2.4);
  }
  ill.push(picked.kind);
  if (picked.sound === 'cut') events.push({ type: 'sfx', name: 'pop' });
  events.push({ type: 'bump', strong: 0.6, weak: 0.4, ms: 200 });
  if (state.settings.desk) events.push({ type: 'spark', x: g.x, y: 1.1, z: g.z + 0.3 }, { type: 'toast', text: FOUND_LABEL[picked.sound], bad: true, at: [g.x, g.z] });
}

/** The microphone stand sags slowly and is pushed up slowly. */
export function stepStand(state: ShowState, dt: number): void {
  const vox = state.gear.vocals;
  const bracing = state.roadie.holding && state.holdKey === 'brace:vocals';
  const to = vox.fault === 'droop' ? DROOP_TILT * (bracing ? 1 - clamp(state.prompt?.progress ?? 0, 0, 1) : 1) : 0;
  vox.micTilt += (to - vox.micTilt) * Math.min(1, dt * 4.5);
}
