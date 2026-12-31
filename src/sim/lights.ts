// Where the beams are, the follow-spot and its bored operator, the dark before a chorus and the dark you make yourself, and the rain.
// Pure and seeded.

import { HABITS } from './habits.ts';
import { nextMoment, sectionAt } from './song.ts';
import { clamp, STAGE_EDGE_X, type LightPool, type ShowState, type SimEvent } from './types.ts';
import { VENUES } from './venues.ts';
import { fill, pickOne } from './roster.ts';
import { RAIN } from './words.ts';

/** Meters a second the follow-spot moves, slower than a run and faster than sneaking. */
const SPOT_SPEED = 2.5;
/** Seconds without anything moving before its operator goes back to the singer. */
const SPOT_BORED_S = 1.3;
/** Anything slower than this does not catch the eye. */
const SPOT_SEES_SPEED = 2.2;
/** Seconds a shower takes to begin and to stop, and how long before it the sky says so. */
const RAIN_FADE_S = 2.5;
const RAIN_WARN_S = 4;
/** A beam covers this much of a wandering singer's way behind them. */
const OWN_BEAM_R = 1.2;

function sweeps(t: number, big: boolean, sec: string, speed: number): readonly (readonly [number, number])[] {
  const sp = (big ? 1.5 : sec === 'Break' ? 0.4 : 0.8) * speed;
  return [
    [-2.9 + Math.sin(t * 0.62 * sp) * 2.7, -0.9 + Math.cos(t * 0.47 * sp) * 1.6],
    [Math.sin(t * 0.5 * sp + 2) * 3.8, 0.9 + Math.cos(t * 0.71 * sp) * 0.9],
    [2.9 + Math.sin(t * 0.55 * sp + 4) * 2.7, -0.9 + Math.sin(t * 0.43 * sp + 1) * 1.6],
    [Math.cos(t * 0.48 * sp + 0.7) * 4.5, -1.8 + Math.sin(t * 0.52 * sp) * 1.3],
    [Math.sin(t * 0.67 * sp + 3.1) * 4.9, 0.15 + Math.cos(t * 0.58 * sp + 1.4) * 1.45],
  ];
}

function stepFollowSpot(state: ShowState, dt: number): void {
  const s = state.spot, r = state.roadie, v = state.band.vocals;
  const moving = state.mode === 'show' && !state.watch && state.throwT <= 0 && Math.abs(r.x) < STAGE_EDGE_X && r.speed > SPOT_SEES_SPEED && !state.blackout;
  if (moving) { s.boredT = 0; s.x2 = r.x; s.z2 = r.z; } else s.boredT += dt;
  const [tx, tz] = s.boredT < SPOT_BORED_S ? [s.x2, s.z2] : [v.x, v.z];
  const dx = tx - s.x, dz = tz - s.z, d = Math.hypot(dx, dz);
  if (d > 0.02) { const step = Math.min(d, SPOT_SPEED * dt); s.x += (dx / d) * step; s.z += (dz / d) * step; }
}

/** Two quick beams would be a wall, so the follow-spot and the singer's own beam take the place of one. */
export function stepLights(state: ShowState, dt: number): void {
  const venue = VENUES[state.venue], habit = HABITS[state.cast.vocals.habit], show = state.mode === 'show';
  const sec = show ? sectionAt(state.song, state.songTime) : 'Verse';
  const moment = show ? nextMoment(state.song, state.songTime) : null;
  state.section = sec;
  state.bigSection = /Chorus|Big/.test(sec);
  state.darkT = Math.max(0, state.darkT - dt);
  const wait = moment ? moment.t - state.songTime : 99;
  state.blackout = show && ((wait < venue.blackoutLeadS * habit.dark && wait > 0.04) || state.darkT > 0);
  const r = venue.poolRadius * habit.beams;
  const t = show ? state.songTime : state.t;
  const pools: LightPool[] = sweeps(t, state.bigSection, sec, venue.poolSpeed).slice(0, venue.moverCount).map(([x, z]) => ({ x, z, r }));
  if (habit.ownBeam && show) pools[0] = { x: state.band.vocals.x, z: state.band.vocals.z - 0.55, r: OWN_BEAM_R };
  if (venue.followSpot && show) {
    stepFollowSpot(state, dt);
    pools[pools.length - 1] = { x: state.spot.x, z: state.spot.z, r: r * 0.9 };
  }
  state.pools = pools;
}

/** Seconds until the next shower begins, or null when none is left. */
export function nextShower(state: ShowState): number | null {
  const waits = VENUES[state.venue].showers.map((s) => s.from * state.song.len - state.songTime).filter((w) => w > 0);
  return waits.length ? Math.min(...waits) : null;
}

export function stepRain(state: ShowState, events: SimEvent[]): void {
  let rain = 0;
  VENUES[state.venue].showers.forEach((s, i) => {
    const at = state.songTime - s.from * state.song.len;
    if (at > -RAIN_WARN_S && at < 0 && state.rainSaid <= i * 2) {
      state.rainSaid = i * 2 + 1;
      events.push({ type: 'sfx', name: 'thunder' }, { type: 'toast', text: 'Rain is coming', bad: true });
    }
    if (at > 1.5 && at < 4 && state.rainSaid === i * 2 + 1) {
      state.rainSaid = i * 2 + 2;
      events.push({ type: 'caption', text: `${state.cast.vocals.short}: \u201c${fill(pickOne(RAIN, state.rng), state.cast)}\u201d`, secs: 3, aid: true });
    }
    rain = Math.max(rain, clamp(Math.min(at, s.secs - at) / RAIN_FADE_S, 0, 1));
  });
  state.rain = state.mode === 'show' ? rain : 0;
}

