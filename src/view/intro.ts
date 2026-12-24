// Live 3D mic-check intro director: dark-stage extreme close-up, double tap, gruff "Check... one, two.",
// tiny PA squeak, lights slamming on, and dolly zoom-out to the title screen.

import * as THREE from 'three';
import type { RoadieState, SfxName } from '../sim/types.ts';

export type IntroPhase = 'wait' | 'play' | 'done';

/** Total duration of the live 3D mic-check reveal in seconds. */
export const INTRO_LEN_S = 3.65;
/** Timestamp when stage lights slam on and the camera begins pulling back to the full club. */
export const INTRO_REVEAL_S = 2.3;

export interface IntroState {
  phase: IntroPhase;
  t: number;
  droopGag: boolean;
  tapped: boolean;
  spoke: boolean;
  squeaked: boolean;
  revealed: boolean;
  plays: number;
}

export interface IntroHooks {
  sfx: (name: SfxName) => void;
  puff: (x: number, y: number, z: number, color?: number) => void;
  bump: (strong: number, weak: number, ms: number) => void;
  subtitle: (text: string) => void;
}

export function createIntroState(startWaiting: boolean): IntroState {
  return {
    phase: startWaiting ? 'wait' : 'done',
    t: 0,
    droopGag: false,
    tapped: false,
    spoke: false,
    squeaked: false,
    revealed: false,
    plays: 0,
  };
}

export function triggerIntro(intro: IntroState, forceDroop?: boolean): void {
  intro.phase = 'play';
  intro.t = 0;
  intro.plays++;
  intro.droopGag = forceDroop ?? (intro.plays > 1 && intro.plays % 2 === 0);
  intro.tapped = false;
  intro.spoke = false;
  intro.squeaked = false;
  intro.revealed = false;
}

export function resetIntroToWait(intro: IntroState): void {
  intro.phase = 'wait';
  intro.t = 0;
  intro.tapped = false;
  intro.spoke = false;
  intro.squeaked = false;
  intro.revealed = false;
}

export function skipIntro(intro: IntroState): void {
  intro.phase = 'done';
  intro.t = INTRO_LEN_S;
}

export function stepIntro(intro: IntroState, dt: number, hooks: IntroHooks): boolean {
  if (intro.phase !== 'play') return false;
  intro.t += dt;

  if (!intro.tapped && intro.t >= 0.06) {
    intro.tapped = true;
    hooks.sfx('tap');
    hooks.puff(0, 1.58, 1.59, 0xd8d0c4);
    hooks.bump(0.35, 0.25, 90);
    hooks.subtitle('*tap, tap*');
  }
  if (!intro.spoke && intro.t >= 0.42) {
    intro.spoke = true;
    hooks.sfx('roadieCheck');
    hooks.subtitle('Roadie: \u201cCheck\u2026 one, two.\u201d');
  }
  if (!intro.squeaked && intro.t >= 2.02) {
    intro.squeaked = true;
    hooks.sfx('squeak');
    hooks.bump(0.2, 0.55, 130);
    hooks.subtitle('');
  }
  if (!intro.revealed && intro.t >= INTRO_REVEAL_S) {
    intro.revealed = true;
    hooks.sfx('plug');
    hooks.bump(0.85, 0.4, 160);
  }
  if (intro.t >= INTRO_LEN_S) {
    intro.phase = 'done';
    hooks.subtitle('');
    return true;
  }
  return false;
}

const smooth = (x: number) => {
  const c = Math.max(0, Math.min(1, x));
  return c * c * (3 - 2 * c);
};

export interface IntroVisuals {
  darkFactor: number;
  revealProgress: number;
  micTilt: number;
  roadieVisible: boolean;
  roadiePose: RoadieState;
  bandVisible: boolean;
}

export function sampleIntroVisuals(intro: IntroState, nowT: number): IntroVisuals {
  const t = intro.phase === 'wait' ? 0 : intro.t;
  const revealed = intro.phase === 'play' && t >= INTRO_REVEAL_S;
  const revealProgress = revealed ? smooth((t - INTRO_REVEAL_S) / (INTRO_LEN_S - INTRO_REVEAL_S)) : 0;

  let micTilt = 0;
  if (intro.phase === 'play') {
    if (t >= 0.06 && t < 0.36) {
      micTilt = Math.sin(((t - 0.06) / 0.3) * Math.PI * 2) * 0.055;
    } else if (intro.droopGag && t >= 1.1 && t < 2.1) {
      micTilt = t < 1.85 ? smooth((t - 1.1) / 0.45) * 0.46 : (1 - smooth((t - 1.85) / 0.25)) * 0.46;
    }
  }

  const scurrying = intro.phase === 'play' && t >= 2.05;
  const scurryP = scurrying ? smooth((t - 2.05) / 0.95) : 0;
  const rx = -0.18 - scurryP * 6.8;
  const rz = 1.06 - scurryP * 0.7;
  const hunch = intro.droopGag && t >= 1.2 && t < 1.95;

  return {
    darkFactor: revealed ? 0.14 + revealProgress * 0.86 : 0.05,
    revealProgress,
    micTilt,
    roadieVisible: intro.phase === 'wait' || scurryP < 0.96,
    bandVisible: revealed,
    roadiePose: {
      x: rx,
      z: rz,
      yaw: scurrying ? -Math.PI / 2 : 0.42 + Math.sin(nowT * 1.1) * 0.04,
      speed: scurrying ? 4.8 : 0,
      crouch: scurrying || hunch,
      cased: false,
      holding: intro.phase === 'play' && t >= 0.04 && t < 0.36,
      carryingPlug: null,
      scared: intro.phase === 'play' && t >= 2.0 && t < 2.6,
    },
  };
}

export function applyIntroCamera(
  intro: IntroState,
  nowT: number,
  wide: boolean,
  camPos: THREE.Vector3,
  camLook: THREE.Vector3,
  endPos: THREE.Vector3,
  endLook: THREE.Vector3,
): number {
  const drift = Math.sin(nowT * 0.75) * 0.035;
  const closePos = new THREE.Vector3(1.16 + drift, 1.54, wide ? 2.48 : 2.85);
  const closeLook = new THREE.Vector3(-0.22, 1.36, 1.38);

  if (intro.phase === 'wait' || intro.t < INTRO_REVEAL_S) {
    const lean = intro.phase === 'play' && intro.t >= 0.42 && intro.t < 2.02 ? smooth((intro.t - 0.42) / 0.35) * 0.16 : 0;
    camPos.copy(closePos);
    camPos.x -= lean * 0.55;
    camPos.z -= lean * 0.65;
    camLook.copy(closeLook);
    return wide ? 34 : 44;
  }

  const p = smooth((intro.t - INTRO_REVEAL_S) / (INTRO_LEN_S - INTRO_REVEAL_S));
  camPos.lerpVectors(closePos, endPos, p);
  camLook.lerpVectors(closeLook, endLook, p);
  const closeFov = wide ? 34 : 44;
  const endFov = wide ? 41 : 56;
  return closeFov + (endFov - closeFov) * p;
}
