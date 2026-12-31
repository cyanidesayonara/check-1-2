// Which song is in memory: that of the venue on the poster, with tonight's instrument for OTHER.

import type { ClubMixer } from '../audio/mixer.ts';
import type { ShowState } from '../sim/show.ts';

export interface HouseHooks {
  loading: (ready: boolean, share: number, failed?: boolean) => void;
  /** The song of the venue on the poster is here. */
  arrived: () => void;
  failed: () => void;
}

export class HouseSong {
  /** The venue whose song is on its way. */
  private coming: ShowState['venue'] | null = null;

  constructor(private readonly mixer: ClubMixer, private readonly state: ShowState, private readonly hooks: HouseHooks) {
    mixer.onProgress = (share) => { if (!mixer.ready) hooks.loading(false, share); };
  }

  /** After another venue is chosen: sends for its song, or only for OTHER's instrument if the song is here. */
  open(): void {
    const { mixer, state } = this;
    if (mixer.library.venue === state.venue) {
      this.packOther();
      this.hooks.loading(true, 1);
      return;
    }
    if (this.coming === state.venue) return;
    const venue = (this.coming = state.venue);
    this.hooks.loading(mixer.ready, 0);
    mixer.loadSong(state.otherActive).then((loaded) => {
      if (!loaded) return;
      this.coming = null;
      this.packOther();
      this.hooks.loading(true, 1);
      this.hooks.arrived();
    }, () => {
      if (this.coming !== venue) return;
      this.coming = null;
      this.hooks.loading(false, 0, true);
      this.hooks.failed();
    });
  }

  /** Sends for the sound of the instrument on stage. */
  packOther(): void {
    const { mixer, state } = this;
    const kind = state.otherActive;
    if (mixer.custom || mixer.library.other === kind || !mixer.library.venue) return;
    void mixer.library.fetchOther(kind).then((loaded) => {
      if (state.otherActive !== kind || mixer.custom || loaded || mixer.library.venue !== state.venue) return;
      state.otherActive = mixer.library.other;
    });
  }

  /** The song starts now. If the new sound is still on its way, OTHER plays what is already here. */
  songStarts(): void {
    const { mixer, state } = this;
    if (mixer.custom || mixer.library.other === state.otherActive) return;
    state.otherActive = mixer.library.other;
    this.packOther();
  }

  /** After a show OTHER packs something else, and there is time to load it. */
  showOver(): void {
    this.state.otherActive = this.state.otherNext;
    this.packOther();
  }
}
