// Hooks for the browser checks (tools/verify.py), only there when the page is opened with #debug.

import type { ClubMixer } from '../audio/mixer.ts';
import { FAULT_SOUNDS } from '../sim/ears.ts';
import { PLAYERS, type PlayerKind } from '../sim/roster.ts';
import {
  finishShow, skipSetup, stepShow, toggleWatchPlug, trackHealth,
  type ShowState, type SimEvent, type VenueId,
} from '../sim/show.ts';
import type { ClubHud } from '../ui/hud.ts';
import type { ClubView } from '../view/club.ts';
import type { ControllerInput } from './input.ts';
import type { IntroController } from './introFlow.ts';
import type { OwnSong } from './ownSong.ts';
import type { RoadTrip } from './roadTrip.ts';

export interface DebugDeps {
  state: ShowState;
  mixer: ClubMixer;
  view: ClubView;
  hud: ClubHud;
  input: ControllerInput;
  ownSong: OwnSong;
  intro: IntroController;
  road: RoadTrip;
  launch: (kind: 'show' | 'watch' | 'tutorial') => void;
  returnToTitle: () => void;
  handleEvents: (events: readonly SimEvent[]) => void;
  chooseVenue: (id: VenueId, force?: boolean) => void;
  stepFrame: (dt: number) => void;
  recordCurrentReport: () => void;
  freeze: (on: boolean) => void;
  beginSong: () => void;
}

export function installDebug(d: DebugDeps): void {
  const { state, mixer } = d;
  (window as unknown as { clubDebug: unknown }).clubDebug = {
    state, mixer, view: d.view, hud: d.hud, input: d.input, ownSong: d.ownSong, road: d.road,
    launch: d.launch,
    returnToTitle: d.returnToTitle,
    startIntro: () => d.intro.debugWait(),
    playIntro: (atT = 0, forceDroop?: boolean) => d.intro.debugPlay(atT, forceDroop),
    skipIntro: () => d.intro.skip(),
    skipSetup: () => d.handleEvents(skipSetup(state)),
    setVenue: (id: VenueId) => d.chooseVenue(id, true),
    finish: () => { finishShow(state); mixer.stopSong(); d.recordCurrentReport(); },
    step: d.stepFrame,
    simStep: (dt: number) => {
      const prevMode = state.mode;
      d.handleEvents(stepShow(state, { moveX: 0, moveY: 0, useDown: false, usePressed: false, crouchDown: false, audioTime: null }, dt));
      if (prevMode === 'doors' && state.mode === 'show') d.beginSong();
      if (state.mode === 'show') mixer.syncHealth((k) => trackHealth(state, k));
    },
    freeze: d.freeze,
    setFault: (k: PlayerKind, f: ShowState['gear'][PlayerKind]['fault']) => {
      state.gear[k].fault = f;
      mixer.syncHealth((t) => trackHealth(state, t));
    },
    pull: (k: PlayerKind) => d.handleEvents(toggleWatchPlug(state, k)),
    trackHealth: (k: PlayerKind) => trackHealth(state, k),
    stats: () => d.view.stats(),
    players: PLAYERS,
    faultSounds: FAULT_SOUNDS,
  };
}
