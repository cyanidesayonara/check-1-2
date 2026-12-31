// The pages around a show: title, poster, settings, the sticker case and the singer's memoirs. One is open at a time.
// Imports only src/sim (tools/check.mjs).

import { HABITS } from '../sim/habits.ts';
import { fill, GEAR, PLAYERS } from '../sim/roster.ts';
import {
  onStageTonight, POCKET_TEXT, POCKETS, pocketHint, pocketUnlocked, roadieRank, tourComplete, tourStickers, tourTotalStars, VENUES,
  type Pocket, type ShowSettings, type ShowState, type TourProgress,
} from '../sim/show.ts';
import { memoirs } from './ending.ts';
import { renderStickerPage } from './stickers.ts';
import { fmtEur } from './tour.ts';

export type Page = 'title' | 'poster' | 'settings' | 'case' | 'ending';
export interface MenuCallbacks {
  onStartShow: () => void;
  onRerollBand: () => void;
  onCycleOther: () => void;
  onPocket: (pocket: Pocket) => void;
  onReunion: (on: boolean) => void;
  onWipe: () => void;
  onToggleSetting: (key: keyof ShowSettings) => void;
  onToggleMute: () => void;
  onToggleRumble: () => void;
}

const el = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const put = (id: string, text: string) => { const e = el(id); if (e.textContent !== text) e.textContent = text; };
/** Pages that lie on top of whatever was open. */
const LAID_ON: readonly Page[] = ['settings', 'case', 'ending'];
/** Milliseconds in which "start all over" has to be pressed a second time. */
const SURE_MS = 4000;

const SETTING_TEXT: Record<keyof ShowSettings, readonly [on: string, off: string]> = {
  desk: ['Desk: on (shows faults)', 'Desk: off (by ear)'],
  captions: ['Captions: on', 'Captions: off'],
  naming: ['Hints: name it', 'Hints: vague'],
  pointing: ['Pointing singer: on', 'Pointing singer: off'],
};

export class Menus {
  page: Page = 'title';
  private under: Page = 'title';
  private mode: ShowState['mode'] = 'title';
  private wipeT = 0;
  /** The song of the venue on the poster never arrived. */
  private broken = false;

  constructor(private readonly cb: MenuCallbacks) {
    el('startBtn').onclick = () => (this.broken ? location.reload() : this.open('poster'));
    el('caseBtn').onclick = () => this.open('case');
    el('endingBtn').onclick = () => this.open('ending');
    el('loadInBtn').onclick = () => (this.broken ? location.reload() : cb.onStartShow());
    el('rerollBtn').onclick = () => cb.onRerollBand();
    el('otherBtn').onclick = () => cb.onCycleOther();
    el('muteBtn').onclick = () => cb.onToggleMute();
    el('rumbleBtn').onclick = () => cb.onToggleRumble();
    el('wipeBtn').onclick = () => this.wipe();
    for (const b of document.querySelectorAll<HTMLButtonElement>('.backBtn')) b.onclick = () => this.back();
    for (const b of document.querySelectorAll<HTMLButtonElement>('[data-open=settings]')) b.onclick = () => this.open('settings');
    for (const b of document.querySelectorAll<HTMLButtonElement>('[data-setting]')) b.onclick = () => cb.onToggleSetting(b.dataset.setting as keyof ShowSettings);
    for (const b of document.querySelectorAll<HTMLButtonElement>('[data-tour]')) b.onclick = () => cb.onReunion(b.dataset.tour === 'reunion');
  }

  open(page: Page): void {
    if (LAID_ON.includes(page) && !LAID_ON.includes(this.page)) this.under = this.page;
    this.page = page;
    const sheet = el(`${page}Sheet`);
    sheet.scrollTop = 0;
    this.sync();
    if (page !== 'title') sheet.querySelector<HTMLButtonElement>('button.main')?.focus({ preventScroll: true });
    else (document.activeElement as HTMLElement | null)?.blur?.();
  }

  /** One page back. False on the title, where there is nowhere to go back to. */
  back(): boolean {
    if (this.page === 'title') return false;
    this.open(LAID_ON.includes(this.page) ? this.under : 'title');
    return true;
  }

  /** The page that lies on top of a show, a review or the title, or null. */
  get laidOn(): HTMLElement | null {
    return LAID_ON.includes(this.page) ? el(`${this.page}Sheet`) : null;
  }

  sync(mode = this.mode): void {
    this.mode = mode;
    const lies = LAID_ON.includes(this.page), base = lies ? this.under : this.page;
    for (const p of ['title', 'poster'] as const) el(`${p}Sheet`).hidden = mode !== 'title' || base !== p;
    for (const p of LAID_ON) el(`${p}Sheet`).hidden = this.page !== p;
  }

  setLoading(ready: boolean, share: number, failed: boolean): void {
    const [load, watch, start] = ['loadInBtn', 'watchBtn', 'startBtn'].map((id) => el<HTMLButtonElement>(id)) as [HTMLButtonElement, HTMLButtonElement, HTMLButtonElement];
    // Another venue may still have its song, so nothing here may outlast the next one that loads.
    this.broken = failed;
    if (failed) {
      for (const b of [load, start]) b.textContent = 'Audio failed to load. Reload';
      put('watchBtn', 'No tracks');
      return;
    }
    start.textContent = 'Start the show';
    load.textContent = ready ? 'Load in' : `Tuning up\u2026 ${Math.round(share * 100)}%`;
    watch.textContent = ready ? 'Just watch' : 'Tuning up\u2026';
  }

  syncPoster(state: ShowState, tour: TourProgress): void {
    const venue = VENUES[state.venue], cast = state.cast;
    put('tonightWhere', `${state.reunion ? 'Reunion night' : 'Tonight'} at ${venue.name}`);
    put('tonightName', cast.band.name);
    el('tonightName').classList.toggle('hand', cast.band.hand);
    put('tonightSong', state.song.custom ? `playing \u201c${state.song.title}\u201d, which is yours` : `playing \u201c${state.song.title}\u201d`);
    el('tonightWho').replaceChildren(...PLAYERS.filter((k) => onStageTonight(state, k)).map((k) => {
      const item = document.createElement('i'), part = document.createElement('small');
      part.textContent = k === 'other' ? '' : GEAR[k].short.toLowerCase();
      item.append(k === 'other' ? 'OTHER' : cast[k].name, ' ', part);
      return item;
    }));
    put('habitName', `About ${cast.vocals.short}`);
    put('habitText', fill(HABITS[cast.vocals.habit].text, cast));
    put('placeName', `About ${venue.short === 'Mudfest' ? 'the field' : 'the room'}`);
    put('placeText', venue.trick);
    put('otherBtn', `OTHER plays: ${state.otherPick === 'random' ? 'whatever is in the case' : state.otherActive}`);

    const row = el('pocketRow'), had = row.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset.pocket : undefined;
    row.replaceChildren(...POCKETS.map((p) => {
      const b = document.createElement('button'), open = pocketUnlocked(tour, p);
      b.type = 'button';
      b.dataset.pocket = p;
      b.textContent = open ? POCKET_TEXT[p][0] : 'Not yet';
      b.className = `${p === state.pocket ? 'active' : ''}${open ? '' : ' locked'}`;
      b.setAttribute('aria-pressed', String(p === state.pocket));
      b.onclick = () => { if (open) this.cb.onPocket(p); else put('pocketNote', pocketHint(p)); };
      return b;
    }));
    if (had) row.querySelector<HTMLButtonElement>(`[data-pocket="${had}"]`)?.focus();
    put('pocketNote', POCKET_TEXT[state.pocket][1]);
  }

  syncTour(state: ShowState, tour: TourProgress): void {
    const done = tourComplete(tour);
    el('tourPick').hidden = !done;
    for (const b of document.querySelectorAll<HTMLButtonElement>('[data-tour]')) b.setAttribute('aria-pressed', String((b.dataset.tour === 'reunion') === state.reunion));
    renderStickerPage(el('stickers'), tour);
    put('caseRank', `${roadieRank(tour)}`);
    put('caseTally', `${tour.gigsPlayed} ${tour.gigsPlayed === 1 ? 'show' : 'shows'}, ${tourTotalStars(tour)} of 15 stars, ${tourStickers(tour)} of 9 stickers. Your running tab is ${fmtEur(tour.netEur)}.`);
    el('endingBtn').hidden = !done;
    const m = memoirs(state.cast, tour);
    put('endWhat', m.what);
    put('endTitle', m.title);
    el('endText').replaceChildren(...m.text.map((t) => { const p = document.createElement('p'); p.textContent = t; return p; }));
    put('endCredits', m.credits);
    put('endNews', m.news);
  }

  syncSettings(settings: ShowSettings): void {
    for (const b of document.querySelectorAll<HTMLButtonElement>('[data-setting]')) {
      const key = b.dataset.setting as keyof ShowSettings;
      b.textContent = SETTING_TEXT[key][settings[key] ? 0 : 1];
      b.setAttribute('aria-pressed', String(settings[key]));
    }
  }

  syncSound(muted: boolean, rumble: boolean): void {
    put('muteBtn', `Sound: ${muted ? 'off' : 'on'}`);
    put('rumbleBtn', `Rumble: ${rumble ? 'on' : 'off'}`);
  }

  private wipe(): void {
    if (performance.now() - this.wipeT > SURE_MS) {
      this.wipeT = performance.now();
      put('wipeBtn', 'Sure? Peels off every sticker');
      setTimeout(() => put('wipeBtn', 'Start all over'), SURE_MS);
      return;
    }
    this.wipeT = 0;
    put('wipeBtn', 'Start all over');
    this.cb.onWipe();
  }
}
