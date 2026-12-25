// A player's own song: read on this device, and only put on stage between shows.

import type { ClubMixer } from '../audio/mixer.ts';
import { GEAR, type PlayerKind } from '../sim/roster.ts';
import { setSong, type ShowState } from '../sim/show.ts';
import { createShippedSong } from '../sim/song.ts';
import type { ClubHud } from '../ui/hud.ts';

const DEFAULT_NOTE = 'Drop or pick 2 to 6 stems from a Stemma export folder. Files stay on this device.';

type OwnBand = Awaited<ReturnType<ClubMixer['readStems']>>;

export class OwnSong {
  private band: OwnBand | null = null;
  /** Counts the picks, so a slow folder cannot replace the one picked after it. */
  private pick = 0;

  constructor(private readonly mixer: ClubMixer, private readonly state: ShowState, private readonly hud: () => ClubHud) {}

  async read(files: readonly File[]): Promise<void> {
    const mine = ++this.pick;
    this.hud().setCustomStatus('Reading your tracks on this device\u2026', this.band !== null);
    try {
      const band = await this.mixer.readStems(files);
      if (mine !== this.pick) return;
      this.band = band;
      const list = (ks: PlayerKind[]) => ks.map((k) => GEAR[k].short.toLowerCase()).join(', ');
      const note = `On stage (${band.song.title}): ${list(band.booked)}.${band.silent.length ? ` Staying home: ${list(band.silent)}.` : ''}`;
      this.hud().setCustomStatus(note, true);
      if (this.state.mode === 'title') this.takeStage();
    } catch (err) {
      if (mine !== this.pick) return;
      this.hud().setCustomStatus(err instanceof Error ? err.message : 'Could not read those files.', this.band !== null);
    }
  }

  forget(): void {
    this.pick++;
    this.band = null;
    this.hud().setCustomStatus(DEFAULT_NOTE, false);
    this.takeStage();
  }

  /** Puts the right song on stage. The tutorial is about the drums of the house song, whatever was picked. */
  takeStage(tutorial = false): void {
    const own = tutorial ? null : this.band;
    this.mixer.useStems(own?.buffers ?? null);
    if (own && this.state.song !== own.song) setSong(this.state, own.song);
    else if (!own && this.state.song.custom) setSong(this.state, this.mixer.ready ? this.mixer.shippedSongSpec() : createShippedSong());
    this.hud().syncBandCard(this.state);
  }
}
