// Wires the pure simulation, Web Audio mixer, three.js small club, controller input and minimal HUD.

import { ClubMixer } from '../audio/mixer.ts';
import { GEAR, PLAYERS, type PlayerKind } from '../sim/roster.ts';
import {
  createShow, cycleOtherPick, finishShow, recordGigResult, rerollBand, setSong, setVenue,
  skipSetup, STAGE_EDGE_X, startGig, startTutorial, stepShow, toggleWatchPlug, trackHealth,
  type ShowState, type SimEvent, type VenueId,
} from '../sim/show.ts';
import { ClubHud } from '../ui/hud.ts';
import { ClubView } from '../view/club.ts';
import { loadFonts } from './fonts.ts';
import { ControllerInput } from './input.ts';
import { IntroController } from './introFlow.ts';
import { loadTour, saveTour } from './storage.ts';

const MAX_DT_S = 0.05;
const DEFAULT_OWN_NOTE = 'Drop or pick 2 to 6 stems from a Stemma export folder. Files stay on this device.';

const canvas = document.getElementById('view') as HTMLCanvasElement;
const loadEl = document.getElementById('load') as HTMLElement;

let tour = loadTour();
const state = createShow(Date.now() & 0x7fffffff);
let view: ClubView;
await loadFonts();
try {
  view = new ClubView(canvas, state);
} catch (err) {
  loadEl.textContent = 'This browser could not start WebGL graphics.';
  throw err;
}

const mixer = new ClubMixer();
const input = new ControllerInput();
const introCtrl = new IntroController({
  isDebug: window.location.hash === '#debug',
  isTitle: () => state.mode === 'title',
  isReady: () => mixer.ready,
  unlockAudio: () => mixer.unlock(),
  sfx: (name) => mixer.playSfx(name),
  puff: (x, y, z, color) => view.spawnPuff(x, y, z, color, 0.28),
  bump: (strong, weak, ms) => input.bump(strong, weak, ms),
  snapCamera: () => view.snap(),
});
input.claimKey = (e) => introCtrl.claimKey(e);
let paused = false;
let pendingLaunch: 'show' | 'watch' | 'tutorial' | null = null;
let songStarted = false;
let reviewEnteredAt = 0;
let lastPadConnected = false;
let frozenForTest = false;
let manualClock = false;

function chooseVenue(id: VenueId, force = false): void {
  if (!force && !tour.unlocked[id]) {
    hud.syncTour(state, tour, null, id);
    return;
  }
  setVenue(state, id);
  mixer.setVenue(id);
  hud.syncTour(state, tour, null, null);
}

function recordCurrentReport(): void {
  if (!state.report || state.watch || state.tutorial) return;
  const res = recordGigResult(tour, state.venue, state.report.stars, state.stormedOff, state.report.netEur);
  tour = res.tour;
  saveTour(tour);
  hud.syncTour(state, tour, res.unlockedNext, null);
}

function handleEvents(events: readonly SimEvent[]): void {
  for (const ev of events) {
    if (ev.type === 'sfx') {
      mixer.playSfx(ev.name, ev.track, ev.quiet);
    } else if (ev.type === 'caption') {
      hud.showCaption(ev.text, ev.secs, Boolean(ev.lyric), state.settings.captions || !ev.aid);
    } else if (ev.type === 'toast') {
      hud.spawnToast(ev.text, view, state, { bad: ev.bad, boo: ev.boo, at: ev.at });
    } else if (ev.type === 'spark') {
      view.spawnSpark(ev.x, ev.y, ev.z);
    } else if (ev.type === 'puff') {
      view.spawnPuff(ev.x, ev.y, ev.z, ev.color);
    } else if (ev.type === 'bump') {
      input.bump(ev.strong, ev.weak, ev.ms);
    }
  }
}

function launch(kind: 'show' | 'watch' | 'tutorial'): void {
  mixer.unlock();
  if (!mixer.ready) {
    pendingLaunch = kind;
    return;
  }
  pendingLaunch = null;
  paused = false;
  songStarted = false;
  hud.setPaused(false);
  hud.clearOverlays();
  const events = kind === 'tutorial' ? startTutorial(state) : startGig(state, kind);
  mixer.setVenue(state.venue);
  const updated = mixer.setOtherInstrument(state.otherActive);
  if (updated) setSong(state, updated);
  hud.syncBandCard(state);
  hud.syncTour(state, tour);
  view.snap();
  input.clear();
  (document.activeElement as HTMLElement | null)?.blur?.();
  handleEvents(events);
  if (state.mode === 'show') {
    mixer.startSong(state.song.present, (k) => trackHealth(state, k), 0);
    songStarted = true;
  }
}

function returnToTitle(): void {
  paused = false;
  songStarted = false;
  mixer.setPaused(false);
  mixer.stopSong();
  hud.setPaused(false);
  hud.clearOverlays();
  if (state.mode === 'review') rerollBand(state);
  state.mode = 'title';
  state.watch = false;
  state.tutorial = false;
  hud.syncBandCard(state);
  hud.syncTour(state, tour);
  view.snap();
}

function setPaused(next: boolean): void {
  if (state.mode !== 'setup' && state.mode !== 'doors' && state.mode !== 'show') return;
  paused = next;
  mixer.setPaused(next);
  hud.setPaused(next);
  if (!next) {
    (document.activeElement as HTMLElement | null)?.blur?.();
    input.clear();
  }
}

const hud = new ClubHud({
  onStartShow: () => launch('show'),
  onStartTutorial: () => launch('tutorial'),
  onStartWatch: () => launch('watch'),
  onOpenDoors: () => {
    if (state.mode !== 'setup') return;
    handleEvents(skipSetup(state));
    (document.activeElement as HTMLElement | null)?.blur?.();
  },
  onSelectVenue: (id) => chooseVenue(id),
  onNextVenue: (id) => {
    chooseVenue(id);
    launch('show');
  },
  onRerollBand: () => {
    rerollBand(state);
    hud.syncBandCard(state);
  },
  onCycleOther: () => {
    cycleOtherPick(state);
    const updated = mixer.setOtherInstrument(state.otherActive);
    if (updated) setSong(state, updated);
    hud.syncBandCard(state);
  },
  onPickFiles: async (files) => {
    hud.setCustomStatus('Reading your tracks on this device\u2026', false);
    try {
      const res = await mixer.loadStemmaFiles(files);
      setSong(state, res.song);
      const list = (ks: PlayerKind[]) => ks.map((k) => GEAR[k].short.toLowerCase()).join(', ');
      const note = `On stage (${res.song.title}): ${list(res.booked)}.${res.silent.length ? ` Staying home: ${list(res.silent)}.` : ''}`;
      hud.setCustomStatus(note, true);
      hud.syncBandCard(state);
    } catch (err) {
      hud.setCustomStatus(err instanceof Error ? err.message : 'Could not read those files.', false);
    }
  },
  onUseShippedSong: () => {
    setSong(state, mixer.useShippedSong());
    hud.setCustomStatus(DEFAULT_OWN_NOTE, false);
    hud.syncBandCard(state);
  },
  onTogglePause: (next) => setPaused(next),
  onQuitToTitle: () => returnToTitle(),
  onToggleMute: () => {
    mixer.setMuted(!mixer.muted);
    return mixer.muted;
  },
  onToggleRumble: () => {
    input.rumbleOn = !input.rumbleOn;
    if (input.rumbleOn) input.bump(0.75, 0.45, 220);
    return input.rumbleOn;
  },
  onToggleSetting: (key) => {
    state.settings[key] = !state.settings[key];
    hud.syncSettingButtons(state);
  },
});

input.bindTouch(
  document.getElementById('zone') as HTMLElement,
  document.getElementById('knob') as HTMLElement,
  [...document.querySelectorAll<HTMLButtonElement>('#acts button')],
);
input.onDeviceChange = (dev) => hud.setDevice(dev, Boolean(input.pad), input.canRumble, input.blocked);

for (const evName of ['pointerdown', 'keydown'] as const) {
  window.addEventListener(evName, () => mixer.unlock(), { passive: true });
}

canvas.addEventListener('pointerdown', (e) => {
  if (!state.watch || paused || state.mode !== 'show') return;
  const picked = view.pickMusicianAt(e.clientX, e.clientY, state);
  if (picked) handleEvents(toggleWatchPlug(state, picked));
});

canvas.addEventListener('pointermove', (e) => {
  if (!state.watch || e.pointerType !== 'mouse' || state.mode !== 'show') return;
  const picked = view.pickMusicianAt(e.clientX, e.clientY, state);
  canvas.style.cursor = picked ? 'pointer' : '';
  if (picked) {
    state.watchPick = picked;
    state.watchPickT = 1.2;
  }
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden) setPaused(true);
});

mixer.onProgress = (p) => hud.setLoading(false, p);
mixer.preload().then(
  (song) => {
    if (!mixer.custom) setSong(state, song);
    hud.setLoading(true, 1);
    hud.syncBandCard(state);
    introCtrl.onAudioReady();
    if (pendingLaunch) launch(pendingLaunch);
  },
  () => hud.setLoading(false, 0, true),
);

hud.syncBandCard(state);
hud.syncTour(state, tour);
hud.setDevice(input.device, false, false, false);
hud.setLoading(false, 0);

function stepFrame(dt: number): void {
  input.poll();
  if (Boolean(input.pad) !== lastPadConnected) {
    lastPadConnected = Boolean(input.pad);
    hud.setDevice(input.device, lastPadConnected, input.canRumble, input.blocked);
  }

  const isPad = input.device === 'pad';
  const mode = state.mode;
  const introActive = introCtrl.active();
  if (introActive) {
    const padHit = isPad && (input.take('use') || input.take('start') || input.take('crouch'));
    introCtrl.step(dt, padHit);
  } else {
    introCtrl.step(dt, false);
  }

  if (input.takeKey('KeyM')) {
    mixer.setMuted(!mixer.muted);
    const muteBtn = document.getElementById('muteBtn');
    if (muteBtn) muteBtn.textContent = `Sound: ${mixer.muted ? 'off' : 'on'}`;
  }
  if (mode === 'title' && !introActive) {
    if (input.takeKey('Digit1')) chooseVenue('cellar');
    if (input.takeKey('Digit2')) chooseVenue('ballroom');
    if (input.takeKey('Digit3')) chooseVenue('festival');
    if (input.takeKey('KeyR')) { rerollBand(state); hud.syncBandCard(state); }
  }
  if (mode === 'title' && !introActive && (input.take('start') || (isPad && input.take('use')))) {
    launch('show');
  } else if (mode === 'title' && !introActive && isPad && input.take('crouch')) {
    rerollBand(state);
    hud.syncBandCard(state);
  } else if (mode === 'setup' && !paused && input.take('skip')) {
    handleEvents(skipSetup(state));
  } else if (mode === 'review' && isPad && state.t - reviewEnteredAt > 1.2 && input.take('use')) {
    const nextBtn = document.getElementById('nextVenueBtn') as HTMLButtonElement | null;
    const next = nextBtn && !nextBtn.hidden ? (nextBtn.dataset.nextVenue as VenueId | undefined) : undefined;
    if (next) chooseVenue(next);
    launch('show');
  } else if ((mode === 'setup' || mode === 'doors' || mode === 'show') && input.take('start')) {
    setPaused(!paused);
  } else if (paused && isPad && input.take('use')) {
    setPaused(false);
  }

  if (!paused) {
    const prevMode = state.mode;
    const events = stepShow(
      state,
      {
        moveX: input.x,
        moveY: input.y,
        useDown: input.down.use,
        usePressed: input.take('use'),
        crouchDown: input.down.crouch,
        audioTime: manualClock ? null : mixer.currentTime(),
      },
      dt,
    );
    handleEvents(events);

    if (prevMode === 'doors' && state.mode === 'show' && !songStarted) {
      mixer.startSong(state.song.present, (k) => trackHealth(state, k), 0);
      songStarted = true;
    }
    if (state.mode === 'show') {
      mixer.syncHealth((k) => trackHealth(state, k));
      const onStage = Math.abs(state.roadie.x) < STAGE_EDGE_X;
      mixer.syncSpace(state.roadie.x, state.roadie.z, onStage && !state.watch, !onStage && !state.watch);
      if (state.endingT > 0 && state.endingT < 3.9 && mixer.playing) mixer.fadeOut(1.1);
      if (!state.watch) {
        const fear = Math.min(1, state.seen / 90 + (state.deadStreakT > 0 ? 0.42 : 0));
        const q = state.t * (6 + fear * 7);
        const beat = Math.max(0, Math.sin(q)) ** 8;
        input.rumble(fear * 0.6 * beat + (state.lookActiveT > 0 && onStage ? 0.25 : 0), (state.inPool ? 0.42 : 0) + (state.roadie.holding ? 0.18 : 0));
      }
    } else if (prevMode === 'show' && state.mode === 'review') {
      mixer.stopSong();
      songStarted = false;
      reviewEnteredAt = state.t;
      recordCurrentReport();
    }
  }

  view.render(state, dt, (k) => mixer.meter(k), introCtrl.state);
  hud.update(state, dt, view);
  if (state.mode === 'title' || state.mode === 'review') input.clear();
}

let prevNow = performance.now();
function loop(now: number): void {
  requestAnimationFrame(loop);
  const dt = Math.min(MAX_DT_S, Math.max(0.001, (now - prevNow) / 1000));
  if (!frozenForTest) {
    view.noteFrame((now - prevNow) / 1000);
    stepFrame(dt);
  }
  prevNow = now;
}
requestAnimationFrame(loop);

if (window.location.hash === '#debug') {
  (window as unknown as { clubDebug: unknown }).clubDebug = {
    state,
    mixer,
    view,
    hud,
    launch,
    returnToTitle,
    startIntro: () => introCtrl.debugWait(),
    playIntro: (atT = 0, forceDroop?: boolean) => introCtrl.debugPlay(atT, forceDroop),
    skipIntro: () => introCtrl.skip(),
    skipSetup: () => handleEvents(skipSetup(state)),
    setVenue: (id: VenueId) => chooseVenue(id, true),
    finish: () => { finishShow(state); mixer.stopSong(); recordCurrentReport(); },
    step: (dt: number) => stepFrame(dt),
    simStep: (dt: number) => {
      const prevMode = state.mode;
      handleEvents(stepShow(state, { moveX: 0, moveY: 0, useDown: false, usePressed: false, crouchDown: false, audioTime: null }, dt));
      if (prevMode === 'doors' && state.mode === 'show' && !songStarted) {
        mixer.startSong(state.song.present, (k) => trackHealth(state, k), 0);
        songStarted = true;
      }
      if (state.mode === 'show') mixer.syncHealth((k) => trackHealth(state, k));
    },
    freeze: (on: boolean) => { frozenForTest = on; manualClock = on; },
    setFault: (k: PlayerKind, f: ShowState['gear'][PlayerKind]['fault']) => {
      state.gear[k].fault = f;
      mixer.syncHealth((t) => trackHealth(state, t));
    },
    pull: (k: PlayerKind) => handleEvents(toggleWatchPlug(state, k)),
    trackHealth: (k: PlayerKind) => trackHealth(state, k),
    stats: () => view.stats(),
    players: PLAYERS,
  };
}
