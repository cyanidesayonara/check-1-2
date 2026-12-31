// How the singer and the crowd take it: ego, boos, tomatoes, and who gets the blame. Pure and seeded.

import { HABITS } from './habits.ts';
import { scapegoat } from './ears.ts';
import { fill, pickOne } from './roster.ts';
import { clamp, trackHealth, type ShowState, type SimEvent } from './types.ts';
import { VENUES } from './venues.ts';
import { BLAME, BLAME_NOBODY, HECKLE, WRONG } from './words.ts';

/** Ego regained each second with everything working, below this level and above it. */
const REGAIN = [1.45, 0.5] as const;
const REGAIN_TURN = 70;

export function stepEgo(state: ShowState, cost: number, dt: number): void {
  const venue = VENUES[state.venue], habit = HABITS[state.cast.vocals.habit];
  state.deadStreakT = cost > 0 ? state.deadStreakT + dt : Math.max(0, state.deadStreakT - dt * 3);
  state.creditT = cost > 0 ? 0 : Math.max(0, state.creditT - dt);
  if (cost > 0) {
    const drain = Math.min(3.6, 2.7 * cost * (state.bigSection ? 1.25 : 1)) * venue.egoDrainScale * habit.drain * (state.songTime < 15 ? 0.65 : 1) * clamp(state.deadStreakT / 5, 0.1, 1);
    state.ego = clamp(state.ego - drain * dt, 0, 100);
  } else {
    state.ego = clamp(state.ego + (state.ego < REGAIN_TURN ? REGAIN[0] : REGAIN[1]) * habit.regain * dt, 0, 100);
  }
}

export function stepBoos(state: ShowState, cost: number, dt: number, events: SimEvent[]): void {
  const boo = state.stormedOff ? 1 : state.deadStreakT > 6 ? clamp(0.2 + cost * 0.45, 0, 1) : 0;
  state.booLevel = boo;
  if (boo > 0 && state.endingT === 0 && (state.booCooldown -= dt) <= 0) {
    state.booCooldown = 1.6 - boo * 0.7;
    events.push({ type: 'sfx', name: 'boo' }, { type: 'toast', text: pickOne(HECKLE, state.rng), boo: true, at: [(state.rng() - 0.5) * 9, 4.4] });
  }
  if ((state.stormedOff || (boo > 0 && state.ego < 45)) && (state.lobCooldown -= dt) <= 0 && state.tomatoes.length < 5) {
    state.lobCooldown = 0.8;
    const vox = state.band.vocals;
    state.tomatoes.push({ ax: (state.rng() - 0.5) * 7.5, az: 4.3, bx: vox.x + (state.rng() - 0.5) * 0.45, by: 1.05 + state.rng() * 0.5, bz: vox.z + 0.25, k: 0, hit: false });
  }
}

export function stepBlame(state: ShowState, dt: number, events: SimEvent[]): void {
  if (state.blameTimer > 0) state.blameTimer -= dt;
  if (state.pendingBlame && state.blameTimer <= 0 && !state.stormedOff) {
    const target = state.pendingBlame;
    state.pendingBlame = null;
    const stillBroken = target === 'power' ? state.strips.some((s) => s.tripped) : trackHealth(state, target) !== null;
    const say = (line: string) => events.push({ type: 'caption', text: `${state.cast.vocals.short}: \u201c${fill(line, state.cast)}\u201d`, secs: 3, aid: true });
    if (stillBroken) {
      state.blameTimer = 7;
      if (target === 'power') say(pickOne(BLAME.power, state.rng));
      else {
        const goat = state.settings.pointing ? scapegoat(state.gear, target, state.rng) : null;
        state.scapegoat = goat;
        state.scapegoatT = goat ? 2.6 : 0;
        say(pickOne(goat ? WRONG[goat] : state.settings.pointing ? BLAME[target] : BLAME_NOBODY, state.rng));
      }
    }
  }
  state.scapegoatT = Math.max(0, state.scapegoatT - dt);

  if (trackHealth(state, 'vocals') === 'cut' && Math.floor(state.t / 1.35) % 4 === 0) {
    const tap = Math.sin(state.t * 15);
    if (tap > 0.96 && !state.tapLatch) { state.tapLatch = true; events.push({ type: 'sfx', name: 'tap' }); }
    if (tap < 0.5) state.tapLatch = false;
  }
}

export function stepTomatoes(state: ShowState, dt: number, events: SimEvent[]): void {
  for (let i = state.tomatoes.length - 1; i >= 0; i--) {
    const tom = state.tomatoes[i]!;
    tom.k += dt * 1.25;
    if (tom.k >= 1 && !tom.hit) {
      tom.hit = true;
      state.tomatoesHit++;
      state.splatT = 0.7;
      events.push({ type: 'sfx', name: 'splat' }, { type: 'puff', x: tom.bx, y: tom.by, z: tom.bz + 0.1, color: 0xd8321e });
    }
    if (tom.k >= 1.6) state.tomatoes.splice(i, 1);
  }
}
