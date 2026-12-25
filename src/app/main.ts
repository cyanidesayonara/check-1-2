// Wires the pure simulation, Web Audio mixer, three.js small club, controller input and minimal HUD.

import { ClubMixer } from '../audio/mixer.ts';
import {
  createShow, cycleOtherPick, recordGigResult, rerollBand, resetStage, setSong, setVenue,
  skipSetup, STAGE_EDGE_X, startGig, startTutorial, stepShow, trackHealth, tutorialOver,
  type SimEvent, type VenueId,
} from '../sim/show.ts';
import { ClubHud } from '../ui/hud.ts';
import { ClubView } from '../view/club.ts';
import { installDebug } from './debug.ts';
import { loadFonts } from './fonts.ts';
import { loadHeads } from '../view/heads.ts';
import { ControllerInput } from './input.ts';
import { IntroController } from './introFlow.ts';
import { OtherCase } from './otherCase.ts';
import { OwnSong } from './ownSong.ts';
import { moveFocus, pressFocused } from './padMenu.ts';
import { bindWatchPointer } from './watchPointer.ts';
import { loadSettings, loadTour, saveSettings, saveTour } from './storage.ts';

const MAX_DT_S = 0.05;
/** Seconds the review ignores the controller, so the last press of the show does not skip it. */
const REVIEW_GUARD_S = 1.2;
/** The picture may run this far ahead of the sound before the sound is started again from here. */
const RESYNC_S = 0.3;
/** Seconds of a show without sound before saying what to do about it. */
const SILENCE_NOTE_S = 1.5;

const canvas = document.getElementById('view') as HTMLCanvasElement;
const loadEl = document.getElementById('load') as HTMLElement;
const [titleSheet, pauseSheet, reviewSheet] = ['titleSheet', 'pauseSheet', 'reviewSheet'].map((id) => document.getElementById(id)!) as [HTMLElement, HTMLElement, HTMLElement];

let tour = loadTour();
const state = createShow(Date.now() & 0x7fffffff);
let view: ClubView;
await loadFonts();
try {
  await loadHeads();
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
let silentS = 0;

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
  ownSong.takeStage(kind === 'tutorial');
  const events = kind === 'tutorial' ? startTutorial(state) : startGig(state, kind);
  mixer.setVenue(state.venue);
  otherCase.open();
  hud.syncBandCard(state);
  hud.syncTour(state, tour);
  view.snap();
  input.clear();
  (document.activeElement as HTMLElement | null)?.blur?.();
  handleEvents(events);
  if (state.mode === 'show') {
    otherCase.songStarts();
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
  resetStage(state);
  ownSong.takeStage();
  otherCase.showOver();
  input.clear();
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
    otherCase.open();
    hud.syncBandCard(state);
  },
  onPickFiles: (files) => void ownSong.read(files),
  onUseShippedSong: () => { ownSong.forget(); otherCase.open(); },
  onTogglePause: (next) => setPaused(next),
  onQuitToTitle: () => returnToTitle(),
  onToggleMute: () => {
    mixer.setMuted(!mixer.muted);
    settingsChanged();
  },
  onToggleRumble: () => {
    input.rumbleOn = !input.rumbleOn;
    if (input.rumbleOn) input.bump(0.75, 0.45, 220);
    settingsChanged();
  },
  onToggleSetting: (key) => {
    state.settings[key] = !state.settings[key];
    settingsChanged();
  },
});
const otherCase = new OtherCase(mixer, state);
const ownSong = new OwnSong(mixer, state, () => hud);

function settingsChanged(): void {
  hud.syncSettingButtons(state);
  hud.syncSoundButtons(mixer.muted, input.rumbleOn);
  saveSettings({ ...state.settings, muted: mixer.muted, rumble: input.rumbleOn });
}

input.bindTouch(
  document.getElementById('zone') as HTMLElement,
  document.getElementById('knob') as HTMLElement,
  [...document.querySelectorAll<HTMLButtonElement>('#acts button')],
);
input.onDeviceChange = (dev) => hud.setDevice(dev, Boolean(input.pad), input.canRumble, input.blocked);

for (const evName of ['pointerdown', 'keydown'] as const) {
  window.addEventListener(evName, () => mixer.unlock(), { passive: true });
}

bindWatchPointer(canvas, state, (x, y) => view.pickMusicianAt(x, y, state), () => paused, handleEvents);

document.addEventListener('visibilitychange', () => {
  if (document.hidden) setPaused(true);
});

mixer.onProgress = (p) => hud.setLoading(false, p);
mixer.preload(state.otherActive).then(
  (song) => {
    if (!mixer.custom) setSong(state, song);
    otherCase.open();
    hud.setLoading(true, 1);
    hud.syncBandCard(state);
    introCtrl.onAudioReady();
    if (pendingLaunch) launch(pendingLaunch);
  },
  () => {
    hud.setLoading(false, 0, true);
    introCtrl.onAudioFailed();
  },
);

const { muted = false, rumble = true, ...shown } = loadSettings();
Object.assign(state.settings, shown);
mixer.setMuted(muted);
input.rumbleOn = rumble;
hud.syncSoundButtons(muted, rumble);
hud.syncBandCard(state);
hud.syncTour(state, tour);
hud.setDevice(input.device, false, false, false);
hud.setLoading(false, 0);

function stepFrame(dt: number): void {
  input.poll();
  if (Boolean(input.pad) !== lastPadConnected) {
    lastPadConnected = Boolean(input.pad);
    // A flat battery is no reason to be thrown off the stage.
    if (!lastPadConnected && input.device === 'pad') setPaused(true);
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
    settingsChanged();
  }
  const push = input.takeMenuPush();
  const sheet = introActive ? null : paused ? pauseSheet : mode === 'title' ? titleSheet : mode === 'review' ? reviewSheet : null;
  if (sheet && push) moveFocus(sheet, push);
  if (sheet && isPad && (mode !== 'review' || state.t - reviewEnteredAt > REVIEW_GUARD_S) && input.pressed.use && pressFocused(sheet)) {
    input.take('use');
  }
  if (mode === 'title' && !introActive) {
    if (input.takeKey('Digit1')) chooseVenue('cellar');
    if (input.takeKey('Digit2')) chooseVenue('ballroom');
    if (input.takeKey('Digit3')) chooseVenue('festival');
    if (input.takeKey('KeyR')) { rerollBand(state); hud.syncBandCard(state); }
  }
  if (state.mode !== mode) {
    // A menu button just changed the scene. What was pressed is spent.
    input.clear();
  } else if (mode === 'title' && !introActive && (input.take('start') || (isPad && input.take('use')))) {
    launch('show');
  } else if (mode === 'title' && !introActive && isPad && input.take('crouch')) {
    rerollBand(state);
    hud.syncBandCard(state);
  } else if (mode === 'setup' && !paused && input.take('skip')) {
    handleEvents(skipSetup(state));
  } else if (mode === 'review' && isPad && state.t - reviewEnteredAt > REVIEW_GUARD_S && input.take('use')) {
    const nextBtn = document.getElementById('nextVenueBtn') as HTMLButtonElement | null;
    const next = nextBtn && !nextBtn.hidden ? (nextBtn.dataset.nextVenue as VenueId | undefined) : undefined;
    if (next) chooseVenue(next);
    launch('show');
  } else if (state.tutorial && state.tutorialStep === 4 && !paused && (input.take('start') || input.take('use') || tutorialOver(state))) {
    launch('show');
  } else if ((mode === 'setup' || mode === 'doors' || mode === 'show') && input.take('start')) {
    setPaused(!paused);
  } else if (paused && isPad && input.take('use')) {
    setPaused(false);
  }

  if (!paused) {
    const prevMode = state.mode;
    const heard = manualClock ? null : mixer.currentTime();
    const events = stepShow(
      state,
      {
        moveX: input.x,
        moveY: input.y,
        useDown: input.down.use,
        usePressed: input.take('use'),
        crouchDown: input.down.crouch,
        audioTime: heard,
      },
      dt,
    );
    handleEvents(events);

    if (prevMode === 'doors' && state.mode === 'show' && !songStarted) {
      otherCase.songStarts();
      mixer.startSong(state.song.present, (k) => trackHealth(state, k), 0);
      songStarted = true;
    }
    // Lessons take as long as they take, so the band plays the song again.
    const encore = state.tutorial && state.songTime >= state.song.len - 0.3;
    if (encore) state.songTime = 0;
    // The browser held the sound back for a while and the show went on without it.
    const behind = state.mode === 'show' && state.endingT === 0 && heard !== null && state.songTime - heard > RESYNC_S;
    if (encore || behind) mixer.startSong(state.song.present, (k) => trackHealth(state, k), state.songTime);
    silentS = !manualClock && state.mode !== 'title' && state.mode !== 'review' && mixer.blocked ? silentS + dt : 0;
    if (silentS > SILENCE_NOTE_S) hud.showCaption('No sound yet. Press any key or tap the picture.', 0.5);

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
      otherCase.showOver();
    } else if (prevMode === 'show' && state.mode === 'title') {
      returnToTitle();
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
  installDebug({
    state, mixer, view, hud, input, ownSong, intro: introCtrl,
    launch, returnToTitle, handleEvents, chooseVenue, stepFrame, recordCurrentReport,
    freeze: (on) => { frozenForTest = on; manualClock = on; },
    beginSong: () => {
      if (songStarted) return;
      mixer.startSong(state.song.present, (k) => trackHealth(state, k), 0);
      songStarted = true;
    },
  });
}
