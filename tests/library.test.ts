import { afterEach, describe, expect, it, vi } from 'vitest';
import { SongLibrary } from '../src/audio/library.ts';

/** A browser with a network that fails as often as it is told to, and arrives in the order a test decides. */
function fakeBrowser(failures: number) {
  const asked: string[] = [];
  const doors = new Map<string, () => void>();
  let left = failures;
  vi.stubGlobal('fetch', async (url: string) => {
    asked.push(url);
    if (left-- > 0) throw new Error('offline');
    const slow = /theremin/.test(url);
    if (slow) await new Promise<void>((open) => doors.set('theremin', open));
    return { ok: true, arrayBuffer: async () => new ArrayBuffer(8) };
  });
  vi.stubGlobal('OfflineAudioContext', class {
    async decodeAudioData() { return { numberOfChannels: 1, sampleRate: 100, getChannelData: () => new Float32Array(400).fill(0.5) }; }
  });
  return { asked, doors };
}

afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

describe('loading the song', () => {
  it('asks again when the network drops for a moment, and loads one instrument for OTHER', async () => {
    vi.useFakeTimers();
    const { asked } = fakeBrowser(2);
    const lib = new SongLibrary();
    let share = 0;
    const loading = lib.loadSong('cellar', 'keytar', (p) => { share = p; });
    await vi.runAllTimersAsync();
    await loading;
    expect(share).toBe(1);
    expect(new Set(asked.filter((u) => /other-/.test(u))).size).toBe(1);
    expect(lib.other).toBe('keytar');
  });

  it('gives up after a few tries, so the player is told', async () => {
    vi.useFakeTimers();
    fakeBrowser(1000);
    const loading = new SongLibrary().loadSong('cellar', 'keytar', () => {}).then(() => 'loaded', () => 'told');
    await vi.runAllTimersAsync();
    expect(await loading).toBe('told');
  });

  it('keeps the last instrument asked for, whichever arrives first', async () => {
    const { doors } = fakeBrowser(0);
    const lib = new SongLibrary();
    await lib.loadSong('cellar', 'accordion', () => {});
    const slow = lib.fetchOther('theremin');
    await vi.waitFor(() => expect(doors.has('theremin')).toBe(true));
    expect(await lib.fetchOther('accordion')).toBe(true);
    doors.get('theremin')!();
    expect(await slow).toBe(false);
    expect(lib.other).toBe('accordion');
  });

  it('fetches only the song of the venue on the poster, and the effects once', async () => {
    const { asked } = fakeBrowser(0);
    const lib = new SongLibrary();
    await lib.loadSong('cellar', 'accordion', () => {});
    expect(asked.some((u) => /ballroom|festival/.test(u))).toBe(false);
    asked.length = 0;
    await lib.loadSong('ballroom', 'keytar', () => {});
    expect(asked).toHaveLength(6);
    expect(asked.every((u) => u.includes('/ballroom/'))).toBe(true);
    expect([lib.venue, lib.other]).toEqual(['ballroom', 'keytar']);
  });

  it('keeps the last venue chosen, whichever song arrives first', async () => {
    const { doors } = fakeBrowser(0);
    const lib = new SongLibrary();
    const slow = lib.loadSong('ballroom', 'theremin', () => {});
    await vi.waitFor(() => expect(doors.has('theremin')).toBe(true));
    expect(await lib.loadSong('festival', 'accordion', () => {})).toBe(true);
    doors.get('theremin')!();
    expect(await slow).toBe(false);
    expect([lib.venue, lib.other]).toEqual(['festival', 'accordion']);
  });
});
