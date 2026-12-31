// Guided 30-second interactive tutorial gig and two-stage Sound Desk ear hints.
// Pure and deterministic from its seed: no browser, no clock (tools/check.mjs).

import { scapegoat } from './ears.ts';
import { fill, GEAR, pickOne, PLAYERS, type PlayerKind } from './roster.ts';
import { DEEP_HINT_DELAY_S, gearHealth, HINT_DELAY_S, type ShowState, type SimEvent } from './types.ts';
import { HINT, VAGUE_DEEP_HINT, VAGUE_HINT, WRONG } from './words.ts';

/** Seconds of clean full-band groove before the tutorial cuts the drums so the dropout is unmistakable. */
const TUTORIAL_GROOVE_S = 3.5;
/** Seconds of being looked at and not seen that complete the stealth lesson. */
const TUTORIAL_CASE_HOLD_S = 0.55;

/** Seconds to enjoy finishing before the real show starts by itself. */
const TUTORIAL_BOW_S = 6;

/** The lessons are done and the applause is over. */
export function tutorialOver(state: ShowState): boolean {
  return state.tutorial && state.tutorialStep === 4 && state.tutorialHoldT > TUTORIAL_BOW_S;
}

export function clearCheckedFine(state: ShowState): void {
  for (const k of PLAYERS) state.gear[k].checkedFine = false;
}

export function stepDeskHints(state: ShowState, ill: PlayerKind | null, events: SimEvent[]): void {
  if (!ill || state.settings.desk || !state.settings.captions) return;
  if (!state.hinted && state.badT > HINT_DELAY_S) {
    state.hinted = true;
    const how = gearHealth(state, ill) ?? 'cut';
    const hintLine = state.settings.naming
      ? HINT[how][ill] ?? HINT.cut[ill] ?? 'Something sounds off.'
      : VAGUE_HINT[state.pastFaults.length % VAGUE_HINT.length]!;
    events.push({ type: 'caption', text: `Sound desk: \u201c${fill(hintLine, state.cast)}\u201d`, secs: 4.8, aid: true });
  } else if (!state.deepHinted && state.badT > DEEP_HINT_DELAY_S) {
    state.deepHinted = true;
    events.push({
      type: 'caption',
      text: `Sound desk (whispering): \u201c${state.settings.naming ? `Go check ${GEAR[ill].the}!` : VAGUE_DEEP_HINT}\u201d`,
      secs: 5.0,
      aid: true,
    });
  }
}

export function tutorialBanner(state: ShowState, useKey: string, crouchKey: string): string {
  if (!state.tutorial || state.mode !== 'show') return '';
  const singer = state.cast.vocals.short;
  const goat = state.scapegoat ? state.cast[state.scapegoat].short : 'the band';
  if (state.tutorialStep === 0) {
    return 'Tutorial 1/4: Listen to the full band groove\u2026 wait for an instrument to drop out.';
  }
  if (state.tutorialStep === 1) {
    return `Tutorial 2/4: The drums cut out! Ignore ${singer} blaming ${goat}. Walk to Thumpco (right of drums) and hold ${useKey}.`;
  }
  if (state.tutorialStep === 2) {
    return `Tutorial 3/4: Pick up the loose drum plug (${useKey}) and plug it into BARGAIN VOLTS on the left.`;
  }
  if (state.tutorialStep === 3) {
    return `Tutorial 4/4: The yellow light is where ${singer} looks. Get behind something solid, or hold ${crouchKey} and stand still to be a flight case.`;
  }
  return 'Tutorial complete! You\u2019re ready for The Damp Cellar.';
}

export function stepTutorial(state: ShowState, dt: number, events: SimEvent[]): void {
  // Never let the player fail or get thrown off stage during the tutorial.
  state.ego = Math.max(state.ego, 55);
  state.seen = Math.min(state.seen, 72);
  state.booLevel = 0;

  if (state.tutorialStep === 0 && state.songTime >= TUTORIAL_GROOVE_S) {
    const g = state.gear.drums;
    g.fault = 'cut';
    g.diagnosed = false;
    g.fixHits = 0;
    clearCheckedFine(state);
    state.tutorialStep = 1;
    const goat = scapegoat(state.gear, 'drums', state.rng) ?? 'bass';
    state.scapegoat = goat;
    state.scapegoatT = 4.5;
    events.push(
      { type: 'sfx', name: 'pop' },
      { type: 'bump', strong: 0.55, weak: 0.35, ms: 160 },
      { type: 'caption', text: `${state.cast.vocals.short}: \u201c${fill(pickOne(WRONG[goat], state.rng), state.cast)}\u201d`, secs: 3.8, aid: true },
    );
    return;
  }

  if (state.tutorialStep === 1 && state.gear.drums.strip === null) {
    state.tutorialStep = 2;
    return;
  }

  if (state.tutorialStep === 2 && gearHealth(state, 'drums') === null) {
    state.tutorialStep = 3;
    state.tutorialHoldT = 0;
    state.lookActiveT = 8.0;
    events.push(
      { type: 'toast', text: `${state.cast.vocals.short} is turning around!`, bad: true, at: [state.band.vocals.x, state.band.vocals.z] },
      { type: 'bump', strong: 0.4, weak: 0.6, ms: 200 },
    );
    return;
  }

  if (state.tutorialStep === 4) state.tutorialHoldT += dt;

  if (state.tutorialStep === 3) {
    // The singer looks straight at the lesson.
    state.gaze.a = Math.atan2(state.roadie.x - state.band.vocals.x, state.roadie.z - state.band.vocals.z);
    state.lookActiveT = Math.max(state.lookActiveT, 1.5);
    // The gaze follows, so whatever it fails to find is well hidden, by a case or by a bassist.
    if (state.roadie.cased || state.gaze.fooled) {
      state.tutorialHoldT += dt;
      if (state.tutorialHoldT >= TUTORIAL_CASE_HOLD_S) {
        state.tutorialStep = 4;
        state.tutorialHoldT = 0;
        state.lookActiveT = 0;
        state.creditT = 2.5;
        events.push(
          { type: 'sfx', name: 'cheer' },
          { type: 'toast', text: 'Invisible! Ready for the real gig!' },
          { type: 'caption', text: 'Tutorial complete! The real show starts in a moment.', secs: 4.5 },
        );
      }
    }
    return;
  }

  state.scapegoatT = Math.max(0, state.scapegoatT - dt);
}
