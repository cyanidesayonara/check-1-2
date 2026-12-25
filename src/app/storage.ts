// Local and session persistence helpers for tour progress and once-per-session intro playback.

import { createTourProgress, parseTourProgress, type TourProgress } from '../sim/show.ts';

const TOUR_STORAGE_KEY = 'check-1-2.tour.v1';
const SETTINGS_KEY = 'check-1-2.settings.v1';
const INTRO_SEEN_KEY = 'check-1-2.intro.v1';

export function loadTour(): TourProgress {
  try {
    const raw = window.localStorage.getItem(TOUR_STORAGE_KEY);
    return raw ? parseTourProgress(JSON.parse(raw)) : createTourProgress();
  } catch {
    return createTourProgress();
  }
}

export function saveTour(tour: TourProgress): void {
  try {
    window.localStorage.setItem(TOUR_STORAGE_KEY, JSON.stringify(tour));
  } catch { /* private mode or storage blocked */ }
}

export interface SavedSettings { desk?: boolean; captions?: boolean; naming?: boolean; pointing?: boolean; muted?: boolean; rumble?: boolean }

/** Whoever needs the desk or no rumble should have to say so once. */
export function loadSettings(): SavedSettings {
  try {
    const raw: unknown = JSON.parse(window.localStorage.getItem(SETTINGS_KEY) ?? '{}');
    if (!raw || typeof raw !== 'object') return {};
    return Object.fromEntries(Object.entries(raw).filter(([, v]) => typeof v === 'boolean'));
  } catch {
    return {};
  }
}

export function saveSettings(settings: SavedSettings): void {
  try {
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch { /* private mode or storage blocked */ }
}

export function seenIntro(): boolean {
  try {
    return window.sessionStorage.getItem(INTRO_SEEN_KEY) === '1';
  } catch {
    return false;
  }
}

export function markIntroSeen(): void {
  try {
    window.sessionStorage.setItem(INTRO_SEEN_KEY, '1');
  } catch { /* private mode or storage blocked */ }
}
