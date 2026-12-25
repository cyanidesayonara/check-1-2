// Asset URLs, waveform activity envelopes and local Stemma file decoding helpers.

import { fitTo, planFit } from './fit.ts';
import type { OtherInstrument, PlayerKind } from '../sim/roster.ts';
import type { SfxName } from '../sim/show.ts';
import { ACTIVITY_HZ, type SongSection, type SongSpec } from '../sim/song.ts';
import { band as detectBand, levels as stemLevels, songsIn, type Picked, type Track } from './stems.ts';

/** Maximum song duration accepted from a custom folder, in seconds. */
const MAX_CUSTOM_SONG_S = 240;
/** Minimum song duration accepted from a custom folder, in seconds. */
const MIN_CUSTOM_SONG_S = 20;

export const SONG_URLS: Record<Exclude<PlayerKind, 'other'> | 'onetwo', string> = {
  drums: new URL('../../assets/song/drums.mp3', import.meta.url).href,
  bass: new URL('../../assets/song/bass.mp3', import.meta.url).href,
  guitar: new URL('../../assets/song/guitar.mp3', import.meta.url).href,
  piano: new URL('../../assets/song/keys.mp3', import.meta.url).href,
  vocals: new URL('../../assets/song/vocals.mp3', import.meta.url).href,
  onetwo: new URL('../../assets/song/one-two.mp3', import.meta.url).href,
};

export const OTHER_URLS: Record<OtherInstrument, string> = {
  accordion: new URL('../../assets/song/other-accordion.mp3', import.meta.url).href,
  harmonica: new URL('../../assets/song/other-harmonica.mp3', import.meta.url).href,
  theremin: new URL('../../assets/song/other-theremin.mp3', import.meta.url).href,
  keytar: new URL('../../assets/song/other-keytar.mp3', import.meta.url).href,
};

export type RecordedCue = Exclude<SfxName, 'onetwo' | 'clip'>;
export const SFX_URLS: Record<RecordedCue, string> = {
  step: new URL('../../assets/sfx/step.mp3', import.meta.url).href,
  case: new URL('../../assets/sfx/case.mp3', import.meta.url).href,
  plug: new URL('../../assets/sfx/plug.mp3', import.meta.url).href,
  pop: new URL('../../assets/sfx/pop.mp3', import.meta.url).href,
  thump: new URL('../../assets/sfx/thump.mp3', import.meta.url).href,
  tap: new URL('../../assets/sfx/tap.mp3', import.meta.url).href,
  sticks: new URL('../../assets/sfx/sticks.mp3', import.meta.url).href,
  splat: new URL('../../assets/sfx/splat.mp3', import.meta.url).href,
  boo: new URL('../../assets/sfx/boo.mp3', import.meta.url).href,
  cheer: new URL('../../assets/sfx/cheer.mp3', import.meta.url).href,
  roadieCheck: new URL('../../assets/sfx/roadie-check.mp3', import.meta.url).href,
  squeak: new URL('../../assets/sfx/squeak.mp3', import.meta.url).href,
};

export function envelopeOf(buffer: AudioBuffer): Float32Array {
  const ch0 = buffer.getChannelData(0);
  const ch1 = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : null;
  const win = Math.max(1, Math.round(buffer.sampleRate / ACTIVITY_HZ));
  const out = new Float32Array(Math.ceil(ch0.length / win));
  let max = 0;
  for (let i = 0; i < out.length; i++) {
    let sum = 0;
    let count = 0;
    const end = Math.min(ch0.length, (i + 1) * win);
    for (let k = i * win; k < end; k += 6) {
      const s = ch1 ? ((ch0[k] ?? 0) + (ch1[k] ?? 0)) * 0.5 : (ch0[k] ?? 0);
      sum += s * s;
      count++;
    }
    const rms = Math.sqrt(sum / Math.max(1, count));
    out[i] = rms;
    if (rms > max) max = rms;
  }
  if (max > 0) {
    for (let i = 0; i < out.length; i++) out[i] = (out[i] ?? 0) / max;
  }
  return out;
}

/** Deterministic synthetic room impulse response tuned per venue (cellar, ballroom, open festival). */
export function buildVenueImpulse(ctx: AudioContext, reverbS: number, decay: number): AudioBuffer {
  const irLen = Math.max(128, Math.round(ctx.sampleRate * reverbS));
  const ir = ctx.createBuffer(2, irLen, ctx.sampleRate);
  let seed = 19;
  for (let ch = 0; ch < 2; ch++) {
    const data = ir.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < irLen; i++) {
      seed = (seed * 16807) % 2147483647;
      lp += ((seed / 2147483647) * 2 - 1 - lp) * 0.48;
      data[i] = lp * Math.exp((-i / ctx.sampleRate) * decay);
    }
  }
  return ir;
}

function monoDownmix(buffer: AudioBuffer): Float32Array {
  const left = buffer.getChannelData(0);
  if (buffer.numberOfChannels < 2) return left;
  const right = buffer.getChannelData(1);
  const mono = new Float32Array(left.length);
  for (let i = 0; i < left.length; i++) mono[i] = ((left[i] ?? 0) + (right[i] ?? 0)) * 0.5;
  return mono;
}

function deriveCustomSections(levels: Partial<Record<PlayerKind, Float32Array>>, len: number): { sections: SongSection[]; moments: SongSection[] } {
  const sliceCount = Math.max(4, Math.min(10, Math.round(len / 16)));
  const span = len / sliceCount;
  const energies: number[] = [];
  for (let s = 0; s < sliceCount; s++) {
    const a = Math.floor(s * span * ACTIVITY_HZ);
    const b = Math.ceil((s + 1) * span * ACTIVITY_HZ);
    let sum = 0;
    let n = 0;
    for (const arr of Object.values(levels)) {
      if (!arr) continue;
      for (let i = a; i < b && i < arr.length; i++) { sum += arr[i] ?? 0; n++; }
    }
    energies.push(n > 0 ? sum / n : 0);
  }
  const sorted = [...energies].sort((x, y) => x - y);
  const median = sorted[Math.floor(sorted.length * 0.55)] ?? 0.4;
  const sections: SongSection[] = energies.map((e, idx) => ({
    name: idx === 0 ? 'Start' : e > median * 1.08 ? 'Big bit' : 'Quiet bit',
    t: idx * span,
    end: Math.min(len, (idx + 1) * span),
  }));
  const moments = sections.filter((s, idx) => idx > 0 && s.name === 'Big bit');
  if (moments.length === 0 && sections[1]) moments.push(sections[1]);
  return { sections, moments };
}

export async function decodeStemmaSelection(
  ctx: AudioContext,
  files: readonly File[],
): Promise<{ song: SongSpec; buffers: Partial<Record<PlayerKind, AudioBuffer>>; booked: PlayerKind[]; silent: PlayerKind[] }> {
  const picked: Picked<File>[] = files.map((f) => ({
    path: (f as File & { webkitRelativePath?: string }).webkitRelativePath || f.name,
    file: f,
  }));
  const chosen = songsIn(picked)[0];
  if (!chosen || chosen.tracks.size < 2) {
    throw new Error('Pick 2 to 6 stem files from one song, named vocals, drums, bass, guitar, piano or other.');
  }

  const decoded = new Map<Track, AudioBuffer>();
  const dbMap = new Map<Track, Float32Array>();
  for (const [track, file] of chosen.tracks) {
    const buf = await file.arrayBuffer().then((bytes) => ctx.decodeAudioData(bytes)).catch(() => {
      throw new Error(`This browser could not read ${file.name}.`);
    });
    decoded.set(track, buf);
    dbMap.set(track, stemLevels(monoDownmix(buf), buf.sampleRate));
  }

  const activeTracks = detectBand(dbMap);
  if (activeTracks.length === 0) throw new Error('Those files are silent. Checked twice.');
  const silent = [...chosen.tracks.keys()].filter((t) => !activeTracks.includes(t));
  const maxDuration = Math.max(...activeTracks.map((t) => decoded.get(t)?.duration ?? 0));
  const len = Math.min(maxDuration, MAX_CUSTOM_SONG_S);
  if (len < MIN_CUSTOM_SONG_S) throw new Error('That song is under twenty seconds.');

  const buffers: Partial<Record<PlayerKind, AudioBuffer>> = {};
  const level: Partial<Record<PlayerKind, Float32Array>> = {};
  const plan = planFit(activeTracks.map((t) => decoded.get(t)!), len);
  for (const [i, t] of activeTracks.entries()) {
    const buf = fitTo((channels, length, rate) => ctx.createBuffer(channels, length, rate), decoded.get(t)!, plan.lengths[i]!, plan.mono);
    decoded.delete(t);
    buffers[t] = buf;
    level[t] = envelopeOf(buf);
  }
  const { sections, moments } = deriveCustomSections(level, len);
  const song: SongSpec = {
    title: chosen.title,
    len,
    bpm: 124,
    phase: 0,
    custom: true,
    present: new Set<PlayerKind>(activeTracks),
    sections,
    moments,
    lyrics: [],
    level,
  };
  return { song, buffers, booked: activeTracks, silent };
}
