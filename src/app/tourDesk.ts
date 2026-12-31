// Where the tour stands: which venue is on the poster, what is in the pocket, and what last night left behind.

import {
  createTourProgress, recordGigResult, setVenue, tourComplete, type Pocket, type ShowState, type TourProgress, type VenueId,
} from '../sim/show.ts';
import type { ClubHud } from '../ui/hud.ts';
import { renderFreshStickers } from '../ui/review.ts';
import { loadTour, saveTour } from './storage.ts';

export class TourDesk {
  tour: TourProgress = loadTour();

  constructor(private readonly state: ShowState, private readonly hud: () => ClubHud, private readonly venueChanged: () => void) {
    state.pocket = this.tour.pocket;
  }

  sync(unlockedNext: VenueId | null = null, lockedHint: VenueId | null = null): void {
    this.hud().syncTour(this.state, this.tour, unlockedNext, lockedHint);
  }

  /** Puts a venue on the poster. False when the tour is not there yet. */
  choose(id: VenueId, force = false): boolean {
    if (!force && !this.tour.unlocked[id]) {
      this.sync(null, id);
      return false;
    }
    setVenue(this.state, id);
    this.venueChanged();
    this.sync();
    return true;
  }

  pocket(p: Pocket): void {
    this.state.pocket = this.tour.pocket = p;
    saveTour(this.tour);
    this.sync();
  }

  reunion(on: boolean): void {
    this.state.reunion = on && tourComplete(this.tour);
    this.sync();
  }

  record(): void {
    const { report, watch, tutorial, venue, reunion } = this.state;
    if (!report || watch || tutorial) return;
    const res = recordGigResult(this.tour, venue, { ...report, reunion });
    this.tour = res.tour;
    saveTour(this.tour);
    renderFreshStickers(venue, res.fresh);
    this.sync(res.unlockedNext);
  }

  /** True once: when the tour is over and nobody has read the last page. */
  takeEnding(): boolean {
    if (!tourComplete(this.tour) || this.tour.ended) return false;
    this.tour.ended = true;
    saveTour(this.tour);
    return true;
  }

  wipe(): void {
    this.tour = createTourProgress();
    saveTour(this.tour);
    this.state.reunion = false;
    this.state.pocket = this.tour.pocket;
    this.choose('cellar', true);
  }
}
