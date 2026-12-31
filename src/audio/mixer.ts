// Multi-track Web Audio mixer, audible fault chains and recorded CC0 sound effects.
// Imports only src/sim and ./tracks.ts; no DOM, no three.js, no outside network calls (tools/check.mjs).

import type { FaultSound } from '../sim/ears.ts';
import { GEAR, PLAYERS, type OtherInstrument, type PlayerKind } from '../sim/roster.ts';
import { VENUES, type SfxName, type VenueId } from '../sim/show.ts';
import { ACTIVITY_HZ } from '../sim/song.ts';
import { CLEAR_HZ, panOf, TrackChain } from './chain.ts';
import type { RecordedCue } from './files.ts';
import { SongLibrary } from './library.ts';
import { buildVenueImpulse, decodeStemmaSelection } from './tracks.ts';

/** Master output gain when unmuted. */
const MASTER_GAIN = 0.82;
/** Distance in meters within which walking up to an amp boosts its stem. */
const NEAR_RADIUS_M = 3.0;

/** The Ballroom answers late: seconds, how much of it answers again, and how dark it is. */
const ECHO_S = 0.21;
const ECHO_AGAIN = 0.34;
const ECHO_HZ = 1900;
/** Rain on a canopy. Loud enough to notice and never loud enough to hide a player behind. */
const RAIN_GAIN = 0.05;

export class ClubMixer {
  playing = false;
  muted = false;
  custom = false;
  readonly library = new SongLibrary();
  venueId: VenueId = 'cellar';
  onProgress?: (p: number) => void;

  private ctx: AudioContext | null = null;
  private outGain: GainNode | null = null;
  private bandBus: GainNode | null = null;
  private muffleFilter: BiquadFilterNode | null = null;
  private convolver: ConvolverNode | null = null;
  private wetGain: GainNode | null = null;
  private echoGain: GainNode | null = null;
  private rain: { src: AudioBufferSourceNode; gain: GainNode } | null = null;
  private customBuffers: Partial<Record<PlayerKind, AudioBuffer>> = {};
  private sources: AudioBufferSourceNode[] = [];
  private chains: Partial<Record<PlayerKind, TrackChain>> = {};
  private waveScratch = new Float32Array(1024);
  private t0 = 0;
  private held = false;

  /** Everything a show in the venue on the poster needs is in memory. */
  get ready(): boolean {
    return this.library.venue === this.venueId || (this.custom && this.library.oneTwo !== null);
  }

  /** Fetches the song of the venue. False when the player went on to another one meanwhile. */
  loadSong(other: OtherInstrument): Promise<boolean> {
    return this.library.loadSong(this.venueId, other, (share) => this.onProgress?.(share));
  }

  setVenue(id: VenueId): void {
    this.venueId = id;
    if (!this.ctx || !this.convolver || !this.wetGain) return;
    const v = VENUES[id];
    this.convolver.buffer = buildVenueImpulse(this.ctx, v.reverbS, v.reverbDecay);
    this.wetGain.gain.setTargetAtTime(v.reverbWet, this.ctx.currentTime, 0.08);
    this.echoGain?.gain.setTargetAtTime(v.echo, this.ctx.currentTime, 0.08);
  }

  unlock(): void {
    if (this.ctx) {
      if (!this.held) void this.ctx.resume().catch(() => {});
      return;
    }
    const Ctor = globalThis.AudioContext ?? (globalThis as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    // An iPhone's silent switch mutes a page, unless the page says that sound is what it is for.
    const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
    if (session) session.type = 'playback';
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
    const late = c.createDelay(0.5);
    late.delayTime.value = ECHO_S;
    const dark = c.createBiquadFilter();
    dark.type = 'lowpass';
    dark.frequency.value = ECHO_HZ;
    const again = c.createGain();
    again.gain.value = ECHO_AGAIN;
    const echo = (this.echoGain = c.createGain());
    echo.gain.value = v.echo;
    bus.connect(late).connect(dark).connect(echo).connect(out);
    dark.connect(again).connect(late);
  }

  private bufferFor(kind: PlayerKind): AudioBuffer | undefined {
    return this.custom ? this.customBuffers[kind] : this.library.tracks[kind];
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
      src.start(this.t0 + at, at);
      this.sources.push(src);
      this.chains[k] = new TrackChain(c, k, src, bus, baseVolume, initialHealth(k));
    }
    this.playing = true;
  }

  stopSong(): void {
    for (const s of this.sources) {
      try { s.stop(); } catch { /* stopped */ }
    }
    this.sources = [];
    for (const ch of Object.values(this.chains)) ch?.stop();
    this.playing = false;
    this.setRain(0);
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
      ch?.fade(now, seconds / 3);
    }
  }

  currentTime(): number | null {
    if (!this.playing || !this.ctx || this.ctx.state !== 'running') return null;
    return Math.max(0, this.ctx.currentTime - this.t0);
  }

  syncHealth(healthOf: (k: PlayerKind) => FaultSound | null, secondsOf: (k: PlayerKind) => number = () => 0): void {
    if (!this.ctx || !this.playing) return;
    for (const k of PLAYERS) this.chains[k]?.sync(healthOf(k), secondsOf(k));
  }

  /** 0 is dry and 1 is why everybody at a festival owns the same boots. */
  setRain(share: number): void {
    const c = this.ctx;
    if (!c || !this.outGain) return;
    if (share <= 0) {
      if (!this.rain) return;
      this.rain.gain.gain.setTargetAtTime(0, c.currentTime, 0.2);
      this.rain.src.stop(c.currentTime + 1);
      this.rain = null;
      return;
    }
    if (!this.rain) {
      const buf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), data = buf.getChannelData(0);
      let seed = 41, soft = 0;
      for (let i = 0; i < data.length; i++) {
        seed = (seed * 16807) % 2147483647;
        const n = (seed / 2147483647) * 2 - 1;
        soft += (n - soft) * 0.35;
        // Hiss, with a heavy drop now and then.
        data[i] = soft * 0.8 + (seed % 2100 === 0 ? n * 2.5 : 0);
      }
      const src = c.createBufferSource(), gain = c.createGain();
      src.buffer = buf;
      src.loop = true;
      gain.gain.value = 0;
      src.connect(gain).connect(this.outGain);
      src.start();
      this.rain = { src, gain };
    }
    this.rain.gain.gain.setTargetAtTime(RAIN_GAIN * share, c.currentTime, 0.3);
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
      ch.near.gain.setTargetAtTime(1 + (prox * 1.75 - (maxNear - prox) * 0.48) * VENUES[this.venueId].nearScale, now, 0.1);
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
    return { active: true, fault: ch.fault, cutGain: ch.cut.gain.value, filterHz: ch.filter.frequency.value };
  }

  playSfx(name: SfxName, track?: PlayerKind, quiet = false): void {
    this.unlock();
    const c = this.ctx;
    const out = this.outGain;
    if (!c || !out) return;
    if (name === 'onetwo') {
      if (!this.library.oneTwo) return;
      const src = c.createBufferSource();
      const g = c.createGain();
      src.buffer = this.library.oneTwo;
      g.gain.value = 0.75;
      src.connect(g);
      g.connect(out);
      src.start();
      return;
    }
    if (name === 'clip' && track) {
      const buf = this.bufferFor(track);
      if (!buf) return;
      const env = this.library.envelope(buf);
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
      p.pan.value = panOf(track);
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
    const buf = this.library.sfx[name as RecordedCue];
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
