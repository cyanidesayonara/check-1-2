// Musician performance animations: the singer's ego, flummoxed dead mic, wind cape and OTHER.

import * as THREE from 'three';
import { PLAYERS, type PlayerKind } from '../sim/roster.ts';
import { onStageTonight, trackHealth, type ShowState } from '../sim/show.ts';
import { isTrackActive } from '../sim/song.ts';
import { IN_FIST, NECK, STRUM, type Grip } from './hands.ts';
import { breath, groove, STAND } from './life.ts';
import type { Limb, PersonRig } from './rig.ts';

/** The mic, as the singer sees it: where to put a hand and a mouth. */
const spot = new THREE.Vector3();
/** Up the stand, in meters: a hand's grip just under the clip. */
const STAND_GRIP = 1.24;

/** A fist round something at a point. fingers says which way the hand reaches, palm which way it faces. */
function clasp(limb: Limb, x: number, y: number, z: number, fingers: readonly [number, number, number], palm: readonly [number, number, number], grip: Grip = 'fist'): void {
  limb.hand!.hold(grip);
  limb.palm.set(...palm).normalize();
  limb.aim = (limb.aim ?? new THREE.Vector3()).set(...fingers).normalize();
  const reach = grip === 'fist' ? IN_FIST : [0, 0, 0];
  limb.to.set(x, y, z).addScaledVector(limb.aim, -reach[1]!).addScaledVector(limb.palm, -reach[2]!);
}
const spread = (limb: Limb, x: number, y: number, z: number, palm: readonly [number, number, number], grip: Grip = 'open'): void => {
  limb.hand!.hold(grip);
  limb.palm.set(...palm).normalize();
  limb.to.set(x, y, z);
};

/** Holds the stand with the right hand, wherever the stand has leaned to. */
function holdStand(p: PersonRig, state: ShowState, height = STAND_GRIP): void {
  const g = state.gear.vocals;
  spot.set(g.x, 0.05 + Math.cos(g.micTilt) * height, g.z + Math.sin(g.micTilt) * height);
  p.root.updateMatrix();
  spot.applyMatrix4(p.root.matrix.clone().invert());
  clasp(p.arms[0], spot.x, spot.y, spot.z, [0.75, 0.15, 0.6], [0.6, 0, -0.8]);
}

/** What a singer thinks of a dead microphone, in four parts: taps it, looks inside, asks heaven, asks the crew. */
const BAFFLED = [{ down: 0.8, frown: 0.4 }, { up: 0.7, round: 0.5 }, { up: 1, frown: 0.8 }, { down: 1, squint: 0.5 }] as const;

function poseSinger(p: PersonRig, state: ShowState, t: number, beat: number, playingNow: boolean, micOk: boolean): void {
  const [R, L] = p.arms;
  if (state.splatT > 0) {
    p.arms.forEach((a) => spread(a, a.s * 0.22, 1.5, 0.3, [0, 0, 1]));
    p.lean = -0.35;
    p.head.rotation.set(-0.3, Math.sin(t * 30) * 0.3, 0);
    p.say(1);
    p.feel({ blink: 0.8, squint: 1, frown: 0.5 });
    return;
  }
  if (state.lookActiveT > 0) {
    // The body follows the eyes, the long way round and never through the back of the neck.
    p.yaw += Math.atan2(Math.sin(state.gaze.a - p.yaw), Math.cos(state.gaze.a - p.yaw)) * 0.3;
    p.yaw = Math.atan2(Math.sin(p.yaw), Math.cos(p.yaw));
    spread(R, -0.3, 1.02, -0.02, [1, 0, 0.2], 'fist');
    spread(L, 0.3, 1.2, 0.46, [0, 1, 0.2]);
    p.feel({ down: 1, frown: 0.7, squint: 0.4 });
    return;
  }
  if (state.creditT > 0) {
    const q = Math.min(1, state.creditT);
    p.arms.forEach((a) => spread(a, a.s * 0.5, 1.7 + Math.sin(t * 9) * 0.05, 0.05, [0, 0.3, 1]));
    p.lean = -0.22 * q;
    p.head.rotation.x = -0.35;
    p.say(0.45);
    p.feel({ smile: 1, up: 0.8 });
    return;
  }
  if (state.mode === 'show' && !micOk) {
    const act = Math.floor(t / 1.35) % 4;
    const u = (t / 1.35) % 1;
    p.feel(BAFFLED[act]!);
    if (act === 0) {
      const tap = Math.max(0, Math.sin(t * 15));
      spread(R, -0.05, 1.42 + tap * 0.1, 0.46, [0, -1, 0.2], 'keys');
      spread(L, 0.12, 1.2, 0.46, [-1, 0, 0], 'fist');
      p.head.rotation.x = 0.3;
    } else if (act === 1) {
      p.hip = 0.66;
      p.lean = 0.48;
      spread(R, -0.1, 1.1, 0.5, [1, 0, 0], 'fist');
      spread(L, 0.14, 1.05, 0.5, [-1, 0, 0], 'fist');
      p.head.rotation.set(-0.1, Math.sin(t * 3) * 0.4, 0.34);
    } else if (act === 2) {
      p.arms.forEach((a) => spread(a, a.s * 0.5, 1.05 + Math.sin(u * Math.PI) * 0.22, 0.24, [0, 1, 0.25]));
      p.head.rotation.set(0, Math.sin(t * 6) * 0.35, 0.2);
    } else {
      spread(R, -0.3, 0.98, 0.05, [1, 0, 0.2], 'fist');
      spread(L, 0.56, 1.35, 0.14, [0, 0.4, 1], 'point');
      p.head.rotation.y = 1.0;
      p.say(Math.abs(Math.sin(t * 13)));
    }
    return;
  }
  if (state.scapegoatT > 0 && state.scapegoat && state.settings.pointing) {
    const target = state.band[state.scapegoat];
    const aim = Math.atan2(target.x - state.band.vocals.x, target.z - state.band.vocals.z);
    p.yaw += Math.atan2(Math.sin(aim - p.yaw), Math.cos(aim - p.yaw)) * 0.32;
    spread(R, -0.3, 1.0, 0.02, [1, 0, 0.2], 'fist');
    spread(L, 0.08, 1.42, 0.66, [-0.3, -1, 0], 'point');
    p.lean = 0.14;
    p.say(0.2 + Math.abs(Math.sin(t * 15)) * 0.8);
    p.feel({ down: 1, frown: 0.6, squint: 0.5 });
    return;
  }
  const singing = state.mode === 'title' || (playingNow && micOk && !state.stormedOff);
  const droopFrac = Math.min(1, state.gear.vocals.micTilt / 0.68);
  // Two rhythms at once: a mouth that opens like a clock is a puppet's.
  p.say(singing ? 0.12 + Math.abs(Math.sin(t * 6.1)) * 0.55 + Math.max(0, Math.sin(t * 2.3)) * 0.33 : 0);
  // High notes lift the brows and shut the eyes.
  const high = singing ? Math.max(0, Math.sin(t * 1.15)) ** 3 : 0;
  p.feel(singing ? { smile: 0.4, up: high, blink: high * 0.75, squint: 0.3 } : { smile: 0.25 });
  p.head.rotation.x -= 0.1;
  holdStand(p, state);
  if (state.mode === 'show' && droopFrac > 0.08) {
    p.hip = STAND - droopFrac * 0.22;
    p.lean = 0.42 * droopFrac;
    p.head.rotation.x = 0.22 * droopFrac;
    spread(L, 0.28, 1.18 - droopFrac * 0.16, 0.34, [-0.4, 0.8, 0.3]);
  } else if (state.bigSection || state.mode !== 'show') {
    spread(L, 0.5, 1.66 + Math.sin(beat * Math.PI) * 0.09, 0.14, [0, 0.35, 1]);
    p.lean = 0.02;
    p.twist = -0.1;
  } else {
    spread(L, 0.36, 1.16 + Math.sin(t * 1.7) * 0.12, 0.34, [-0.5, 0.75, 0.35], Math.sin(t * 0.9) > 0 ? 'open' : 'rest');
    p.lean = 0.05;
  }
}

/** During a show the band mimes on through a dead track, so only ears can tell. The singer cannot mime a dead microphone. */
export function looksHealthy(state: ShowState, k: PlayerKind): boolean {
  return trackHealth(state, k) !== 'cut' || (!state.settings.desk && !state.watch && state.mode === 'show' && k !== 'vocals');
}

function poseOther(p: PersonRig, kind: ShowState['otherActive'], t: number, beat: number, playingNow: boolean, healthy: boolean): void {
  const [R, L] = p.arms;
  const sway = playingNow ? Math.sin(beat * 1.5708) : 0;
  if (!healthy && !playingNow) {
    p.arms.forEach((a) => a.to.set(a.s * 0.26, 0.8, 0.12));
    p.head.rotation.x = 0.16;
    return;
  }
  if (kind === 'accordion' && p.accordionParts) {
    const open = 0.2 + (healthy ? 0.05 + sway * 0.05 : 0.03);
    p.accordionParts.a.position.x = -open;
    p.accordionParts.b.position.x = open;
    p.accordionParts.bel.scale.x = open / 0.19;
    clasp(R, -open - 0.1, 1.09, 0.4, [0.35, -0.55, 0.75], [1, 0, -0.4], 'keys');
    clasp(L, open + 0.1, 1.07, 0.3, [-0.1, -0.4, 0.9], [-1, 0, 0], 'keys');
  } else if (kind === 'harmonica') {
    for (const a of p.arms) clasp(a, a.s * 0.085, 1.6 + sway * 0.02, 0.24, [-a.s * 0.75, 0.6, 0.25], [-a.s * 0.4, 0, -1], 'rest');
  } else if (kind === 'theremin') {
    spread(R, -0.36, 1.18 + sway * 0.06, 0.38, [0, -1, 0], 'rest');
    spread(L, 0.36 + Math.sin(t * 7) * 0.025 * (playingNow ? 1 : 0), 1.32 + sway * 0.12, 0.36, [-1, 0, 0], 'keys');
  } else {
    clasp(R, -0.2, 1.02 + (playingNow ? Math.max(0, Math.sin(beat * 12.57)) * 0.04 : 0), 0.4, [0.55, -0.45, -0.1], [0, -0.1, -1], 'keys');
    clasp(L, 0.45, 1.16, 0.26, [0, 0.1, 1], [-0.28, 0.95, 0]);
  }
}

/** Both hands on the guitar: the right over the pickups, the left walking up and down the neck. */
function playAxe(rig: PersonRig, axe: THREE.Object3D, beat: number, playing: boolean, loud: number): void {
  rig.body.updateMatrix();
  axe.updateMatrix();
  const toRoot = rig.body.matrix.clone().multiply(axe.matrix);
  const turn = (x: number, y: number, z: number): [number, number, number] => { const v = new THREE.Vector3(x, y, z).transformDirection(toRoot); return [v.x, v.y, v.z]; };
  const [R, L] = rig.arms;
  const stroke = playing ? Math.sin(beat * 12.57) * 0.045 * loud : 0;
  spot.set(STRUM, 0.012 - stroke, 0.085).applyMatrix4(toRoot);
  clasp(R, spot.x, spot.y, spot.z, turn(0.72, -0.66, -0.22), turn(-0.1, -0.2, -1), 'fist');
  // Changes of chord come every other beat, with a little slide between them.
  const step = Math.floor(beat / 2);
  const where = 0.5 + 0.5 * Math.sin(step * 2.4);
  spot.set(NECK[0] + (NECK[1] - NECK[0]) * where, 0, 0.026).applyMatrix4(toRoot);
  clasp(L, spot.x, spot.y, spot.z, turn(0, -0.25, 1), turn(0, 1, 0.25));
}

/** From the wrist to the bead of a drumstick. */
const STICK = 0.4;
/** Where a drummer aims, from the stool: hi-hat, snare, the floor tom and the big cymbal. */
const HIT = { hat: [-0.86, 0.97, 0.72], snare: [-0.5, 0.74, 0.62], tom: [0.7, 0.72, 0.56], ride: [0.84, 1.42, 0.92] } as const;

function hit(limb: Limb, at: readonly [number, number, number], lift: number, scale: number): void {
  const [x, y, z] = [at[0] / scale, at[1] / scale, at[2] / scale];
  const from = spot.set(limb.s * 0.24, 1.0, 0.05).sub(new THREE.Vector3(x, y, z)).normalize();
  from.y = Math.max(from.y, 0.18);
  limb.hand!.hold('fist');
  limb.palm.set(0, -1, 0);
  limb.to.set(x + from.x * STICK, y + from.y * STICK * 0.8 + lift * 0.12, z + from.z * STICK);
  limb.aim = (limb.aim ?? new THREE.Vector3()).set(x, y + lift * 0.32, z).sub(limb.to).normalize();
}

/** A singer stands closer to the mic than the spot on the floor where the show keeps them, or no hand would reach it. */
const TO_THE_MIC = 0.27;

/** A singer who acts something out stands still for it, and one who looks for you must be easy to read. */
const busy = (k: PlayerKind, s: ShowState): boolean =>
  k === 'vocals' && (s.lookActiveT > 0 || s.warnedLook || s.splatT > 0 || s.scapegoatT > 0 || s.creditT > 0 || looksHealthy(s, k) === false);

export function animateBand(
  bandRigs: Record<PlayerKind, PersonRig>,
  state: ShowState,
  dt: number,
  beat: number,
  windSpeed: number,
): void {
  const posed = state.mode === 'title' || state.mode === 'review';
  const live = state.mode === 'show' || posed;
  const t = state.t;

  const singerRig = bandRigs.vocals;
  for (const h of singerRig.hairs) {
    h.group.rotation.z = Math.sin(h.a) * (0.25 + windSpeed * 0.85) + Math.sin(t * 9 + h.a * 3) * 0.11 * (0.3 + windSpeed);
    h.group.rotation.x = 0.25 + windSpeed * (0.9 + Math.sin(t * 13 + h.a * 5) * 0.18);
  }
  if (singerRig.cape && singerRig.capeRest) {
    const pos = singerRig.cape.geometry.attributes.position!;
    const rest = singerRig.capeRest;
    for (let i = 0; i < pos.count; i++) {
      const y = 0.56 - (rest[i * 3 + 1] ?? 0);
      const rx = rest[i * 3] ?? 0;
      pos.array[i * 3 + 2] = (rest[i * 3 + 2] ?? 0) - y * (0.12 + windSpeed * 0.82) + Math.sin(t * (5 + windSpeed * 6) + y * 4 + rx * 3) * 0.05 * y * (1 + windSpeed * 2);
    }
    pos.needsUpdate = true;
    singerRig.cape.geometry.computeVertexNormals();
  }

  for (const [who, k] of PLAYERS.entries()) {
    const rig = bandRigs[k];
    const simM = state.band[k];
    const has = onStageTonight(state, k);
    rig.root.visible = has;
    if (!has) continue;

    const px = posed ? simM.hx : simM.x;
    const pz = posed ? simM.hz : simM.z;
    const moving = !posed && !simM.there;
    const onRiser = k === 'drums' && pz < -2.9 && Math.abs(px) < 1.75;
    rig.closer += ((k === 'vocals' && !moving ? TO_THE_MIC : 0) - rig.closer) * Math.min(1, dt * 4);
    rig.root.position.set(px, onRiser ? 0.4 : 0, pz + rig.closer);
    rig.relax();
    rig.twist = 0;

    const healthy = posed || looksHealthy(state, k);
    const playingNow = state.mode === 'show' ? isTrackActive(state.song, k, state.songTime) : posed;
    const bob = Math.abs(Math.sin(beat * Math.PI)) * 0.052;

    if (moving) {
      rig.yaw = simM.yaw;
      rig.walk(dt, 2.7);
      rig.arms.forEach((a, i) => a.to.set(a.s * 0.36, 0.76, Math.sin(rig.phase + i * Math.PI) * 0.15));
      rig.pose(dt);
      continue;
    }

    rig.stand(beat * Math.PI, 0);
    rig.hip = (k === 'drums' ? 0.66 : STAND) - (live && healthy && k !== 'other' ? bob : 0);
    const homeYaw = k === 'guitar' ? -0.24 : k === 'bass' ? 0.2 : k === 'piano' ? 0.12 : k === 'other' ? -0.16 : 0;
    rig.yaw += (homeYaw - rig.yaw) * Math.min(1, dt * 7);
    if (k === 'drums') rig.legs.forEach((l) => l.to.set(l.s * 0.3, 0, 0.42));
    rig.head.rotation.set(live && healthy ? Math.sin(beat * Math.PI * 2) * 0.13 : 0, 0, 0);
    rig.lean = breath(t, who);
    rig.say(0);
    rig.feel(live && healthy && playingNow ? { smile: 0.35 + bob * 6, squint: 0.2 } : { smile: 0.12 });

    if (k === 'other' && rig.otherAxes) {
      for (const [inst, grp] of Object.entries(rig.otherAxes)) grp.visible = inst === state.otherActive;
      rig.head.rotation.set(0.06, 0, 0);
      poseOther(rig, state.otherActive, t, beat, live && playingNow, healthy);
    } else if (k === 'vocals') {
      poseSinger(rig, state, t, beat, playingNow, healthy);
      // The first sign: the head goes round before the rest does.
      if (live && state.warnedLook) rig.head.rotation.y = 0.95 * (state.gaze.heardSide || 1);
    } else if (live && !healthy) {
      rig.arms.forEach((a) => spread(a, a.s * 0.48, 1.0 + Math.sin(t * 5) * 0.05, 0.27, [0, 1, 0.2]));
      rig.head.rotation.set(0.1, Math.sin(t * 2.4) * 0.65, 0.12);
      rig.say(0.25);
      rig.feel({ up: 1, frown: 0.5 });
    } else if (rig.axe) {
      const strumming = state.bigSection || state.section === 'Solo' ? 1 : 0.6;
      rig.lean += state.section === 'Solo' && k === 'guitar' ? -0.24 : 0.04;
      playAxe(rig, rig.axe, beat, playingNow, strumming);
    } else if (k === 'piano') {
      const sc = rig.root.scale.x || 1;
      rig.arms.forEach((a, i) => {
        const press = playingNow ? Math.max(0, Math.sin(beat * 6.28 + i * 3)) : 0;
        a.hand!.hold('keys');
        a.palm.set(0, -1, 0.1);
        a.aim = (a.aim ?? new THREE.Vector3()).set(-a.s * 0.1, 0.12 - press * 0.25, 1).normalize();
        a.to.set((a.s * 0.24 + Math.sin(beat * 1.57) * 0.12) / sc, (1.13 + press * 0.05) / sc, 0.61 / sc);
      });
    } else {
      const sc = rig.root.scale.x || 1;
      const swing = (f: number, off: number) => (playingNow ? Math.max(0, Math.sin(beat * f + off)) : 0.25) * (state.bigSection ? 1.5 : 1);
      hit(rig.arms[0], beat % 2 > 1.5 ? HIT.snare : HIT.hat, swing(12.57, 0), sc);
      hit(rig.arms[1], state.bigSection ? HIT.ride : HIT.tom, swing(6.28, 1), sc);
    }
    if (k !== 'drums' && !busy(k, state)) groove(rig, who, beat, t, live && healthy && playingNow ? (state.bigSection ? 1.3 : 0.9) : 0);
    else if (k === 'drums' && live && playingNow) {
      rig.twist = Math.sin(beat * Math.PI) * 0.14;
      rig.head.rotation.z = Math.sin(beat * Math.PI) * 0.1;
    }
    rig.pose(dt);
  }
}
