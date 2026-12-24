// Minimal overlay over the picture: title card, compact show meters, settings and morning review.
// Imports only src/sim; no three.js, no Web Audio (tools/check.mjs).

import { FIX_LABEL, FOUND_LABEL } from '../sim/ears.ts';
import { GEAR, KINDS, NAMES, PLAYERS, type GearKind, type PlayerKind } from '../sim/roster.ts';
import { STAGE_EDGE_X, trackHealth, tutorialBanner, type ShowState, type TourProgress, type VenueId } from '../sim/show.ts';
import { renderTourBanner, renderTourStrip } from './tour.ts';

export type InputDevice = 'pad' | 'keys' | 'touch';

export interface HudCallbacks {
  onStartShow: () => void;
  onStartTutorial: () => void;
  onStartWatch: () => void;
  onOpenDoors: () => void;
  onSelectVenue: (id: VenueId) => void;
  onNextVenue: (id: VenueId) => void;
  onRerollBand: () => void;
  onCycleOther: () => void;
  onPickFiles: (files: File[]) => void;
  onUseShippedSong: () => void;
  onTogglePause: (paused: boolean) => void;
  onQuitToTitle: () => void;
  onToggleMute: () => boolean;
  onToggleRumble: () => boolean;
  onToggleSetting: (key: 'desk' | 'captions' | 'pointing') => void;
}

export interface ScreenProjector {
  project(x: number, y: number, z: number): { x: number; y: number };
}

const KEY_LABELS: Record<InputDevice, { use: string; crouch: string }> = {
  pad: { use: 'A', crouch: 'B' },
  keys: { use: 'E', crouch: 'Shift' },
  touch: { use: 'Check', crouch: 'Hide' },
};

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const el = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const setText = (node: Element | null, text: string) => { if (node && node.textContent !== text) node.textContent = text; };

export class ClubHud {
  private readonly cb: HudCallbacks;
  private device: InputDevice = 'keys';
  private captionT = 0;
  private captionLocked = false;
  private deskCells: Partial<Record<GearKind, HTMLElement>> = {};
  private lastReportRef: ShowState['report'] = null;

  constructor(cb: HudCallbacks) {
    this.cb = cb;
    const desk = el('desk');
    desk.replaceChildren(
      ...KINDS.map((k) => {
        const cell = document.createElement('div');
        cell.className = 'ch';
        cell.innerHTML = '<i></i><b></b><small></small>';
        setText(cell.children[1] ?? null, GEAR[k].short);
        this.deskCells[k] = cell;
        return cell;
      }),
    );

    el<HTMLButtonElement>('startBtn').onclick = () => cb.onStartShow();
    el<HTMLButtonElement>('tutorialBtn').onclick = () => cb.onStartTutorial();
    el<HTMLButtonElement>('tutorialStartBtn').onclick = () => cb.onStartShow();
    el<HTMLButtonElement>('watchBtn').onclick = () => cb.onStartWatch();
    el<HTMLButtonElement>('openDoorsBtn').onclick = () => cb.onOpenDoors();
    el<HTMLButtonElement>('rerollBtn').onclick = () => cb.onRerollBand();
    el<HTMLButtonElement>('otherBtn').onclick = () => cb.onCycleOther();
    el<HTMLButtonElement>('ownBtn').onclick = () => el<HTMLInputElement>('filesInput').click();
    el<HTMLButtonElement>('ownResetBtn').onclick = () => cb.onUseShippedSong();
    el<HTMLInputElement>('filesInput').onchange = (ev) => {
      const target = ev.currentTarget as HTMLInputElement;
      const picked = [...(target.files ?? [])];
      target.value = '';
      if (picked.length > 0) cb.onPickFiles(picked);
    };

    const ownBox = el('ownBox');
    window.addEventListener('dragover', (e) => { e.preventDefault(); ownBox.classList.add('over'); });
    window.addEventListener('dragleave', () => ownBox.classList.remove('over'));
    window.addEventListener('drop', (e) => {
      e.preventDefault();
      ownBox.classList.remove('over');
      const dropped = [...(e.dataTransfer?.files ?? [])];
      if (dropped.length > 0) cb.onPickFiles(dropped);
    });

    el<HTMLButtonElement>('pauseBtn').onclick = () => cb.onTogglePause(true);
    el<HTMLButtonElement>('resumeBtn').onclick = () => cb.onTogglePause(false);
    el<HTMLButtonElement>('quitBtn').onclick = () => cb.onQuitToTitle();
    el<HTMLButtonElement>('nextVenueBtn').onclick = (ev) => {
      const next = (ev.currentTarget as HTMLButtonElement).dataset.nextVenue as VenueId | undefined;
      if (next) cb.onNextVenue(next);
    };
    el<HTMLButtonElement>('againBtn').onclick = () => cb.onStartShow();
    el<HTMLButtonElement>('toTitleBtn').onclick = () => cb.onQuitToTitle();

    el<HTMLButtonElement>('muteBtn').onclick = (ev) => {
      const muted = cb.onToggleMute();
      setText(ev.currentTarget as HTMLElement, `Sound: ${muted ? 'off' : 'on'}`);
    };
    el<HTMLButtonElement>('rumbleBtn').onclick = (ev) => {
      const on = cb.onToggleRumble();
      setText(ev.currentTarget as HTMLElement, `Rumble: ${on ? 'on' : 'off'}`);
    };
    for (const btn of document.querySelectorAll<HTMLButtonElement>('[data-setting]')) {
      btn.onclick = () => {
        const key = btn.dataset.setting as 'desk' | 'captions' | 'pointing';
        cb.onToggleSetting(key);
      };
    }
  }

  setLoading(ready: boolean, pct: number, failed = false): void {
    el('load').hidden = true;
    const start = el<HTMLButtonElement>('startBtn');
    const watch = el<HTMLButtonElement>('watchBtn');
    if (failed) {
      setText(start, 'Audio failed to load. Reload');
      start.onclick = () => location.reload();
      return;
    }
    setText(start, ready ? 'Start the show' : `Tuning up\u2026 ${Math.round(pct * 100)}%`);
    setText(watch, ready ? 'Just watch the band' : 'Loading tracks\u2026');
  }

  setDevice(device: InputDevice, padConnected: boolean, canRumble: boolean, blocked: boolean): void {
    this.device = device;
    document.body.dataset.device = device;
    const msg = padConnected
      ? canRumble ? 'Controller ready, with rumble.' : 'Controller ready.'
      : blocked
        ? 'Frame blocks gamepads; open standalone for controller support.'
        : device === 'touch'
          ? 'Turn your phone sideways and use headphones.'
          : 'Controller, WASD + E + Shift, or touch.';
    setText(el('padState'), msg);
  }

  setCustomStatus(note: string, active: boolean): void {
    setText(el('ownNote'), note);
    el('ownResetBtn').hidden = !active;
  }

  syncBandCard(state: ShowState): void {
    setText(el('tonightName'), state.cast.band.name);
    setText(el('egoName'), state.cast.vocals.short);
    const list = el('tonightWho');
    list.replaceChildren(
      ...PLAYERS.filter((k) => state.gear[k].has).map((k) => {
        const item = document.createElement('i');
        item.textContent = k === 'other' ? 'OTHER' : `${state.cast[k].name}, ${GEAR[k].short.toLowerCase()}`;
        return item;
      }),
    );
    const otherLabel = state.otherPick === 'random' ? 'whatever is in the case' : state.otherActive;
    setText(el('otherBtn'), `OTHER plays: ${otherLabel}`);
    this.syncSettingButtons(state);
  }

  syncTour(state: ShowState, tour: TourProgress, unlockedNext: VenueId | null = null, lockedHint: VenueId | null = null): void {
    renderTourStrip(el('venues'), el('venueNote'), state.venue, tour, (id) => this.cb.onSelectVenue(id), lockedHint);
    renderTourBanner(el('tourBanner'), el<HTMLButtonElement>('nextVenueBtn'), state.venue, tour, unlockedNext);
  }

  syncSettingButtons(state: ShowState): void {
    const { desk, captions, pointing } = state.settings;
    for (const btn of document.querySelectorAll<HTMLButtonElement>('[data-setting="desk"]')) {
      setText(btn, `Desk: ${desk ? 'on (shows faults)' : 'off (by ear)'}`);
      btn.setAttribute('aria-pressed', String(desk));
    }
    for (const btn of document.querySelectorAll<HTMLButtonElement>('[data-setting="captions"]')) {
      setText(btn, `Captions: ${captions ? 'on' : 'off'}`);
      btn.setAttribute('aria-pressed', String(captions));
    }
    for (const btn of document.querySelectorAll<HTMLButtonElement>('[data-setting="pointing"]')) {
      setText(btn, `Pointing singer: ${pointing ? 'on' : 'off'}`);
      btn.setAttribute('aria-pressed', String(pointing));
    }
  }

  setPaused(paused: boolean): void {
    el('pauseSheet').hidden = !paused;
    if (paused) el<HTMLButtonElement>('resumeBtn').focus();
  }

  showCaption(text: string, secs: number, lyric = false, enabled = true): void {
    if (!enabled && text) return;
    if (lyric && this.captionLocked && this.captionT > 0) return;
    const node = el('caption');
    setText(node, text);
    node.classList.toggle('on', Boolean(text));
    node.classList.toggle('lyric', lyric);
    this.captionT = secs;
    this.captionLocked = !lyric && Boolean(text);
  }

  clearOverlays(): void {
    this.showCaption('', 0);
    el('floats').replaceChildren();
  }

  spawnToast(text: string, projector: ScreenProjector, state: ShowState, opts: { bad?: boolean; boo?: boolean; at?: readonly [number, number] } = {}): void {
    const floats = el('floats');
    for (const existing of [...floats.children]) {
      if (existing.textContent === text) existing.remove();
    }
    const chip = document.createElement('div');
    chip.className = `toast${opts.bad ? ' bad' : ''}${opts.boo ? ' boo' : ''}`;
    chip.textContent = text;
    const wx = opts.at ? opts.at[0] : state.roadie.x;
    const wy = opts.boo ? 0.8 : 2.15;
    const wz = opts.at ? opts.at[1] : state.roadie.z;
    const pos = projector.project(wx, wy, wz);
    floats.append(chip);
    const half = chip.offsetWidth / 2 + 8;
    chip.style.left = `${clamp(pos.x, half, Math.max(half, window.innerWidth - half))}px`;
    chip.style.top = `${clamp(pos.y, 76, window.innerHeight - 120)}px`;
    window.setTimeout(() => chip.remove(), 1650);
  }

  update(state: ShowState, dt: number, projector: ScreenProjector): void {
    if (this.captionT > 0) {
      this.captionT -= dt;
      if (this.captionT <= 0) {
        el('caption').classList.remove('on');
        this.captionLocked = false;
      }
    }

    const mode = state.mode;
    const isSetup = mode === 'setup';
    document.body.dataset.mode = isSetup || mode === 'doors' || mode === 'show' ? 'play' : mode;
    document.body.toggleAttribute('data-watch', state.watch);
    document.body.toggleAttribute('data-setup', isSetup);
    el('titleSheet').hidden = mode !== 'title';
    el('reviewSheet').hidden = mode !== 'review';
    el('setupBar').hidden = !isSetup;
    if (isSetup) {
      setText(el('setupClock'), `Soundcheck: ${Math.ceil(state.setupT)}s`);
      setText(el('setupTape'), `Gaffer tape: ${state.tapeLeft}`);
    }

    if (mode === 'review' && state.report && state.report !== this.lastReportRef) {
      this.lastReportRef = state.report;
      this.renderReport(state.report);
    }
    if (mode === 'title' || mode === 'review') return;

    const egoBar = el('egoBar');
    egoBar.style.width = `${state.ego}%`;
    egoBar.classList.toggle('low', state.ego < 30);
    el('seenBar').style.width = `${state.seen}%`;
    el('seenRow').classList.toggle('hot', state.seen > 60 || (state.lookActiveT > 0 && Math.abs(state.roadie.x) < STAGE_EDGE_X));

    const showDesk = state.settings.desk && !state.watch;
    el('desk').hidden = !showDesk;
    if (showDesk) {
      for (const k of KINDS) {
        const cell = this.deskCells[k];
        if (!cell) continue;
        const g = state.gear[k];
        cell.hidden = !g.has;
        if (!g.has) continue;
        const how = k === 'wind' ? null : trackHealth(state, k as PlayerKind);
        const tripped = g.strip !== null && Boolean(state.strips[g.strip]?.tripped);
        const [status, label] = g.strip === null
          ? ['dead', 'unplugged']
          : tripped
            ? ['dead', 'no power']
            : how === 'cut'
              ? ['dead', FOUND_LABEL.cut]
              : how
                ? ['warn', FOUND_LABEL[how]]
                : ['ok', k === 'wind' ? 'blowing' : 'working'];
        if (cell.dataset.s !== status) cell.dataset.s = status;
        setText(cell.lastElementChild, label);
      }
    }

    const head = el('playhead');
    el('progressTrack').hidden = mode !== 'show';
    if (mode === 'show') {
      head.style.width = `${clamp(state.songTime / state.song.len, 0, 1) * 100}%`;
    }

    const tutBar = el('tutorialBar');
    const showTut = state.tutorial && mode === 'show';
    tutBar.hidden = !showTut;
    if (showTut) {
      const keys = KEY_LABELS[this.device];
      setText(el('tutorialText'), tutorialBanner(state, keys.use, keys.crouch));
      el('tutorialStartBtn').hidden = state.tutorialStep < 4;
    }

    this.updatePrompt(state, projector);
    this.updateTip(state);
  }

  private updatePrompt(state: ShowState, projector: ScreenProjector): void {
    const promptEl = el('prompt');
    const keys = KEY_LABELS[this.device];
    if (state.watch) {
      const k = state.watchPickT > 0 && this.device !== 'touch' ? state.watchPick : null;
      promptEl.hidden = !k;
      if (!k) return;
      promptEl.classList.add('quiet');
      promptEl.classList.remove('warn');
      setText(promptEl.children[0] ?? null, keys.use);
      const who = k === 'other' ? 'OTHER' : `${state.cast[k].short} (${GEAR[k].short.toLowerCase()})`;
      setText(promptEl.children[1] ?? null, `${state.gear[k].fault ? 'Plug in' : 'Unplug'}: ${who}`);
      promptEl.style.setProperty('--p', '0');
      const m = state.band[k];
      const pos = projector.project(m.x, 1.95, m.z);
      promptEl.style.left = `${clamp(pos.x, 120, window.innerWidth - 120)}px`;
      promptEl.style.top = `${clamp(pos.y, 68, window.innerHeight - 80)}px`;
      return;
    }

    const p = state.prompt;
    promptEl.hidden = !p || state.throwT > 0;
    if (!p) return;
    promptEl.classList.toggle('quiet', Boolean(p.quiet));
    promptEl.classList.toggle('warn', Boolean(p.warn));
    setText(promptEl.children[0] ?? null, `${p.hold > 0 ? 'Hold ' : ''}${keys.use}`);
    setText(promptEl.children[1] ?? null, p.text);
    promptEl.style.setProperty('--p', String(p.progress));
    const label = state.settings.desk && p.id.startsWith('fix:')
      ? (() => {
        const how = trackHealth(state, p.id.slice(4) as PlayerKind);
        return how ? FIX_LABEL[how] : p.text;
      })()
      : p.text;
    setText(promptEl.children[1] ?? null, label);
    const pos = projector.project(state.roadie.x, 2.22, state.roadie.z);
    promptEl.style.left = `${clamp(pos.x, 125, window.innerWidth - 125)}px`;
    promptEl.style.top = `${clamp(pos.y, 92, window.innerHeight - 135)}px`;
  }

  private updateTip(state: ShowState): void {
    const tipEl = el('tip');
    if (state.watch || state.tutorial || state.mode !== 'show') {
      tipEl.hidden = true;
      return;
    }
    const keys = KEY_LABELS[this.device];
    const onStage = Math.abs(state.roadie.x) < STAGE_EDGE_X;
    let tip = '';
    if (state.lookActiveT > 0 && onStage && !state.roadie.cased) {
      tip = `Freeze! Hold ${keys.crouch} and stand still to become a flight case`;
    } else if (state.blackout) {
      tip = 'Lights down. Move!';
    } else if (state.prompt?.id.startsWith('wiggle:')) {
      tip = `Tap ${keys.use} quickly to wiggle the loose jack`;
    } else if (state.prompt?.id.startsWith('thump:')) {
      tip = `Tap ${keys.use} twice to give the amp a solid thump`;
    } else if (state.prompt?.id.startsWith('brace:')) {
      tip = `Hold ${keys.use} to brace the stand until the clamp catches`;
    } else if (!state.settings.desk && state.pastFaults.length === 1 && state.badT > 0 && state.badT < 7) {
      tip = `Something broke! Walk close to amps to hear each one up close (ignore the singer) and hold ${keys.use}`;
    } else if (state.pastFaults.length < 3 && state.roadie.carryingPlug) {
      tip = 'Run the plug to the power strip at the side of the stage';
    }
    tipEl.hidden = !tip;
    setText(tipEl, tip);
  }

  private renderReport(rep: NonNullable<ShowState['report']>): void {
    setText(el('paperTitle'), NAMES.paper);
    setText(el('rSong'), rep.songLine);
    setText(el('rHead'), rep.headline);
    setText(el('rSub'), rep.subhead);
    setText(el('rAlso'), rep.alsoLine);
    setText(el('rStars'), rep.starsLine);
    setText(el('rNote'), rep.note);
    const slip = el('slip');
    const rows = [...rep.slip, [rep.totalLabel, rep.totalValue] as const];
    slip.replaceChildren(
      ...rows.map(([label, val], idx) => {
        const row = document.createElement('div');
        if (idx === rows.length - 1) row.className = 'sum';
        const dt = document.createElement('dt');
        const dd = document.createElement('dd');
        dt.textContent = label;
        dd.textContent = val;
        row.append(dt, dd);
        return row;
      }),
    );
    el<HTMLButtonElement>('againBtn').focus({ preventScroll: true });
  }
}
