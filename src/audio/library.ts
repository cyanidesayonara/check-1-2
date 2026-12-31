// What the game keeps in memory: the song of one venue, one instrument for OTHER, and the effects.

import { OTHERS, type OtherInstrument, type PlayerKind } from '../sim/roster.ts';
import type { VenueId } from '../sim/show.ts';
import { ONE_TWO_URL, SFX_URLS, SONG_URLS, type RecordedCue } from './files.ts';
import { envelopeOf } from './tracks.ts';

/** Waits in milliseconds before asking again for a file that did not arrive. Phones lose the network for a moment. */
const RETRY_MS = [400, 1500] as const;
/** Files on their way at the same time. */
const AT_ONCE = 3;

const HOUSE = ['drums', 'bass', 'guitar', 'piano', 'vocals'] as const;

export class SongLibrary {
  /** Decoded, a song is well over 100 MB, so only the venue on the poster has one here. */
  tracks: Partial<Record<PlayerKind, AudioBuffer>> = {};
  readonly sfx: Partial<Record<RecordedCue, AudioBuffer>> = {};
  oneTwo: AudioBuffer | null = null;
  /** The venue whose song is in memory, or null while one is on its way. */
  venue: VenueId | null = null;
  /** The instrument in memory. Each is 20 MB once decoded, so only one stays. */
  other: OtherInstrument = OTHERS[0];
  private wanted: OtherInstrument | null = null;
  /** Counts the songs asked for, so a slow one cannot replace the one asked for after it. */
  private ask = 0;
  private readonly envelopes = new WeakMap<AudioBuffer, Float32Array>();

  private async decodeUrl(url: string): Promise<AudioBuffer> {
    for (let attempt = 0; ; attempt++) {
      try {
        const res = await fetch(url);
        if (!res.ok) throw new Error(`${res.status} for ${url}`);
        return await new OfflineAudioContext(1, 1, 44100).decodeAudioData(await res.arrayBuffer());
      } catch (err) {
        const wait = RETRY_MS[attempt];
        if (wait === undefined) throw err;
        await new Promise((done) => setTimeout(done, wait));
      }
    }
  }

  private async run(queue: (() => Promise<void>)[], onProgress: (share: number) => void, alive: () => boolean): Promise<void> {
    const total = queue.length;
    let done = 0;
    const worker = async () => {
      for (let job = queue.shift(); job && alive(); job = queue.shift()) {
        await job();
        if (alive()) onProgress(++done / total);
      }
    };
    await Promise.all(Array.from({ length: AT_ONCE }, worker));
  }

  /** The song of a venue, and the effects the first time. False when another venue was chosen meanwhile. */
  async loadSong(venue: VenueId, other: OtherInstrument, onProgress: (share: number) => void): Promise<boolean> {
    const mine = ++this.ask, urls = SONG_URLS[venue], next: Partial<Record<PlayerKind, AudioBuffer>> = {};
    // The old song goes first. A phone may not have room for two.
    this.tracks = {};
    this.venue = null;
    this.wanted = null;
    const queue = HOUSE.map((k) => async () => { next[k] = await this.decodeUrl(urls[k]); });
    queue.push(async () => { next.other = await this.decodeUrl(urls[other]); });
    if (!this.oneTwo) queue.push(async () => { this.oneTwo = await this.decodeUrl(ONE_TWO_URL); });
    for (const [name, url] of Object.entries(SFX_URLS) as [RecordedCue, string][]) {
      if (!this.sfx[name]) queue.push(async () => { this.sfx[name] = await this.decodeUrl(url); });
    }
    await this.run(queue, onProgress, () => mine === this.ask);
    if (mine !== this.ask) return false;
    this.tracks = next;
    this.other = other;
    this.venue = venue;
    return true;
  }

  /** Swaps OTHER's instrument. False when a newer wish came in meanwhile, or the file never arrived. */
  async fetchOther(kind: OtherInstrument): Promise<boolean> {
    const venue = this.venue;
    if (!venue) return false;
    this.wanted = kind;
    if (this.other === kind) return true;
    try {
      const buffer = await this.decodeUrl(SONG_URLS[venue][kind]);
      if (this.wanted !== kind || this.venue !== venue) return false;
      this.tracks.other = buffer;
      this.other = kind;
      return true;
    } catch {
      return false;
    }
  }

  /** Measured once for each track: it means reading every sample, and a soundcheck tap needs it at once. */
  envelope(buffer: AudioBuffer): Float32Array {
    let env = this.envelopes.get(buffer);
    if (!env) this.envelopes.set(buffer, (env = envelopeOf(buffer)));
    return env;
  }
}
