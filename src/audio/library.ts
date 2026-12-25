// What the game keeps in memory: the house song, one instrument for OTHER, the effects, and how loud each track is when.

import { OTHERS, type OtherInstrument, type PlayerKind } from '../sim/roster.ts';
import { createShippedSong, type SongSpec } from '../sim/song.ts';
import { envelopeOf, OTHER_URLS, SFX_URLS, SONG_URLS, type RecordedCue } from './tracks.ts';

/** Waits in milliseconds before asking again for a file that did not arrive. Phones lose the network for a moment. */
const RETRY_MS = [400, 1500] as const;
/** Files on their way at the same time. */
const AT_ONCE = 3;

const HOUSE = ['drums', 'bass', 'guitar', 'piano', 'vocals'] as const;

export class SongLibrary {
  readonly tracks: Partial<Record<PlayerKind, AudioBuffer>> = {};
  readonly sfx: Partial<Record<RecordedCue, AudioBuffer>> = {};
  oneTwo: AudioBuffer | null = null;
  /** The instrument in memory. Each is 20 MB once decoded, so only one stays. */
  other: OtherInstrument = OTHERS[0];
  private wanted: OtherInstrument | null = null;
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

  async preload(other: OtherInstrument, onProgress: (share: number) => void): Promise<void> {
    const queue: (() => Promise<void>)[] = [
      ...HOUSE.map((k) => async () => { this.tracks[k] = await this.decodeUrl(SONG_URLS[k]); }),
      async () => { this.tracks.other = await this.decodeUrl(OTHER_URLS[other]); this.other = other; },
      async () => { this.oneTwo = await this.decodeUrl(SONG_URLS.onetwo); },
      ...(Object.entries(SFX_URLS) as [RecordedCue, string][]).map(([name, url]) => async () => { this.sfx[name] = await this.decodeUrl(url); }),
    ];
    const total = queue.length;
    let done = 0;
    const worker = async () => {
      for (let job = queue.shift(); job; job = queue.shift()) {
        await job();
        onProgress(++done / total);
      }
    };
    await Promise.all(Array.from({ length: AT_ONCE }, worker));
  }

  /** Swaps OTHER's instrument. False when a newer wish came in meanwhile, or the file never arrived. */
  async fetchOther(kind: OtherInstrument): Promise<boolean> {
    this.wanted = kind;
    if (this.other === kind) return true;
    try {
      const buffer = await this.decodeUrl(OTHER_URLS[kind]);
      if (this.wanted !== kind) return false;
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

  songSpec(): SongSpec {
    const env: Partial<Record<PlayerKind, Float32Array>> = {};
    for (const [k, buffer] of Object.entries(this.tracks) as [PlayerKind, AudioBuffer][]) env[k] = this.envelope(buffer);
    return createShippedSong(env);
  }
}
