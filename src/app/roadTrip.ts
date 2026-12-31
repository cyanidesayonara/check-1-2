// The drive to a new town, once each time the tour moves on. Any press is a shortcut.

import { fill } from '../sim/roster.ts';
import { REUNION_ROAD, ROAD, ROAD_S, roadLine, type RoadTalk } from '../sim/road.ts';
import type { ShowState, VenueId } from '../sim/show.ts';
import type { ClubHud } from '../ui/hud.ts';
import type { ClubView } from '../view/club.ts';

/** The press that started the drive must not end it. */
const GUARD_S = 0.4;
/** How loud the tires are, on the scale of rain. */
const TIRES = 0.22;

export interface RoadTripDeps {
  state: ShowState;
  hud: () => ClubHud;
  view: ClubView;
  tires: (share: number) => void;
  /** The van is there. */
  arrive: () => void;
}

export class RoadTrip {
  /** Off while the game is being tested, where a show has to start at once. */
  enabled = window.location.hash !== '#debug' && !window.matchMedia('(prefers-reduced-motion:reduce)').matches;
  private parkedAt: VenueId | null = null;
  private talk: RoadTalk | null = null;
  private t = 0;
  private said = -1;

  constructor(private readonly d: RoadTripDeps) {
    window.addEventListener('pointerdown', () => this.skip());
  }

  get active(): boolean { return this.talk !== null; }

  /** True when there is a drive first. The show starts when it is over. */
  leave(): boolean {
    const { venue, reunion } = this.d.state;
    // The first show of an evening in the cellar is a new player's first show. They have waited long enough.
    const home = this.parkedAt === null && venue === 'cellar';
    if (!this.enabled || this.parkedAt === venue) return false;
    this.parkedAt = venue;
    if (home) return false;
    this.talk = { ...ROAD[venue], ...(reunion ? REUNION_ROAD : {}) };
    this.t = 0;
    this.said = -1;
    this.d.tires(TIRES);
    this.d.hud().showCaption(`${this.talk.sign}, ${this.talk.km} km`, 2.6, true);
    return true;
  }

  claimKey(e: KeyboardEvent): boolean {
    if (!this.active || e.metaKey || e.ctrlKey || e.altKey) return false;
    e.preventDefault();
    if (!e.repeat) this.skip();
    return true;
  }

  skip(): void {
    if (this.active && this.t > GUARD_S) this.t = ROAD_S;
  }

  step(dt: number): void {
    const { talk } = this, { hud, state, view } = this.d;
    if (!talk) return;
    this.t += dt;
    if (this.t >= ROAD_S) {
      this.talk = null;
      this.d.tires(0);
      hud().showCaption('', 0);
      this.d.arrive();
      return;
    }
    const n = roadLine(this.t);
    if (n !== this.said) {
      this.said = n;
      const { who, text } = talk.lines[n]!;
      hud().showCaption(who === 'roof' ? text : `${state.cast[who].short}: \u201c${fill(text, state.cast)}\u201d`, 2.6);
    }
    hud().film(dt);
    view.renderRoad(state, talk, this.t, dt);
  }
}
