// The director of the live broadcast: who is in the picture while nobody has to steer. Cuts land on the bar, like at a real show.
// During a show it has one rule. As soon as the roadie moves, the player has their own camera back.

import * as THREE from 'three';
import { PLAYERS, type PlayerKind } from '../sim/roster.ts';
import type { ShowState } from '../sim/show.ts';
import { isTrackActive } from '../sim/song.ts';

type V3 = readonly [number, number, number];
/** One shot: from one place to another while looking from one thing to another. Lens in degrees for a wide and an upright screen. */
export interface Shot { from: V3; to: V3; look: V3; lookTo?: V3; lens: readonly [number, number]; secs: number }

/** Beats a shot is held in "Just watch": long enough to enjoy, shorter in a chorus. */
const HOLD = { big: 8, calm: 16 } as const;
/** Seconds the wide shot is kept for somebody who is choosing whose plug to pull. */
export const HANDS_ON_S = 7;
/** Faster than this counts as steering, in meters a second. */
const STEERS = 0.4;
/** The player gets the camera back this many seconds before the first note, to find a place to stand. */
const HANDOVER_S = 2.1;

/** Where somebody's mouth is, as x, y and z. */
export type Faces = (k: PlayerKind) => V3;

const CROWD: Shot = { from: [-1.8, 2.25, 11.4], to: [1.2, 2.35, 11.0], look: [0, 1.7, -1], lens: [38, 54], secs: 6 };
const CRANE: Shot = { from: [-3.2, 4.6, 8.8], to: [2.4, 2.2, 8.2], look: [0, 1.0, -1.2], lens: [42, 58], secs: 7 };
const WING: Shot = { from: [-5.2, 1.75, 2.4], to: [-4.2, 1.6, 3.1], look: [0.9, 1.3, -1], lens: [40, 56], secs: 6 };

/** Head and shoulders, from a little below, drifting past. side is which shoulder it starts at. */
export function faceShot([x, y, z]: V3, side: number, secs: number): Shot {
  return { from: [x + side * 0.95, y - 0.12, z + 2.15], to: [x + side * 0.55, y - 0.06, z + 1.8], look: [x, y - 0.1, z], lens: [32, 44], secs };
}
/** The front row begins here, and a camera behind it would film the back of a head. */
const PIT_Z = 3.05;
/** From down by the monitors, which makes anybody a star. The closer to the edge they stand, the wider the lens. */
export function heroShot([x, y, z]: V3, side: number, secs: number): Shot {
  const back = Math.min(3, PIT_Z - z), lens = 38 + (3 - back) * 9;
  return { from: [x + side * 1.25, 0.5, z + back], to: [x + side * 0.5, 0.75, z + back * 0.92], look: [x, y - 0.32, z], lens: [lens, lens + 14], secs };
}

/** Whoever the song is about right now. */
function lead(state: ShowState, block: number): PlayerKind {
  const playing = PLAYERS.filter((k) => state.gear[k].has && isTrackActive(state.song, k, state.songTime));
  if (state.section === 'Solo') return playing.find((k) => k === 'guitar' || k === 'other') ?? 'vocals';
  const others = playing.filter((k) => k !== 'vocals');
  return others[(block * 5) % Math.max(1, others.length)] ?? 'vocals';
}

export class Director {
  private key = '';
  private shot: Shot | null = null;
  private t = 0;
  private handsOnT = 0;
  private steered = false;
  private cutAt = -1;
  private block = 0;
  private who: PlayerKind = 'vocals';
  /** True on the frame a new shot begins. */
  cut = false;
  /** True while the picture belongs to the director. */
  get filming(): boolean { return this.shot !== null; }

  /** Picks the shot for now. Null means the usual camera. */
  private pick(state: ShowState, beat: number, dt: number, face: Faces): [string, Shot] | null {
    if (state.mode === 'doors' && !state.watch) {
      const k = state.lineOrder[state.lineIndex];
      if (!k || this.steered || state.walkOnT < HANDOVER_S) return null;
      // They are still walking to their places, so the camera goes along.
      return [`in ${k}`, k === 'vocals' ? heroShot(face(k), -1, 2) : faceShot(face(k), state.lineIndex % 2 ? 1 : -1, 2)];
    }
    if (state.mode !== 'show' || state.tutorial) return null;
    if (state.endingT > 0 && !state.banned) {
      if (state.stormedOff) return state.endingT > 2 ? ['off', heroShot(face('vocals'), 1, 2.6)] : ['gone', { from: [1.6, 1.5, 4.4], to: [1.0, 1.45, 3.4], look: [state.gear.vocals.x, 1.1, state.gear.vocals.z], lens: [34, 46], secs: 2 }];
      return state.endingT > 2.1 ? ['bow', heroShot(face('vocals'), -1, 2)] : ['end', { ...CRANE, from: [1.4, 2.0, 6.4], to: [0, 3.7, 10.8], secs: 2.2 }];
    }
    if (!state.watch) return null;
    this.handsOnT = state.watchPickT > 0 ? HANDS_ON_S : Math.max(0, this.handsOnT - dt);
    if (this.handsOnT > 0) return null;
    if (this.cutAt < 0 || beat < this.cutAt - HOLD.calm || beat >= this.cutAt) {
      this.block++;
      const hold = state.bigSection || state.section === 'Solo' ? HOLD.big : HOLD.calm;
      this.cutAt = (Math.floor(beat / hold) + 1) * hold;
      this.who = lead(state, this.block);
    }
    const side = this.block % 2 ? 1 : -1, secs = 7, name = `live ${this.block}`;
    if (state.section === 'Solo') return [name, side > 0 ? faceShot(face(this.who), 1, secs) : heroShot(face(this.who), -1, secs)];
    switch (this.block % 7) {
      case 1: return [name, CRANE];
      case 2: return [name, faceShot(face('vocals'), side, secs)];
      case 3: return [name, faceShot(face(this.who), side, secs)];
      case 4: return [name, CROWD];
      case 5: return [name, heroShot(face('vocals'), side, secs)];
      case 6: return [name, heroShot(face(this.who), side, secs)];
      default: return [name, WING];
    }
  }

  /** Puts the camera where the shot wants it and gives the lens, or null when the picture is not the director's. */
  sync(state: ShowState, beat: number, dt: number, face: Faces, wide: boolean, pos: THREE.Vector3, look: THREE.Vector3): number | null {
    if (state.mode !== 'doors') this.steered = false;
    else if (state.roadie.speed > STEERS || state.roadie.crouch) this.steered = true;
    if (!state.watch) { this.cutAt = -1; this.block = this.handsOnT = 0; }
    const next = this.pick(state, beat, dt, face);
    const key = next?.[0] ?? '';
    this.cut = key !== this.key;
    this.t = this.cut ? 0 : this.t + dt;
    this.key = key;
    this.shot = next?.[1] ?? null;
    if (!this.shot) return null;
    const { from, to, look: a, lookTo: b = a, lens, secs } = this.shot;
    const u = Math.min(1, this.t / secs), k = u * u * (3 - 2 * u);
    const mix = (p: V3, q: V3, i: 0 | 1 | 2) => p[i] + (q[i] - p[i]) * k;
    pos.set(mix(from, to, 0), mix(from, to, 1), mix(from, to, 2));
    look.set(mix(a, b, 0), mix(a, b, 1), mix(a, b, 2));
    return lens[wide ? 0 : 1];
  }
}
