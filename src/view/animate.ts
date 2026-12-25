// Musician performance animations: the singer's ego, flummoxed dead mic, wind cape and OTHER.

import { PLAYERS, type PlayerKind } from '../sim/roster.ts';
import { onStageTonight, trackHealth, type ShowState } from '../sim/show.ts';
import { isTrackActive } from '../sim/song.ts';
import type { PersonRig } from './person.ts';

function poseSinger(p: PersonRig, state: ShowState, t: number, beat: number, playingNow: boolean, micOk: boolean): void {
  const [L, R] = p.arms;
  if (state.splatT > 0) {
    p.arms.forEach((a) => a.to.set(a.s * 0.22, 1.5, 0.3));
    p.lean = -0.35;
    p.head.rotation.set(-0.3, Math.sin(t * 30) * 0.3, 0);
    p.mouth.scale.y = 4.5;
    return;
  }
  if (state.lookActiveT > 0) {
    p.yaw = Math.PI * 0.94 * (state.roadie.x < state.band.vocals.x ? -1 : 1);
    L.to.set(-0.34, 0.92, -0.04);
    R.to.set(0.3, 1.2, 0.5);
    return;
  }
  if (state.creditT > 0) {
    const q = Math.min(1, state.creditT);
    p.arms.forEach((a) => a.to.set(a.s * 0.52, 1.72 + Math.sin(t * 9) * 0.05, 0.05));
    p.lean = -0.22 * q;
    p.head.rotation.x = -0.35;
    p.mouth.scale.set(2, 2.5, 1);
    return;
  }
  if (state.mode === 'show' && !micOk) {
    const act = Math.floor(t / 1.35) % 4;
    const u = (t / 1.35) % 1;
    if (act === 0) {
      const tap = Math.max(0, Math.sin(t * 15));
      L.to.set(-0.05, 1.42 + tap * 0.1, 0.5);
      R.to.set(0.12, 1.2, 0.5);
      p.head.rotation.x = 0.3;
    } else if (act === 1) {
      p.hip = 0.6;
      p.lean = 0.48;
      L.to.set(-0.1, 1.1, 0.55);
      R.to.set(0.14, 1.05, 0.55);
      p.head.rotation.set(-0.1, Math.sin(t * 3) * 0.4, 0.34);
    } else if (act === 2) {
      p.arms.forEach((a) => a.to.set(a.s * 0.55, 1.02 + Math.sin(u * Math.PI) * 0.22, 0.2));
      p.head.rotation.set(0, Math.sin(t * 6) * 0.35, 0.2);
    } else {
      L.to.set(-0.3, 0.9, 0.05);
      R.to.set(0.62, 1.35, 0.12);
      p.head.rotation.y = 1.0;
      p.mouth.scale.y = 1 + Math.abs(Math.sin(t * 13)) * 4.5;
    }
    return;
  }
  if (state.scapegoatT > 0 && state.scapegoat && state.settings.pointing) {
    const target = state.band[state.scapegoat];
    const aim = Math.atan2(target.x - state.band.vocals.x, target.z - state.band.vocals.z);
    p.yaw += Math.atan2(Math.sin(aim - p.yaw), Math.cos(aim - p.yaw)) * 0.32;
    L.to.set(-0.3, 0.95, 0);
    R.to.set(0.08, 1.42, 0.72);
    p.lean = 0.14;
    p.mouth.scale.set(1.4, 1.5 + Math.abs(Math.sin(t * 15)) * 3.8, 1);
    return;
  }
  const singing = state.mode === 'title' || (playingNow && micOk && !state.stormedOff);
  const droopFrac = Math.min(1, state.gear.vocals.micTilt / 0.68);
  p.mouth.scale.set(1.1, singing ? 1.5 + Math.abs(Math.sin(t * 13)) * 3.4 : 1, 1);
  if (state.mode === 'show' && droopFrac > 0.08) {
    p.hip = 0.87 - droopFrac * 0.22;
    p.lean = 0.42 * droopFrac;
    p.head.rotation.x = 0.22 * droopFrac;
    L.to.set(-0.08, 1.3 - droopFrac * 0.32, 0.42 + droopFrac * 0.16);
    R.to.set(0.28, 1.18 - droopFrac * 0.16, 0.34);
  } else if (state.bigSection || state.mode !== 'show') {
    L.to.set(-0.08, 1.33, 0.36);
    R.to.set(0.52, 1.62 + Math.sin(beat * Math.PI) * 0.09, 0.12);
    p.lean = -0.12;
  } else {
    L.to.set(-0.09, 1.3, 0.38);
    R.to.set(0.3, 1.12 + Math.sin(t * 1.7) * 0.12, 0.36);
  }
}

/** During a show the band mimes on through a dead track, so only ears can tell. The singer cannot mime a dead microphone. */
export function looksHealthy(state: ShowState, k: PlayerKind): boolean {
  return trackHealth(state, k) !== 'cut' || (!state.settings.desk && !state.watch && state.mode === 'show' && k !== 'vocals');
}

function poseOther(p: PersonRig, kind: ShowState['otherActive'], t: number, beat: number, playingNow: boolean, healthy: boolean): void {
  const [L, R] = p.arms;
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
    L.to.set(-open - 0.12, 1.07, 0.36);
    R.to.set(open + 0.12, 1.07, 0.36);
  } else if (kind === 'harmonica') {
    p.arms.forEach((a) => a.to.set(a.s * 0.09, 1.63 + sway * 0.02, 0.27));
  } else if (kind === 'theremin') {
    L.to.set(-0.34, 1.16 + sway * 0.06, 0.42);
    R.to.set(0.36 + Math.sin(t * 7) * 0.025 * (playingNow ? 1 : 0), 1.32 + sway * 0.12, 0.36);
  } else {
    L.to.set(-0.18, 1.0 + (playingNow ? Math.max(0, Math.sin(beat * 12.57)) * 0.05 : 0), 0.36);
    R.to.set(0.46, 1.16, 0.34);
  }
}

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
      const y = 0.525 - (rest[i * 3 + 1] ?? 0);
      const rx = rest[i * 3] ?? 0;
      pos.array[i * 3 + 2] = -y * (0.12 + windSpeed * 0.82) + Math.sin(t * (5 + windSpeed * 6) + y * 4 + rx * 3) * 0.05 * y * (1 + windSpeed * 2);
    }
    pos.needsUpdate = true;
  }

  for (const k of PLAYERS) {
    const rig = bandRigs[k];
    const simM = state.band[k];
    const has = onStageTonight(state, k);
    rig.root.visible = has;
    if (!has) continue;

    const px = posed ? simM.hx : simM.x;
    const pz = posed ? simM.hz : simM.z;
    const moving = !posed && !simM.there;
    const onRiser = k === 'drums' && pz < -2.9 && Math.abs(px) < 1.75;
    rig.root.position.set(px, onRiser ? 0.4 : 0, pz);

    const healthy = posed || looksHealthy(state, k);
    const playingNow = state.mode === 'show' ? isTrackActive(state.song, k, state.songTime) : posed;
    const bob = Math.abs(Math.sin(beat * Math.PI)) * 0.052;

    if (moving) {
      rig.yaw = simM.yaw;
      rig.walk(dt, 2.7);
      rig.arms.forEach((a, i) => a.to.set(a.s * 0.32, 0.72, Math.sin(rig.phase + i * Math.PI) * 0.15));
      rig.pose(dt);
      continue;
    }

    rig.stand(beat * Math.PI, 0);
    rig.hip = (k === 'drums' ? 0.66 : 0.87) - (live && healthy && k !== 'other' ? bob : 0);
    const homeYaw = k === 'guitar' ? -0.24 : k === 'bass' ? 0.2 : k === 'piano' ? 0.12 : k === 'other' ? -0.16 : 0;
    rig.yaw += (homeYaw - rig.yaw) * Math.min(1, dt * 7);
    if (k === 'drums') rig.legs.forEach((l) => l.to.set(l.s * 0.3, 0, 0.42));
    rig.head.rotation.set(live && healthy ? Math.sin(beat * Math.PI * 2) * 0.13 : 0, 0, 0);
    rig.lean = 0;
    rig.mouth.scale.set(1, 1, 1);

    if (k === 'other' && rig.otherAxes) {
      for (const [inst, grp] of Object.entries(rig.otherAxes)) grp.visible = inst === state.otherActive;
      rig.head.rotation.set(0.06, 0, 0);
      poseOther(rig, state.otherActive, t, beat, live && playingNow, healthy);
    } else if (k === 'vocals') {
      poseSinger(rig, state, t, beat, playingNow, healthy);
    } else if (live && !healthy) {
      rig.arms.forEach((a) => a.to.set(a.s * 0.5, 0.98 + Math.sin(t * 5) * 0.05, 0.25));
      rig.head.rotation.set(0.1, Math.sin(t * 2.4) * 0.65, 0.12);
    } else if (k === 'guitar' || k === 'bass') {
      const strumming = state.bigSection || state.section === 'Solo' ? 1 : 0.6;
      rig.arms[0].to.set(-0.26, 0.99 + Math.sin(beat * 12.57) * 0.06 * strumming * (playingNow ? 1 : 0), 0.36);
      rig.arms[1].to.set(k === 'bass' ? 0.5 : 0.43, 1.14 + Math.sin(beat * 1.57) * 0.03, 0.36);
      rig.lean = state.section === 'Solo' && k === 'guitar' ? -0.3 : 0.06;
    } else if (k === 'piano') {
      const sc = rig.root.scale.x || 1;
      rig.arms.forEach((a, i) => a.to.set(a.s * 0.24 + Math.sin(beat * 1.57) * 0.12, (1.08 + (playingNow ? Math.max(0, Math.sin(beat * 6.28 + i * 3)) * 0.09 : 0)) / sc, 0.6));
    } else {
      rig.arms.forEach((a, i) => a.to.set(i ? -0.12 : -0.05 + a.s * 0.28, 1.02 + Math.max(0, Math.sin(beat * (i ? 12.57 : 6.28) + i)) * (state.bigSection ? 0.4 : 0.26), 0.36));
    }
    rig.pose(dt);
  }
}
