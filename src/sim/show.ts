// The per-frame show step: roadie stealth, walk-on line check, faults by ear, ego, boos and tomatoes.
// Pure and deterministic from its seed: no browser, no clock, no three.js (tools/check.mjs).

import { currentAction, finishShow, toggleWatchPlug } from './actions.ts';
import { BLAME, BLAME_NOBODY, FAULT_COST, FOUND_LABEL, HECKLE, nextFault, scapegoat, WRONG } from './ears.ts';
import { beginWalkOn, setupAction, stepSmallTalk } from './prep.ts';
import { fill, GEAR, KINDS, pickOne, PLAYERS, STRIP_CAPACITY, type PlayerKind } from './roster.ts';
import { isTrackActive, nextMoment, sectionAt } from './song.ts';
import { clearCheckedFine, stepDeskHints, stepTutorial } from './tutorial.ts';
import {
  BOUNDS, clamp, CROUCH_SPEED, DISGUISE_STILL_S, END_GRACE_S,
  onStageTonight, SINGER_LOOK_S, SINGER_WARN_S, STAGE_EDGE_X, THROW_LANDS_S, trackHealth, WALK_SPEED, WING_OBSTACLES,
  type LightPool, type RoadieState, type ShowState, type SimEvent, type SimInput,
} from './types.ts';
import { VENUES, type VenueSpec } from './venues.ts';

export * from './types.ts';
export * from './venues.ts';
export { SETUP_DURATION_S, TAPE_ROLL } from './prep.ts';
export { tutorialBanner, tutorialOver } from './tutorial.ts';
export { finishShow, toggleWatchPlug } from './actions.ts';
export { createShow, cycleOtherPick, rerollBand, resetStage, setSong, setVenue, skipSetup, startGig, startTutorial } from './setup.ts';

function computeLightPools(t: number, big: boolean, sec: string, venue: VenueSpec): LightPool[] {
  const sp = (big ? 1.5 : sec === 'Break' ? 0.4 : 0.8) * venue.poolSpeed;
  const r = venue.poolRadius;
  const all: LightPool[] = [
    { x: -2.9 + Math.sin(t * 0.62 * sp) * 2.7, z: -0.9 + Math.cos(t * 0.47 * sp) * 1.6, r },
    { x: Math.sin(t * 0.5 * sp + 2) * 3.8, z: 0.9 + Math.cos(t * 0.71 * sp) * 0.9, r },
    { x: 2.9 + Math.sin(t * 0.55 * sp + 4) * 2.7, z: -0.9 + Math.sin(t * 0.43 * sp + 1) * 1.6, r },
    { x: Math.cos(t * 0.48 * sp + 0.7) * 4.5, z: -1.8 + Math.sin(t * 0.52 * sp) * 1.3, r },
    { x: Math.sin(t * 0.67 * sp + 3.1) * 4.9, z: 0.15 + Math.cos(t * 0.58 * sp + 1.4) * 1.45, r },
  ];
  return all.slice(0, venue.moverCount);
}

function pushOut(r: RoadieState, cx: number, cz: number, radius: number): void {
  const dx = r.x - cx;
  const dz = r.z - cz;
  const d = Math.hypot(dx, dz) || 0.01;
  if (d < radius) {
    r.x = cx + (dx / d) * radius;
    r.z = cz + (dz / d) * radius;
  }
}

export function stepShow(state: ShowState, input: SimInput, dt: number): SimEvent[] {
  const events: SimEvent[] = [];
  const venue = VENUES[state.venue];
  state.t += dt;
  state.shake = Math.max(0, state.shake - dt * 2);
  state.splatT = Math.max(0, state.splatT - dt);

  if (state.mode === 'show') {
    state.songTime = input.audioTime != null ? Math.max(state.songTime, input.audioTime) : state.songTime + dt;
  }

  const sec = state.mode === 'show' ? sectionAt(state.song, state.songTime) : 'Verse';
  const moment = state.mode === 'show' ? nextMoment(state.song, state.songTime) : null;
  state.section = sec;
  state.bigSection = /Chorus|Big/.test(sec);
  state.blackout = state.mode === 'show' && !!moment && moment.t - state.songTime < venue.blackoutLeadS && moment.t - state.songTime > 0.04;
  state.pools = computeLightPools(state.mode === 'show' ? state.songTime : state.t, state.bigSection, sec, venue);

  if (state.watch && state.mode === 'show') {
    state.watchPickT = Math.max(0, state.watchPickT - dt);
    const dir = input.moveX > 0.5 ? 1 : input.moveX < -0.5 ? -1 : 0;
    const onStage = PLAYERS.filter((k) => state.gear[k].has).sort((a, b) => state.band[a].hx - state.band[b].hx);
    if (dir !== 0 && dir !== state.watchStickLatch && onStage.length > 0) {
      const cur = state.watchPick ? onStage.indexOf(state.watchPick) : -1;
      const nextIdx = cur < 0 ? (dir > 0 ? 0 : onStage.length - 1) : (cur + dir + onStage.length) % onStage.length;
      state.watchPick = onStage[nextIdx] ?? null;
      state.watchPickT = 4;
    }
    state.watchStickLatch = dir;
    if (input.usePressed && state.watchPick) events.push(...toggleWatchPlug(state, state.watchPick));
  }

  const r = state.roadie;
  const activePlay = (state.mode === 'setup' || state.mode === 'doors' || state.mode === 'show') && !state.watch;
  if (activePlay && state.throwT <= 0) {
    const mag = Math.min(1, Math.hypot(input.moveX, input.moveY));
    r.crouch = input.crouchDown;
    const action = state.mode === 'setup' ? setupAction(state, events) : currentAction(state, events);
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
      state.prompt = { id: action.id, text: action.text, hold: action.hold, progress: action.hold > 0 ? state.holdProgress / action.hold : 0, warn: action.warn, quiet: action.quiet };
    } else {
      state.holdKey = '';
      state.holdProgress = 0;
      state.prompt = null;
    }
    if (!input.useDown) state.usedHold = false;

    const topSpeed = holding ? 0 : r.crouch ? CROUCH_SPEED : WALK_SPEED;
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
    if (Math.abs(r.x) < 2.0 && r.z < -2.45) {
      if (r.z > -2.85) r.z = -2.45;
      else r.x = 2.0 * (r.x < 0 ? -1 : 1);
    }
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

  if (state.mode === 'setup') {
    stepSmallTalk(state, dt, events);
    state.setupT = Math.max(0, state.setupT - dt);
    if (state.setupT <= 0) events.push(...beginWalkOn(state));
    return events;
  }

  for (const k of PLAYERS) {
    const m = state.band[k];
    if (!onStageTonight(state, k)) continue;
    const stormWalk = k === 'vocals' && state.stormedOff;
    const tx = stormWalk ? 9.6 : m.hx + (k === 'vocals' && state.mode === 'show' ? Math.sin(state.t * 0.33) * 0.32 : 0);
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

  if (state.mode === 'doors') {
    const beatS = 60 / clamp(state.song.bpm, 60, 180);
    const idx = Math.floor((state.walkOnTotal - state.walkOnT - 0.7) / 1.15);
    if (idx > state.lineIndex && idx < state.lineOrder.length) {
      state.lineIndex = idx;
      const k = state.lineOrder[idx]!;
      events.push({ type: 'sfx', name: k === 'vocals' ? 'onetwo' : 'clip', track: k });
      const intro = k === 'vocals' ? 'Check. One, two.' : k === 'other' ? 'OTHER' : `${state.cast[k].name}, ${GEAR[k].short.toLowerCase()}`;
      events.push({ type: 'caption', text: intro, secs: 1.15, lyric: true });
    }
    if (state.stickCount > 0 && state.walkOnT - dt < state.stickCount * beatS) {
      state.stickCount--;
      if (state.gear.drums.has) events.push({ type: 'sfx', name: 'sticks' });
    }
    state.walkOnT -= dt;
    if (state.walkOnT <= 0) {
      state.mode = 'show';
      state.songTime = 0;
      events.push({ type: 'caption', text: `${state.cast.band.name}! ${state.settings.desk ? 'Stay in the dark.' : 'Stay in the dark and listen.'}`, secs: 3.8 });
    }
    return events;
  }

  if (state.mode !== 'show') return events;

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

  let ill: PlayerKind | null = null;
  let deadNow = 0;
  for (const k of PLAYERS) {
    const how = trackHealth(state, k);
    if (how) {
      ill = k;
      if (!state.watch && isTrackActive(state.song, k, state.songTime)) {
        const cost = FAULT_COST[how];
        state.deadSeconds[k] += dt * cost;
        deadNow += cost * GEAR[k].weight * (sec === 'Solo' && k === 'guitar' ? 1.7 : 1);
      }
    }
  }

  if (state.tutorial) {
    stepTutorial(state, dt, events);
  } else if (!state.watch) {
    if (!ill && !state.stormedOff && state.endingT === 0 && state.songTime >= state.dueFaultT && state.songTime < state.song.len - END_GRACE_S) {
      const picked = nextFault({ gear: state.gear, playing: (k, t) => isTrackActive(state.song, k, t), t: state.songTime, past: state.pastFaults, rng: state.rng, beginnerStage: state.venue === 'cellar' });
      if (!picked) {
        state.dueFaultT = state.songTime + 1;
      } else {
        const g = state.gear[picked.kind];
        g.fault = picked.sound;
        g.diagnosed = false;
        g.fixHits = 0;
        clearCheckedFine(state);
        state.pastFaults.push({ ...picked, t: state.songTime });
        state.badT = 0;
        state.hinted = false;
        state.deepHinted = false;
        state.wrongStreak = 0;
        state.pendingBlame = picked.kind;
        state.blameTimer = Math.min(state.blameTimer, 2.4);
        ill = picked.kind;
        if (picked.sound === 'cut') events.push({ type: 'sfx', name: 'pop' });
        events.push({ type: 'bump', strong: 0.6, weak: 0.4, ms: 200 });
        if (state.settings.desk) events.push({ type: 'spark', x: g.x, y: 1.1, z: g.z + 0.3 }, { type: 'toast', text: FOUND_LABEL[picked.sound], bad: true, at: [g.x, g.z] });
      }
    }

    const voxGear = state.gear.vocals;
    const bracingVox = state.roadie.holding && state.holdKey === 'brace:vocals';
    const targetTilt = voxGear.fault === 'droop' ? (bracingVox ? 0.68 * (1 - clamp(state.prompt?.progress ?? 0, 0, 1)) : 0.68) : 0;
    voxGear.micTilt += (targetTilt - voxGear.micTilt) * Math.min(1, dt * 4.5);

    state.badT = ill ? state.badT + dt : 0;
    stepDeskHints(state, ill, events);

    state.deadStreakT = deadNow > 0 ? state.deadStreakT + dt : Math.max(0, state.deadStreakT - dt * 3);
    state.creditT = deadNow > 0 ? 0 : Math.max(0, state.creditT - dt);
    if (deadNow > 0) {
      const drain = Math.min(3.6, 2.7 * deadNow * (state.bigSection ? 1.25 : 1)) * venue.egoDrainScale * (state.songTime < 15 ? 0.65 : 1) * clamp(state.deadStreakT / 5, 0.1, 1);
      state.ego = clamp(state.ego - drain * dt, 0, 100);
    } else {
      state.ego = clamp(state.ego + (state.ego < 70 ? 1.45 : 0.5) * dt, 0, 100);
    }

    const boo = state.stormedOff ? 1 : state.deadStreakT > 6 ? clamp(0.2 + deadNow * 0.45, 0, 1) : 0;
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

    if (state.blameTimer > 0) state.blameTimer -= dt;
    if (state.pendingBlame && state.blameTimer <= 0 && !state.stormedOff) {
      const target = state.pendingBlame;
      state.pendingBlame = null;
      const stillBroken = target === 'power' ? state.strips.some((s) => s.tripped) : trackHealth(state, target) !== null;
      if (stillBroken) {
        state.blameTimer = 7;
        if (target === 'power') {
          events.push({ type: 'caption', text: `${state.cast.vocals.short}: \u201c${fill(pickOne(BLAME.power, state.rng), state.cast)}\u201d`, secs: 3, aid: true });
        } else {
          const goat = state.settings.pointing ? scapegoat(state.gear, target, state.rng) : null;
          state.scapegoat = goat;
          state.scapegoatT = goat ? 2.6 : 0;
          events.push({ type: 'caption', text: `${state.cast.vocals.short}: \u201c${fill(pickOne(goat ? WRONG[goat] : state.settings.pointing ? BLAME[target] : BLAME_NOBODY, state.rng), state.cast)}\u201d`, secs: 3, aid: true });
        }
      }
    }
    state.scapegoatT = Math.max(0, state.scapegoatT - dt);

    if (trackHealth(state, 'vocals') === 'cut' && Math.floor(state.t / 1.35) % 4 === 0) {
      const tap = Math.sin(state.t * 15);
      if (tap > 0.96 && !state.tapLatch) { state.tapLatch = true; events.push({ type: 'sfx', name: 'tap' }); }
      if (tap < 0.5) state.tapLatch = false;
    }

    state.lookT -= dt * (deadNow > 0 ? 1.5 : 1);
    if (state.lookActiveT <= 0 && state.lookT <= SINGER_WARN_S && !state.warnedLook) {
      state.warnedLook = true;
      events.push({ type: 'toast', text: `${state.cast.vocals.short} is turning around`, bad: true, at: [state.band.vocals.x, state.band.vocals.z] }, { type: 'bump', strong: 0, weak: 0.6, ms: 200 });
    }
    if (state.lookT <= 0 && state.lookActiveT <= 0) {
      state.lookActiveT = SINGER_LOOK_S;
      state.lookT = venue.lookMinS + state.rng() * venue.lookSpanS;
      state.warnedLook = false;
    }
    state.lookActiveT = Math.max(0, state.lookActiveT - dt);

    const onStage = Math.abs(r.x) < STAGE_EDGE_X;
    const hidden = r.cased || state.throwT > 0;
    const behindAmp = r.z < -3.35 || (['guitar', 'bass'] as const).some((k) => state.gear[k].placed && Math.abs(state.gear[k].x - r.x) < 0.75 && r.z < state.gear[k].z - 0.2);
    state.inPool = false;
    let exposure = 0;
    if (onStage && !hidden && !state.blackout) {
      state.inPool = state.pools.some((p) => Math.hypot(p.x - r.x, p.z - r.z) < p.r);
      exposure = (state.inPool ? 36 * venue.seenRate : behindAmp ? 0 : 5 * venue.seenRate) * (r.crouch ? 0.42 : 1);
      if (state.lookActiveT > 0 && !behindAmp) exposure += 32 * venue.seenRate * (r.crouch ? 0.7 : 1);
    }
    state.seen = clamp(state.seen + (exposure > 0 ? exposure : onStage ? (hidden ? -16 : -8) : -24) * dt, 0, 100);
    if (state.seen >= 100 && state.endingT === 0) {
      state.thrownCount++;
      state.throwT = 3.2;
      state.seen = 0;
      state.ego = clamp(state.ego - 5, 0, 100);
      if (r.carryingPlug) {
        const g = state.gear[r.carryingPlug];
        g.plug = 'floor';
        g.px = clamp(r.x, -5.5, 5.5);
        g.pz = r.z;
        r.carryingPlug = null;
      }
      events.push({ type: 'sfx', name: 'boo' }, { type: 'bump', strong: 1, weak: 1, ms: 650 }, { type: 'caption', text: `${state.cast.vocals.short}: \u201cWho is that? Get that fan off my stage!\u201d`, secs: 3.8 });
    }

    if (state.ego <= 0 && !state.stormedOff && state.endingT === 0) {
      state.stormedOff = true;
      state.endingT = 4.6;
      events.push({ type: 'caption', text: fill('{R} has left the building. {He} {is} outside. It is raining.', state.cast), secs: 5.5 }, { type: 'bump', strong: 1, weak: 1, ms: 750 });
    }
  } else {
    state.booLevel = 0;
  }

  if (!state.song.custom && state.settings.captions) {
    const line = state.song.lyrics.find((l) => state.songTime >= l.t - 0.08 && state.songTime < l.end);
    if (line) events.push({ type: 'caption', text: trackHealth(state, 'vocals') !== 'cut' ? line.text : '\u2026', secs: 0.3, lyric: true });
  }

  if (!state.stormedOff && !state.tutorial && state.songTime >= state.song.len - 0.3 && state.endingT === 0) {
    state.endingT = 4.0;
    state.creditT = 5.0;
    events.push({ type: 'sfx', name: 'cheer' }, { type: 'caption', text: `${state.cast.vocals.short}: \u201cI\u2019d like to thank everybody. Me.\u201d`, secs: 4.5 });
  }

  if (state.endingT > 0) {
    state.endingT -= dt;
    if (state.endingT <= 0) {
      if (state.watch) { state.mode = 'title'; state.watch = false; }
      else finishShow(state);
    }
  }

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

  state.cheerLevel = state.stormedOff ? 0 : (state.ego / 100) * (state.endingT > 0 ? 1 : 0.28 + (state.bigSection ? 0.16 : 0) + (state.creditT > 0 ? 0.35 : 0)) * (1 - state.booLevel * 0.7);
  return events;
}
