// Being unseen. Two pairs of eyes: the singer, who turns around and sweeps a gaze over the stage, and the crowd, who only sees what is lit.
// One rule for both: if something stands between you and the eyes, they do not see you. Pure and seeded.

import { HABITS } from './habits.ts';
import { fill, GEAR, pickOne, PLAYERS } from './roster.ts';
import {
  clamp, PASSES, SANDWICH_S, STAGE_EDGE_X, THROWN_EGO, type ShowState, type SimEvent,
} from './types.ts';
import { VENUES } from './venues.ts';
import { BANNED, SANDWICH, THROWN } from './words.ts';

/** Seconds between the first grunt and the turn. Enough to stop, or to take two steps to something solid. */
export const WARN_S = 1.05;
/** A singer who senses things gives this share of it. Never nothing: that would be luck. */
const WARN_LEAST = 0.38;
/** Seconds the body needs to come around before the eyes are on the stage. */
const TURN_S = 0.32;
/** The gaze goes from over one shoulder to over the other. Angles are from straight at the crowd. */
const SWEEP_FROM = 1.15;
const SWEEP_S = 2.5;
const SWEEP = (Math.PI * 2 - SWEEP_FROM * 2) / SWEEP_S;
/** Half the width of the gaze, and how long it hangs on somebody it has found. */
export const GAZE_HALF = 0.42;
const STARE_S = 1.5;
/** How fast each gets you caught, in hundredths a second. */
const LIT = 36;
const GAZED = 72;
/** A crouching shape is harder to make out. */
const LOW = 0.5;
const COOL_ON_STAGE = 13;
const COOL_OFF_STAGE = 26;
/** Running this close behind the singer is heard. Sneaking never is. */
const HEARD_M = 3.1;
const HEARD_RATE = 1.1;

export interface Cover {
  x: number;
  z: number;
  r: number;
  /** Low things hide only somebody who crouches. */
  low?: boolean;
  name: string;
}

/** Everything solid between the wings. The band counts: they would stand in anyone's way. */
export function covers(state: ShowState): Cover[] {
  const out: Cover[] = [...VENUES[state.venue].props];
  for (const x of [-1.05, 0, 1.05]) out.push({ x, z: -3.25, r: 0.78, name: 'the drums' });
  for (const k of ['guitar', 'bass', 'drums', 'piano', 'other', 'wind'] as const) {
    if (!state.gear[k].has) continue;
    const amp = k === 'guitar' || k === 'bass';
    out.push({ x: state.gear[k].x, z: state.gear[k].z, r: amp ? 0.52 : 0.42, low: !amp, name: k === 'drums' ? 'a box' : k === 'other' ? 'the mystery case' : amp ? 'the amp' : GEAR[k].the });
  }
  for (const k of PLAYERS) {
    if (k === 'vocals' || k === 'drums' || !state.band[k].there || !state.gear[k].has) continue;
    out.push({ x: state.band[k].x, z: state.band[k].z, r: 0.24 * (state.cast[k].look.wide ?? 1), name: state.cast[k].short });
  }
  return out;
}

/** What hides somebody at (x, z) from eyes at (ex, ez), or null when nothing does. */
export function coverFrom(list: readonly Cover[], ex: number, ez: number, x: number, z: number, crouched: boolean): Cover | null {
  const dx = x - ex, dz = z - ez, len = Math.hypot(dx, dz);
  if (len < 0.5) return null;
  for (const c of list) {
    if (c.low && !crouched) continue;
    const along = ((c.x - ex) * dx + (c.z - ez) * dz) / len;
    // Between the two, and not right in front of the eyes.
    if (along < 0.35 || along > len - 0.05) continue;
    if (Math.abs((c.x - ex) * dz - (c.z - ez) * dx) / len < c.r) return c;
  }
  return null;
}

/** From the singer to the roadie, as an angle from straight at the crowd, going the same way round as the gaze. */
const angleTo = (state: ShowState) => Math.atan2(state.roadie.x - state.band.vocals.x, state.roadie.z - state.band.vocals.z);
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

export const onStage = (state: ShowState) => Math.abs(state.roadie.x) < STAGE_EDGE_X;

/** When the singer turns around, where the eyes go, and what makes it sooner. */
export function stepLook(state: ShowState, broken: boolean, dt: number, events: SimEvent[]): void {
  const venue = VENUES[state.venue], habit = HABITS[state.cast.vocals.habit], v = state.band.vocals, r = state.roadie, g = state.gaze;
  const who = state.cast.vocals.short;
  if (state.lookActiveT > 0) {
    if (state.tutorial) return;
    g.t += dt;
    if (g.t < TURN_S) return;
    const caught = g.sees && g.stareT < STARE_S;
    if (caught) { g.stareT += dt; g.a += clamp(wrap(angleTo(state) - g.a), -2.6 * dt, 2.6 * dt); return; }
    g.a = wrap(g.a + g.dir * SWEEP * (1 / habit.lookLasts) * dt);
    state.lookActiveT = Math.max(0, state.lookActiveT - dt);
    if (state.lookActiveT <= 0) endLook(state, events);
    return;
  }
  const near = Math.hypot(r.x - v.x, r.z - v.z);
  const heard = onStage(state) && !r.crouch && r.speed > 2 && near < HEARD_M ? HEARD_RATE * (1 - near / HEARD_M) : 0;
  state.lookT -= dt * ((broken ? 1.5 : 1) + heard);
  if (heard > 0) g.heardSide = Math.sign(r.x - v.x) || 1;
  const warn = Math.max(WARN_LEAST, WARN_S * habit.warn);
  if (state.lookT <= warn && !state.warnedLook) {
    state.warnedLook = true;
    state.lookT = warn;
    events.push({ type: 'sfx', name: 'turn' }, { type: 'toast', text: `${who} is turning around`, bad: true, at: [v.x, v.z] }, { type: 'bump', strong: 0, weak: 0.6, ms: 200 });
  }
  if (state.lookT <= 0) {
    // Whoever is heard is looked for on that side first.
    g.dir = g.heardSide || (state.rng() < 0.5 ? -1 : 1);
    g.heardSide = 0;
    g.a = g.dir * SWEEP_FROM;
    g.t = 0;
    g.stareT = 0;
    g.sees = false;
    g.fooled = null;
    state.lookActiveT = SWEEP_S * habit.lookLasts;
    state.lookT = (venue.lookMinS + state.rng() * venue.lookSpanS) * habit.lookEvery;
    state.warnedLook = false;
  }
}

/** A look that went right over you is worth telling about. */
function endLook(state: ShowState, events: SimEvent[]): void {
  const g = state.gaze;
  g.sees = false;
  if (!g.fooled) return;
  state.fooledCount++;
  const lines = g.fooled === 'case' ? ['Just a flight case', 'Nice case', 'That case again'] : [`Saw only ${g.fooled}`];
  events.push({ type: 'toast', text: lines[state.fooledCount % lines.length]!, at: [state.roadie.x, state.roadie.z] });
  g.fooled = null;
}

/** Is the gaze on this spot right now. */
export function gazeOn(state: ShowState): boolean {
  if (state.lookActiveT <= 0 || (!state.tutorial && state.gaze.t < TURN_S)) return false;
  return Math.abs(wrap(angleTo(state) - state.gaze.a)) < GAZE_HALF;
}

/** Who sees the roadie, what hides them, and how close they are to flying off the stage. */
export function stepSeen(state: ShowState, dt: number, events: SimEvent[]): void {
  const venue = VENUES[state.venue], r = state.roadie, v = state.band.vocals;
  const there = onStage(state), dark = state.blackout, list = there ? covers(state) : [];
  const low = r.crouch;
  const fromSinger = there ? coverFrom(list, v.x, v.z, r.x, r.z, low) : null;
  const fromCrowd = there ? coverFrom(list, r.x, 3.4, r.x, r.z, low) : null;
  const flying = state.throwT > 0;
  state.inPool = there && !dark && !flying && state.pools.some((p) => Math.hypot(p.x - r.x, p.z - r.z) < p.r);
  const lit = state.inPool && !r.cased && !fromCrowd;
  const gazed = there && !flying && gazeOn(state);
  const found = gazed && !dark && !r.cased && !fromSinger;
  state.gaze.sees = found;
  if (gazed && !dark && !found) state.gaze.fooled = r.cased ? 'case' : fromSinger!.name;
  else if (found) state.gaze.fooled = null;
  state.cover = !there ? 'wings' : flying ? 'air' : r.cased ? 'case' : found ? 'seen' : lit ? 'lit' : fromSinger ? fromSinger.name : dark ? 'dark' : 'open';

  // Rain and hoods: nobody sees well in either.
  const rate = venue.seenRate * (state.reunion ? 1.15 : 1) * (low ? LOW : 1) * (1 - 0.35 * state.rain);
  const exposure = ((lit ? LIT : 0) + (found ? GAZED : 0)) * rate;
  state.seen = clamp(state.seen + (exposure > 0 ? exposure : there ? -COOL_ON_STAGE : -COOL_OFF_STAGE) * dt, 0, 100);
  if (state.seen >= 100 && state.endingT === 0 && !flying) throwOut(state, events);
}

function throwOut(state: ShowState, events: SimEvent[]): void {
  const r = state.roadie, say = (text: string, secs: number) => events.push({ type: 'caption', text, secs });
  const singer = (line: string) => `${state.cast.vocals.short}: \u201c${fill(line, state.cast)}\u201d`;
  state.seen = 0;
  state.gaze.sees = false;
  if (state.sandwich) {
    state.sandwich = false;
    state.lookActiveT = 0;
    state.lookT = Math.max(state.lookT, SANDWICH_S);
    events.push({ type: 'sfx', name: 'cheer' }, { type: 'toast', text: 'The sandwich is gone' });
    say(singer(SANDWICH), 3.8);
    return;
  }
  state.thrownCount++;
  state.passes = Math.max(0, state.passes - 1);
  state.throwT = 3.2;
  state.lookActiveT = 0;
  state.ego = clamp(state.ego + (THROWN_EGO[Math.min(state.thrownCount, THROWN_EGO.length) - 1] ?? 0), 0, 100);
  if (r.carryingPlug) {
    const g = state.gear[r.carryingPlug];
    g.plug = 'floor';
    g.px = clamp(r.x, -5.5, 5.5);
    g.pz = r.z;
    r.carryingPlug = null;
  }
  events.push({ type: 'sfx', name: 'boo' }, { type: 'bump', strong: 1, weak: 1, ms: 650 });
  if (state.passes === 0) {
    state.banned = true;
    state.endingT = 4.4;
    say(BANNED, 5);
  } else say(singer(pickOne(THROWN, state.rng)), 3.8);
}

/** Passes at the start of a night. On the reunion tour they only printed two. */
export const passesFor = (reunion: boolean) => PASSES - (reunion ? 1 : 0);

