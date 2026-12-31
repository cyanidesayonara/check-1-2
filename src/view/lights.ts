// The lighting desk: what every lamp, beam and cloud of haze does in each part of the song.

import * as THREE from 'three';
import { PLAYERS, type PlayerKind } from '../sim/roster.ts';
import { trackHealth, type ShowState } from '../sim/show.ts';
import type { IntroVisuals } from './intro.ts';
import type { BuiltStage } from './stage.ts';
import { RIM } from './surface.ts';
import { VENUE_LOOKS } from './venues.ts';

const SECTION_LOOK: Record<string, readonly [number, number, number]> = {
  Intro: [0x7a3cff, 0xff2f6e, 0.72], Verse: [0xff2f6e, 0x3a4dff, 0.62], Build: [0xffffff, 0xff2f6e, 0.82],
  Chorus: [0xffa01e, 0xff2f6e, 1.0], Solo: [0x2a7bff, 0x20d6d0, 0.88], Break: [0xff3322, 0xff5a2a, 0.72],
  End: [0xffa01e, 0xffffff, 1.0], Start: [0x7a3cff, 0x3a4dff, 0.65], 'Big bit': [0xffa01e, 0xff2f6e, 1.0], 'Quiet bit': [0x3a4dff, 0xff2f6e, 0.6],
};
const STEM_TINT: Record<PlayerKind, number> = {
  vocals: 0xffe2a8, drums: 0xff5a2a, bass: 0x3a5cff, guitar: 0xff2f6e, piano: 0x20d6d0, other: 0x9a4cff,
};
// Set by eye against pictures of every venue: pale skin keeps its color in the brightest chorus.
const KEY_POWER = 105;
const MOVER_POWER = 95;
const RIM_POWER = 0.85;
const WHITE = new THREE.Color(0xffffff);
/** How far the lamps go down while the singer looks, and the light on people and walls. The pools must still show where not to stand. */
const HUSH = 0.42;
const HUSH_ROOM = 0.55;

export class Lights {
  /** The two colors and the strength of the lamps right now, for whatever hangs in the air. */
  readonly near = new THREE.Color();
  readonly other = new THREE.Color();
  power = 0;
  private readonly spot = new THREE.Vector3();
  private readonly stemGlow: Record<PlayerKind, number> = { vocals: 0, drums: 0, bass: 0, guitar: 0, piano: 0, other: 0 };

  constructor(private readonly stage: BuiltStage) {}

  /** dread is how much the singer has the room in their eyes. Everything but the look goes down for it. */
  sync(
    state: ShowState,
    dt: number,
    pulse: number,
    beat: number,
    meterOf: (k: PlayerKind) => number,
    dread: number,
    introVis?: IntroVisuals,
  ): void {
    const [sec1, sec2, powerBase] = SECTION_LOOK[state.section] ?? SECTION_LOOK.Verse!;
    const vLook = VENUE_LOOKS[state.venue];
    const c1 = state.section === 'Verse' && vLook.c1Override ? vLook.c1Override : sec1;
    const c2 = state.section === 'Verse' && vLook.c2Override ? vLook.c2Override : sec2;
    const isSetup = state.mode === 'setup';
    const dark = introVis ? introVis.darkFactor : state.blackout ? 0.03 : 1;
    const hush = 1 - dread * HUSH;
    const power = (isSetup ? 0.22 : state.mode === 'doors' ? 0.38 : 1) * dark * powerBase * hush;
    this.near.setHex(c1);
    this.other.setHex(c2);
    const introDark = Boolean(introVis && !introVis.bandVisible);
    this.power = introDark ? 0 : power;

    const baseHemi = isSetup ? 1.25 : state.mode === 'doors' ? 0.95 : state.venue === 'festival' ? 0.62 : 0.52;
    this.stage.hemi.intensity = introVis ? 0.025 + introVis.revealProgress * (baseHemi - 0.025) : baseHemi * (1 - dread * HUSH_ROOM);
    this.stage.backdropMat.color.setHex(introDark ? 0x0c0a12 : c2).multiplyScalar(introDark ? 1 : (0.52 + pulse * 0.48) * dark * (1 - dread * 0.72) + 0.04);
    this.stage.crowdRim.color.setHex(introDark ? 0xd9c2a0 : c1);
    this.stage.crowdRim.intensity = introDark ? 0.14 : (0.55 + pulse * 0.4) * dark;
    RIM.value.setHex(introDark ? 0xffe2ac : c1).lerp(WHITE, 0.25).multiplyScalar(introDark ? 0.35 : RIM_POWER * (0.7 + pulse * 0.3) * Math.max(dark, 0.25) * hush);
    for (const wl of this.stage.wingLights) wl.intensity = introVis ? introVis.revealProgress * 15 : 15;

    if (introDark) {
      this.stage.keyLight.target.position.set(-0.2, 1.38, 1.42);
      this.stage.keyLight.intensity = 10;
    } else {
      const starKind: PlayerKind = state.section === 'Solo' && state.gear.guitar.has ? 'guitar' : 'vocals';
      const star = state.band[starKind];
      this.stage.keyLight.target.position.lerp(this.spot.set(star.x, 1.15, star.z), Math.min(1, dt * 4.5));
      this.stage.keyLight.intensity = (state.blackout ? 6 : KEY_POWER) * (1 - dread * HUSH_ROOM);
    }

    this.stage.movers.forEach((m, idx) => {
      if (introDark) {
        if (idx === 0) {
          m.beam.aim(-0.22, 0, 1.44, 0.62, 0xffe2ac, false, 0.72);
          m.light.angle = 0.22;
          m.light.penumbra = 0.72;
          m.light.target.position.set(-0.22, 0.85, 1.44);
          m.light.color.setHex(0xffe6ba);
          m.light.intensity = 165;
        } else {
          m.beam.aim(m.beam.from.x, 0, m.beam.from.z, 0);
          m.light.intensity = 0;
        }
        return;
      }
      m.light.angle = 0.48;
      m.light.penumbra = 0.65;
      const pool = state.pools[idx];
      if (!pool) {
        m.beam.aim(m.beam.from.x, 0, m.beam.from.z, 0);
        m.light.intensity = 0;
        return;
      }
      const k = Math.min(1, dt * 6);
      m.x += (pool.x - m.x) * k;
      m.z += (pool.z - m.z) * k;
      const col = idx % 2 === 1 ? c2 : c1;
      const danger = state.mode === 'show' && !state.watch && state.inPool && Math.hypot(m.x - state.roadie.x, m.z - state.roadie.z) < pool.r + 0.25;
      m.beam.aim(m.x, 0, m.z, power * 0.96, col, danger, pool.r);
      m.light.target.position.set(m.x, 0, m.z);
      m.light.color.setHex(danger ? 0xff4422 : col).lerp(WHITE, 0.42);
      m.light.intensity = MOVER_POWER * power;
    });

    if (introDark) {
      for (const par of this.stage.pars) par.aim(par.from.x, 0, -1.3, 0);
    } else if (state.watch) {
      const ordered = PLAYERS.filter((k) => state.gear[k].has).sort((a, b) => state.band[a].hx - state.band[b].hx);
      for (const k of ordered) {
        const v = trackHealth(state, k) === 'cut' ? 0 : meterOf(k);
        this.stemGlow[k] = Math.max(v, this.stemGlow[k] * 0.86);
      }
      this.stage.pars.forEach((par, idx) => {
        const k = ordered[idx];
        if (!k) { par.aim(par.from.x, 0, -1.3, 0); return; }
        const m = state.band[k];
        par.aim(m.x, 0, m.z, Math.min(1, power * 1.8) * (0.06 + this.stemGlow[k] * 1.1), STEM_TINT[k]);
      });
    } else {
      this.stage.pars.forEach((par, idx) => {
        const lvl = state.bigSection ? 0.58 + pulse * 0.55 : state.section === 'Build' ? (Math.floor(beat) % 2 === idx % 2 ? pulse : 0.08) : 0.34 + pulse * 0.22;
        const aimX = par.from.x * (state.bigSection ? 1.12 + Math.sin(beat * 0.39 + idx) * 0.22 : 1);
        par.aim(aimX, 0, -1.25, power * lvl * 0.62, idx % 2 ? c1 : c2);
      });
    }

    this.stage.haze.forEach((cloud, idx) => {
      cloud.position.x = -8.5 + ((idx * 1.85 + state.t * 0.14) % 17);
      cloud.material.color.setHex(introDark ? 0xd8c8a8 : idx % 2 ? c1 : c2);
      cloud.material.opacity = introDark ? 0.042 : 0.082 * power * (0.72 + pulse * 0.38) + 0.008;
    });
  }
}
