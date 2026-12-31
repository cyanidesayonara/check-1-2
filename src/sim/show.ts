// One step of the show: who moves, what breaks, who sees whom and how it ends. Each part has a file of its own.
// Pure and deterministic from its seed: no browser, no clock, no three.js (tools/check.mjs).

import { finishShow, toggleWatchPlug } from './actions.ts';
import { stepLights, stepRain } from './lights.ts';
import { stepBlame, stepBoos, stepEgo, stepTomatoes } from './mood.ts';
import { beginWalkOn, stepSmallTalk } from './prep.ts';
import { fill, GEAR, PLAYERS } from './roster.ts';
import { stepLook, stepSeen } from './stealth.ts';
import { stepFaults, stepStand, stepStrips, takeStock } from './trouble.ts';
import { stepDeskHints, stepTutorial } from './tutorial.ts';
import { clamp, trackHealth, type ShowState, type SimEvent, type SimInput } from './types.ts';
import { stepBandWalk, stepRoadie } from './walk.ts';

export * from './types.ts';
export * from './venues.ts';
export * from './tour.ts';
export { SETUP_DURATION_S, TAPE_ROLL } from './prep.ts';
export { tutorialBanner, tutorialOver } from './tutorial.ts';
export { finishShow, toggleWatchPlug } from './actions.ts';
export { createShow, cycleOtherPick, rerollBand, resetStage, setSong, setVenue, skipSetup, startGig, startTutorial } from './setup.ts';

function stepWatchPick(state: ShowState, input: SimInput, dt: number, events: SimEvent[]): void {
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

/** The band is on its way to its places, and says who it is. */
function stepDoors(state: ShowState, dt: number, events: SimEvent[]): void {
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
}

export function stepShow(state: ShowState, input: SimInput, dt: number): SimEvent[] {
  const events: SimEvent[] = [];
  const show = state.mode === 'show';
  state.t += dt;
  state.shake = Math.max(0, state.shake - dt * 2);
  state.splatT = Math.max(0, state.splatT - dt);
  if (show) state.songTime = input.audioTime != null ? Math.max(state.songTime, input.audioTime) : state.songTime + dt;
  const wasBig = show && state.bigSection;
  stepLights(state, dt);
  // The jets of smoke go off on the first beat of a chorus.
  if (show && state.bigSection && !wasBig) events.push({ type: 'sfx', name: 'jet' });
  if (!state.watch && !state.tutorial) stepRain(state, events);
  if (state.watch && show) stepWatchPick(state, input, dt, events);
  stepRoadie(state, input, dt, events);

  if (state.mode === 'setup') {
    stepSmallTalk(state, dt, events);
    state.setupT = Math.max(0, state.setupT - dt);
    if (state.setupT <= 0) events.push(...beginWalkOn(state));
    return events;
  }
  stepBandWalk(state, dt);
  if (state.mode === 'doors') stepDoors(state, dt, events);
  if (state.mode !== 'show' || !show) return events;

  stepStrips(state, dt, events);
  const { ill, cost } = takeStock(state, dt);
  if (state.tutorial) stepTutorial(state, dt, events);
  if (state.watch || state.tutorial) state.booLevel = 0;
  if (state.tutorial) stepSeen(state, dt, events);
  if (!state.watch && !state.tutorial) {
    stepFaults(state, ill, events);
    stepStand(state, dt);
    state.badT = ill.length ? state.badT + dt : 0;
    stepDeskHints(state, ill[0] ?? null, events);
    stepEgo(state, cost, dt);
    stepBoos(state, cost, dt, events);
    stepBlame(state, dt, events);
    if (state.endingT === 0) stepLook(state, cost > 0, dt, events);
    stepSeen(state, dt, events);
    if (state.ego <= 0 && !state.stormedOff && state.endingT === 0) {
      state.stormedOff = true;
      state.endingT = 4.6;
      state.lookActiveT = 0;
      events.push({ type: 'caption', text: fill('{R} has left the building. {He} {is} outside. It is raining.', state.cast), secs: 5.5 }, { type: 'bump', strong: 1, weak: 1, ms: 750 });
    }
  }

  if (!state.song.custom && state.settings.captions) {
    const line = state.song.lyrics.find((l) => state.songTime >= l.t - 0.08 && state.songTime < l.end);
    if (line) events.push({ type: 'caption', text: trackHealth(state, 'vocals') !== 'cut' ? line.text : '\u2026', secs: 0.3, lyric: true });
  }

  if (!state.stormedOff && !state.tutorial && state.songTime >= state.song.len - 0.3 && state.endingT === 0) {
    state.endingT = 4.0;
    state.lookActiveT = 0;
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
  stepTomatoes(state, dt, events);
  state.cheerLevel = state.stormedOff ? 0 : (state.ego / 100) * (state.endingT > 0 ? 1 : 0.28 + (state.bigSection ? 0.16 : 0) + (state.creditT > 0 ? 0.35 : 0)) * (1 - state.booLevel * 0.7);
  return events;
}
