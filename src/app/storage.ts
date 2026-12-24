// Local and session persistence helpers for tour progress and once-per-session intro playback.

import { createTourProgress, parseTourProgress, type TourProgress } from '../sim/show.ts';

const TOUR_STORAGE_KEY = 'check-1-2.tour.v1';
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
