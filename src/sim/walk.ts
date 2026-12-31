// How the people on stage get about: the roadie by the player's hand, the band by its own feet. Pure.

import { currentAction, type ActionSpec } from './actions.ts';
import { HABITS } from './habits.ts';
import { setupAction } from './prep.ts';
import { KINDS, PLAYERS, type PlayerKind } from './roster.ts';
import {
  BOUNDS, clamp, CROUCH_SPEED, DISGUISE_STILL_S, onStageTonight, RISER, SLIPPER_SPEED, THROW_LANDS_S, WALK_SPEED, WING_OBSTACLES,
  type RoadieState, type ShowState, type SimEvent, type SimInput,
} from './types.ts';
import { VENUES } from './venues.ts';

function pushOut(r: RoadieState, cx: number, cz: number, radius: number): void {
  const dx = r.x - cx;
  const dz = r.z - cz;
  const d = Math.hypot(dx, dz) || 0.01;
  if (d < radius) {
    r.x = cx + (dx / d) * radius;
    r.z = cz + (dz / d) * radius;
  }
}

/** Out of the drum riser by the nearest side. Behind it there is just room for one. */
function pushOffRiser(r: RoadieState): void {
  if (Math.abs(r.x) >= RISER.x || r.z >= RISER.front || r.z <= RISER.back) return;
  const front = RISER.front - r.z, back = r.z - RISER.back, side = RISER.x - Math.abs(r.x);
  if (side <= front && side <= back) r.x = RISER.x * (r.x < 0 ? -1 : 1);
  else r.z = front < back ? RISER.front : RISER.back;
}

export function stepRoadie(state: ShowState, input: SimInput, dt: number, events: SimEvent[]): void {
  const r = state.roadie;
  const activePlay = (state.mode === 'setup' || state.mode === 'doors' || state.mode === 'show') && !state.watch;
  if (activePlay && state.throwT <= 0) {
    const mag = Math.min(1, Math.hypot(input.moveX, input.moveY));
    r.crouch = input.crouchDown;
    const action: ActionSpec | null = state.mode === 'setup' ? setupAction(state, events) : currentAction(state, events);
    let holding = false;
    if (action) {
      if (action.id !== state.holdKey) { state.holdKey = action.id; state.holdProgress = 0; state.usedHold = false; }
      if (action.hold > 0) {
        if (input.useDown && !state.usedHold) {
          state.holdProgress += dt;
          holding = true;
          if (state.holdProgress >= action.hold) { state.holdProgress = 0; state.usedHold = true; action.run(); }
        } else {
          state.holdProgress = Math.max(0, state.holdProgress - dt * 2);
        }
      } else if (input.usePressed) {
        action.run();
        state.usedHold = true;
      }
      state.prompt = { id: action.id, text: action.text, hold: action.hold, progress: action.hold > 0 ? state.holdProgress / action.hold : 0, warn: action.warn, quiet: action.quiet, needle: action.needle };
    } else {
      state.holdKey = '';
      state.holdProgress = 0;
      state.prompt = null;
    }
    if (!input.useDown) state.usedHold = false;

    const topSpeed = holding ? 0 : r.crouch ? (state.pocket === 'slippers' ? SLIPPER_SPEED : CROUCH_SPEED) : WALK_SPEED;
    const vx = input.moveX * topSpeed;
    const vz = -input.moveY * topSpeed;
    r.speed += (mag * topSpeed - r.speed) * Math.min(1, dt * 12);
    r.x = clamp(r.x + vx * dt, BOUNDS.minX, BOUNDS.maxX);
    r.z = clamp(r.z + vz * dt, BOUNDS.minZ, BOUNDS.maxZ);
    if (mag > 0.1 && topSpeed > 0) {
      const targetYaw = Math.atan2(vx, vz);
      r.yaw += Math.atan2(Math.sin(targetYaw - r.yaw), Math.cos(targetYaw - r.yaw)) * Math.min(1, dt * 13);
    } else if (holding && (action?.id.startsWith('fix:') || action?.id.startsWith('brace:') || action?.id.startsWith('tape:'))) {
      const g = state.gear[action.id.split(':')[1] as PlayerKind];
      r.yaw = Math.atan2(g.x - r.x, g.z - r.z);
    }

    for (const k of KINDS) { if (state.gear[k].placed) pushOut(r, state.gear[k].x, state.gear[k].z, k === 'vocals' ? 0.32 : 0.62); }
    pushOffRiser(r);
    for (const p of VENUES[state.venue].props) pushOut(r, p.x, p.z, p.r + 0.18);
    for (const k of PLAYERS) { if (onStageTonight(state, k) && state.mode !== 'setup') pushOut(r, state.band[k].x, state.band[k].z, 0.42); }
    for (const o of WING_OBSTACLES) pushOut(r, o.x, o.z, o.r);
    r.x = clamp(r.x, BOUNDS.minX, BOUNDS.maxX);
    r.z = clamp(r.z, BOUNDS.minZ, BOUNDS.maxZ);

    state.stillTimer = mag > 0.12 ? 0 : state.stillTimer + dt;
    const wasCased = r.cased;
    r.holding = holding;
    r.cased = r.crouch && !holding && state.stillTimer > DISGUISE_STILL_S;
    r.scared = state.seen > 55;
    if (r.cased && !wasCased) events.push({ type: 'sfx', name: 'case' });
    if (r.speed > 0.6 && (state.stepTimer -= dt * r.speed) <= 0) {
      state.stepTimer = 1.55;
      events.push({ type: 'sfx', name: 'step', quiet: r.crouch });
    }
  } else if (state.throwT > 0) {
    state.throwT = Math.max(0, state.throwT - dt);
    state.prompt = null;
    if (state.throwT > THROW_LANDS_S) { r.x += ((r.x < 0 ? -9.3 : 9.3) - r.x) * Math.min(1, dt * 3.2); r.yaw += dt * 14; }
    r.scared = true;
    r.cased = false;
    r.holding = false;
  } else {
    state.prompt = null;
  }
}

export function stepBandWalk(state: ShowState, dt: number): void {
  const roam = HABITS[state.cast.vocals.habit].roam;
  for (const k of PLAYERS) {
    const m = state.band[k];
    if (!onStageTonight(state, k)) continue;
    const stormWalk = k === 'vocals' && state.stormedOff;
    const tx = stormWalk ? 9.6 : m.hx + (k === 'vocals' && state.mode === 'show' ? roam * Math.sin(state.t * 0.33) : 0);
    const tz = stormWalk ? 0.4 : m.hz;
    const dx = tx - m.x;
    const dz = tz - m.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 0.08 && (state.mode === 'doors' || state.mode === 'show')) {
      const step = Math.min(dist, (k === 'vocals' && state.mode === 'show' && !stormWalk ? 1.0 : 2.9) * dt);
      m.x += (dx / dist) * step;
      m.z += (dz / dist) * step;
      if (dist > 0.35) m.yaw = Math.atan2(dx, dz);
    }
    m.there = !stormWalk && dist <= 0.35;
  }
}
