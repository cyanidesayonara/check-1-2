// Multi-track Web Audio mixer, audible fault chains and recorded CC0 sound effects.
// Imports only src/sim and ./tracks.ts; no DOM, no three.js, no outside network calls (tools/check.mjs).

import type { FaultSound } from '../sim/ears.ts';
import { GEAR, OTHERS, PLAYERS, type OtherInstrument, type PlayerKind } from '../sim/roster.ts';
import { VENUES, type SfxName, type VenueId } from '../sim/show.ts';
import { ACTIVITY_HZ, createShippedSong, type SongSpec } from '../sim/song.ts';
import { buildVenueImpulse, decodeStemmaSelection, envelopeOf, OTHER_URLS, SFX_URLS, SONG_URLS, type RecordedCue } from './tracks.ts';

/** Low-pass cutoff in Hz when a track has gone dull ("blanket on the amp"). */
const DULL_HZ: Partial<Record<PlayerKind, number>> = { drums: 240, guitar: 380, other: 380 };
/** High-pass/low-pass cutoffs and gain drop when the vocal mic droops away from the singer. */
const DROOP_HP_HZ = 760;
const DROOP_LP_HZ = 2400;
const DROOP_GAIN = 0.36;
const CLEAR_HP_HZ = 20;
/** Open low-pass cutoff in Hz when a track is healthy. */
const CLEAR_HZ = 20000;
/** Master output gain when unmuted. */
const MASTER_GAIN = 0.82;
/** Distance in meters within which walking up to an amp boosts its stem. */
const NEAR_RADIUS_M = 3.0;

interface TrackChain {
  baseVolume: number;
  cutGain: GainNode;
  highpass: BiquadFilterNode;
  filter: BiquadFilterNode;
  crackleGain: GainNode;
  nearGain: GainNode;
  analyser: AnalyserNode;
  fault: FaultSound | null;
  nextCrackleT: number;
  peak: number;
}

export class ClubMixer {
  ready = false;
  playing = false;
  muted = false;
  custom = false;
  progress = 0;
  otherKind: OtherInstrument = 'accordion';
  venueId: VenueId = 'cellar';
  onProgress?: (p: number) => void;

  private ctx: AudioContext | null = null;
  private outGain: GainNode | null = null;
  private bandBus: GainNode | null = null;
  private muffleFilter: BiquadFilterNode | null = null;
  private convolver: ConvolverNode | null = null;
  private wetGain: GainNode | null = null;
  private shippedBuffers: Partial<Record<Exclude<PlayerKind, 'other'>, AudioBuffer>> = {};
  private otherBuffers: Partial<Record<OtherInstrument, AudioBuffer>> = {};
  private customBuffers: Partial<Record<PlayerKind, AudioBuffer>> = {};
  private oneTwoBuffer: AudioBuffer | null = null;
  private sfxBuffers: Partial<Record<RecordedCue, AudioBuffer>> = {};
  private sources: AudioBufferSourceNode[] = [];
  private chains: Partial<Record<PlayerKind, TrackChain>> = {};
  private waveScratch = new Float32Array(1024);
  private t0 = 0;
  private held = false;

  private async decodeUrl(url: string): Promise<AudioBuffer> {
    const bytes = await (await fetch(url)).arrayBuffer();
    return new OfflineAudioContext(1, 1, 44100).decodeAudioData(bytes);
  }

  async preload(): Promise<SongSpec> {
    const sfxEntries = Object.entries(SFX_URLS) as [RecordedCue, string][];
    const jobs: (() => Promise<void>)[] = [
      ...(['drums', 'bass', 'guitar', 'piano', 'vocals'] as const).map((k) => async () => {
        this.shippedBuffers[k] = await this.decodeUrl(SONG_URLS[k]);
      }),
      ...OTHERS.map((o) => async () => { this.otherBuffers[o] = await this.decodeUrl(OTHER_URLS[o]); }),
      async () => { this.oneTwoBuffer = await this.decodeUrl(SONG_URLS.onetwo); },
      ...sfxEntries.map(([name, url]) => async () => { this.sfxBuffers[name] = await this.decodeUrl(url); }),
    ];
    let done = 0;
    const total = jobs.length;
    const queue = [...jobs];
    const worker = async () => {
      while (queue.length > 0) {
        const job = queue.shift();
        if (!job) break;
        await job();
        this.progress = ++done / total;
        this.onProgress?.(this.progress);
      }
    };
    await Promise.all([worker(), worker(), worker()]);
    this.ready = true;
    return this.shippedSongSpec();
  }

  shippedSongSpec(): SongSpec {
    const env: Partial<Record<PlayerKind, Float32Array>> = {};
    for (const k of ['drums', 'bass', 'guitar', 'piano', 'vocals'] as const) {
      const b = this.shippedBuffers[k];
      if (b) env[k] = envelopeOf(b);
    }
    const ob = this.otherBuffers[this.otherKind];
    if (ob) env.other = envelopeOf(ob);
    return createShippedSong(env);
  }

  setOtherInstrument(kind: OtherInstrument): SongSpec | null {
    this.otherKind = kind;
    return !this.custom && this.ready ? this.shippedSongSpec() : null;
  }

  setVenue(id: VenueId): void {
    this.venueId = id;
    if (!this.ctx || !this.convolver || !this.wetGain) return;
    const v = VENUES[id];
    this.convolver.buffer = buildVenueImpulse(this.ctx, v.reverbS, v.reverbDecay);
    this.wetGain.gain.setTargetAtTime(v.reverbWet, this.ctx.currentTime, 0.08);
  }

  unlock(): void {
    if (this.ctx) {
      if (!this.held) void this.ctx.resume().catch(() => {});
      return;
    }
    const Ctor = globalThis.AudioContext ?? (globalThis as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    const c = (this.ctx = new Ctor());
    void c.resume().catch(() => {});

    const out = (this.outGain = c.createGain());
    out.gain.value = this.muted ? 0 : MASTER_GAIN;
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 5;
    out.connect(comp);
    comp.connect(c.destination);

    const v = VENUES[this.venueId];
    const bus = (this.bandBus = c.createGain());
    bus.gain.value = 0.74;
    const muffle = (this.muffleFilter = c.createBiquadFilter());
    muffle.type = 'lowpass';
    muffle.frequency.value = CLEAR_HZ;
    const conv = (this.convolver = c.createConvolver());
    conv.buffer = buildVenueImpulse(c, v.reverbS, v.reverbDecay);
    const wet = (this.wetGain = c.createGain());
    wet.gain.value = v.reverbWet;
    bus.connect(muffle);
    muffle.connect(out);
    bus.connect(conv);
    conv.connect(wet);
    wet.connect(out);
  }

  private bufferFor(kind: PlayerKind): AudioBuffer | undefined {
    if (this.custom) return this.customBuffers[kind];
    return kind === 'other' ? this.otherBuffers[this.otherKind] : this.shippedBuffers[kind];
  }

  startSong(present: ReadonlySet<PlayerKind>, initialHealth: (k: PlayerKind) => FaultSound | null, at = 0): void {
    this.stopSong();
    this.unlock();
    const c = this.ctx;
    const bus = this.bandBus;
    if (!c || !bus) return;
    this.t0 = c.currentTime + 0.05 - at;
    this.chains = {};
    const baseVolume = this.custom ? 0.9 : 1.0;

    for (const k of PLAYERS) {
      if (!present.has(k)) continue;
      const buf = this.bufferFor(k);
      if (!buf || buf.duration <= 0) continue;
      const src = c.createBufferSource();
      src.buffer = buf;
      const cutGain = c.createGain();
      const fault = initialHealth(k);
      cutGain.gain.value = fault === 'cut' ? 0 : fault === 'droop' ? baseVolume * DROOP_GAIN : baseVolume;
      const highpass = c.createBiquadFilter();
      highpass.type = 'highpass';
      highpass.frequency.value = fault === 'droop' ? DROOP_HP_HZ : CLEAR_HP_HZ;
      const filter = c.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = fault === 'dull' ? (DULL_HZ[k] ?? 400) : fault === 'droop' ? DROOP_LP_HZ : CLEAR_HZ;
      const crackleGain = c.createGain();
      crackleGain.gain.value = 1;
      const nearGain = c.createGain();
      nearGain.gain.value = 1;
      const panner = c.createStereoPanner();
      panner.pan.value = k === 'vocals' ? 0 : Math.max(-0.7, Math.min(0.7, GEAR[k].home[0] / 6.5));
      const analyser = c.createAnalyser();
      analyser.fftSize = 1024;

      src.connect(cutGain);
      cutGain.connect(highpass);
      highpass.connect(filter);
      filter.connect(crackleGain);
      crackleGain.connect(analyser);
      crackleGain.connect(nearGain);
      nearGain.connect(panner);
      panner.connect(bus);
      src.start(this.t0 + at, at);
      this.sources.push(src);
      this.chains[k] = { baseVolume, cutGain, highpass, filter, crackleGain, nearGain, analyser, fault, nextCrackleT: c.currentTime, peak: 0.05 };
    }
    this.playing = true;
  }

  stopSong(): void {
    for (const s of this.sources) {
      try { s.stop(); } catch { /* stopped */ }
    }
    this.sources = [];
    this.playing = false;
    // The next line check is heard from the stage, wherever the last show left the roadie.
    if (this.ctx) this.muffleFilter?.frequency.setTargetAtTime(CLEAR_HZ, this.ctx.currentTime, 0.05);
  }

  /** The browser is holding the sound back until the player presses something. */
  get blocked(): boolean {
    return !this.held && this.ctx?.state !== 'running';
  }

  fadeOut(seconds = 1.2): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    for (const ch of Object.values(this.chains)) {
      if (ch) ch.cutGain.gain.setTargetAtTime(0, now, seconds / 3);
    }
  }

  currentTime(): number | null {
    if (!this.playing || !this.ctx || this.ctx.state !== 'running') return null;
    return Math.max(0, this.ctx.currentTime - this.t0);
  }

  syncHealth(healthOf: (k: PlayerKind) => FaultSound | null): void {
    const c = this.ctx;
    if (!c || !this.playing) return;
    const now = c.currentTime;
    for (const k of PLAYERS) {
      const ch = this.chains[k];
      if (!ch) continue;
      const how = healthOf(k);
      const targetVol = how === 'cut' ? 0 : how === 'droop' ? ch.baseVolume * DROOP_GAIN : ch.baseVolume;
      if (ch.fault !== how) {
        ch.fault = how;
        ch.cutGain.gain.setTargetAtTime(targetVol, now, how === 'cut' ? 0.008 : 0.025);
        ch.highpass.frequency.setTargetAtTime(how === 'droop' ? DROOP_HP_HZ : CLEAR_HP_HZ, now, 0.03);
        ch.filter.frequency.setTargetAtTime(
          how === 'dull' ? (DULL_HZ[k] ?? 400) : how === 'droop' ? DROOP_LP_HZ : CLEAR_HZ,
          now,
          0.03,
        );
        ch.crackleGain.gain.cancelScheduledValues(now);
        ch.crackleGain.gain.setTargetAtTime(1, now, 0.01);
        ch.nextCrackleT = now;
      }
      if (how === 'crackle') {
        let step = 0;
        while (ch.nextCrackleT < now + 0.22) {
          const seed = Math.abs(Math.sin((ch.nextCrackleT + step++) * 91.7));
          const offDur = 0.03 + seed * 0.12;
          const onDur = 0.03 + ((seed * 7.3) % 1) * 0.15;
          ch.nextCrackleT = Math.max(ch.nextCrackleT, now);
          ch.crackleGain.gain.setValueAtTime(0.04, ch.nextCrackleT);
          ch.crackleGain.gain.setValueAtTime(1.15, ch.nextCrackleT + offDur);
          ch.nextCrackleT += offDur + onDur;
        }
      }
    }
  }

  syncSpace(roadieX: number, roadieZ: number, onStage: boolean, inWings: boolean): void {
    const c = this.ctx;
    if (!c || !this.playing) return;
    const now = c.currentTime;
    const wingsHz = VENUES[this.venueId].wingsHz;
    if (this.muffleFilter) this.muffleFilter.frequency.setTargetAtTime(inWings ? wingsHz : CLEAR_HZ, now, 0.12);
    const nearBy: Partial<Record<PlayerKind, number>> = {};
    let maxNear = 0;
    for (const k of PLAYERS) {
      if (!this.chains[k]) continue;
      const [gx, gz] = GEAR[k].home;
      const prox = onStage ? Math.max(0, 1 - Math.hypot(gx - roadieX, gz - roadieZ) / NEAR_RADIUS_M) : 0;
      nearBy[k] = prox;
      if (prox > maxNear) maxNear = prox;
    }
    for (const k of PLAYERS) {
      const ch = this.chains[k];
      if (!ch) continue;
      const prox = nearBy[k] ?? 0;
      ch.nearGain.gain.setTargetAtTime(1 + prox * 1.75 - (maxNear - prox) * 0.48, now, 0.1);
    }
  }

  meter(kind: PlayerKind): number {
    const ch = this.chains[kind];
    if (!ch || !this.playing || ch.fault === 'cut') return 0;
    ch.analyser.getFloatTimeDomainData(this.waveScratch);
    let sum = 0;
    for (let i = 0; i < this.waveScratch.length; i++) {
      const v = this.waveScratch[i] ?? 0;
      sum += v * v;
    }
    const rms = Math.sqrt(sum / this.waveScratch.length);
    ch.peak = Math.max(rms, ch.peak * 0.9994, 0.02);
    return Math.min(1, (rms / ch.peak) * 1.15);
  }

  inspectTrack(kind: PlayerKind): { active: boolean; fault: FaultSound | null; cutGain: number; filterHz: number } {
    const ch = this.chains[kind];
    if (!ch) return { active: false, fault: null, cutGain: 0, filterHz: 0 };
    return { active: true, fault: ch.fault, cutGain: ch.cutGain.gain.value, filterHz: ch.filter.frequency.value };
  }

  playSfx(name: SfxName, track?: PlayerKind, quiet = false): void {
    this.unlock();
    const c = this.ctx;
    const out = this.outGain;
    if (!c || !out) return;
    if (name === 'onetwo') {
      if (!this.oneTwoBuffer) return;
      const src = c.createBufferSource();
      const g = c.createGain();
      src.buffer = this.oneTwoBuffer;
      g.gain.value = 0.75;
      src.connect(g);
      g.connect(out);
      src.start();
      return;
    }
    if (name === 'clip' && track) {
      const buf = this.bufferFor(track);
      if (!buf) return;
      const env = envelopeOf(buf);
      let startS = 0;
      for (let i = 4; i < env.length; i++) {
        if ((env[i] ?? 0) > 0.25) { startS = i / ACTIVITY_HZ; break; }
      }
      const dur = 0.95;
      const now = c.currentTime;
      const src = c.createBufferSource();
      const g = c.createGain();
      const p = c.createStereoPanner();
      src.buffer = buf;
      p.pan.value = track === 'vocals' ? 0 : Math.max(-0.7, Math.min(0.7, GEAR[track].home[0] / 6.5));
      g.gain.setValueAtTime(0, now);
      g.gain.linearRampToValueAtTime(0.85, now + 0.025);
      g.gain.setValueAtTime(0.85, now + dur - 0.14);
      g.gain.linearRampToValueAtTime(0, now + dur);
      src.connect(g);
      g.connect(p);
      p.connect(this.bandBus ?? out);
      src.start(now, startS, dur + 0.04);
      return;
    }
    const buf = this.sfxBuffers[name as RecordedCue];
    if (!buf) return;
    const src = c.createBufferSource();
    const g = c.createGain();
    src.buffer = buf;
    g.gain.value = quiet ? 0.35 : name === 'squeak' ? 0.4 : name === 'roadieCheck' ? 0.96 : name === 'boo' || name === 'cheer' ? 0.62 : 0.78;
    src.connect(g);
    g.connect(name === 'roadieCheck' || name === 'tap' || name === 'squeak' ? (this.bandBus ?? out) : out);
    src.start();
  }

  setPaused(paused: boolean): void {
    this.held = paused;
    if (!this.ctx) return;
    void (paused ? this.ctx.suspend() : this.ctx.resume()).catch(() => {});
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.outGain) this.outGain.gain.value = muted ? 0 : MASTER_GAIN;
  }

  /** Decodes a player's files and changes nothing yet: a show may be running. */
  readStems(files: readonly File[]): ReturnType<typeof decodeStemmaSelection> {
    this.unlock();
    if (!this.ctx) throw new Error('Audio could not start on this browser.');
    return decodeStemmaSelection(this.ctx, files);
  }

  /** The player's own tracks from here on, or null for the house song. */
  useStems(buffers: Partial<Record<PlayerKind, AudioBuffer>> | null): void {
    this.custom = buffers !== null;
    this.customBuffers = buffers ?? {};
  }
}
