// What is in OTHER's case tonight. It is the one track that changes between shows, so it is the one that loads late.

import type { ClubMixer } from '../audio/mixer.ts';
import type { ShowState } from '../sim/show.ts';

export class OtherCase {
  constructor(private readonly mixer: ClubMixer, private readonly state: ShowState) {}

  /** Sends for the sound of the instrument on stage. */
  open(): void {
    const { mixer, state } = this;
    const kind = state.otherActive;
    if (mixer.custom || !mixer.ready) return;
    const here = mixer.library.other === kind;
    const arrived = mixer.library.fetchOther(kind);
    // Only the loudness map changes with it. setSong would also undo what the show has plugged in where.
    if (here) {
      state.song = mixer.shippedSongSpec();
      return;
    }
    void arrived.then((loaded) => {
      if (state.otherActive !== kind || mixer.custom) return;
      if (!loaded) state.otherActive = mixer.library.other;
      state.song = mixer.shippedSongSpec();
    });
  }

  /** The song starts now. If the new sound is still on its way, OTHER plays what is already here. */
  songStarts(): void {
    const { mixer, state } = this;
    if (mixer.custom || mixer.library.other === state.otherActive) return;
    state.otherActive = mixer.library.other;
    this.open();
  }

  /** After a show OTHER packs something else, and there is time to load it. */
  showOver(): void {
    this.state.otherActive = this.state.otherNext;
    this.open();
  }
}
