// One track of the band on its way to the room, and what each fault does to it. Every fault stays on its own track.

import type { FaultSound } from '../sim/ears.ts';
import { GEAR, type PlayerKind } from '../sim/roster.ts';

/** Low-pass cutoff in Hz when a track has gone dull ("blanket on the amp"). */
const DULL_HZ: Partial<Record<PlayerKind, number>> = { drums: 240, guitar: 380, other: 380 };
/** High-pass/low-pass cutoffs and gain drop when the vocal mic droops away from the singer. */
const DROOP_HP_HZ = 760;
const DROOP_LP_HZ = 2400;
const DROOP_GAIN = 0.36;
const CLEAR_HP_HZ = 20;
/** Open low-pass cutoff in Hz when a track is healthy. */
export const CLEAR_HZ = 20000;
/** A bad adapter: the mains and its overtones, buzzing along with a little less of the player. */
const HUM_HZ = 100;
const HUM_LP_HZ = 900;
const HUM_GAIN = 0.2;
const HUM_DUCK = 0.72;
/** A seasick circuit: seconds of delay, how far it swings and how often. A semitone and a half up and down: one was easy to miss on the keys. */
const WOBBLE_DELAY_S = 0.02;
const WOBBLE_SWING_S = 0.0155;
const WOBBLE_HZ = 0.95;
/** Feedback rings at a pitch of its own on each track, and climbs in loudness for this many seconds. */
const SQUEAL_HZ: Partial<Record<PlayerKind, number>> = { vocals: 2350, guitar: 1580, other: 1180 };
const SQUEAL_GAIN = [0.018, 0.2] as const;
const SQUEAL_GROWS_S = 8;

/** Seconds ahead for which loose-jack gaps are planned, well over one frame. */
const CRACKLE_AHEAD_S = 0.22;

export const panOf = (kind: PlayerKind): number => (kind === 'vocals' ? 0 : Math.max(-0.7, Math.min(0.7, GEAR[kind].home[0] / 6.5)));

export class TrackChain {
  fault: FaultSound | null = null;
  peak = 0.05;
  readonly cut: GainNode;
  readonly filter: BiquadFilterNode;
  readonly near: GainNode;
  readonly analyser: AnalyserNode;
  private readonly highpass: BiquadFilterNode;
  private readonly crackle: GainNode;
  private readonly delay: DelayNode;
  private extras: OscillatorNode[] = [];
  private extraGain: GainNode | null = null;
  private nextCrackleT: number;

  constructor(private readonly c: AudioContext, private readonly kind: PlayerKind, source: AudioNode, bus: AudioNode, private readonly volume: number, fault: FaultSound | null) {
    this.cut = c.createGain();
    this.cut.gain.value = volume;
    this.highpass = c.createBiquadFilter();
    this.highpass.type = 'highpass';
    this.highpass.frequency.value = CLEAR_HP_HZ;
    this.filter = c.createBiquadFilter();
    this.filter.type = 'lowpass';
    this.filter.frequency.value = CLEAR_HZ;
    this.crackle = c.createGain();
    this.delay = c.createDelay(0.1);
    this.delay.delayTime.value = 0;
    this.near = c.createGain();
    this.analyser = c.createAnalyser();
    this.analyser.fftSize = 1024;
    const panner = c.createStereoPanner();
    panner.pan.value = panOf(kind);
    source.connect(this.cut).connect(this.highpass).connect(this.filter).connect(this.crackle).connect(this.delay).connect(this.near).connect(panner).connect(bus);
    this.delay.connect(this.analyser);
    this.nextCrackleT = c.currentTime;
    if (fault) this.change(fault, 0);
  }

  /** Called every frame with what is wrong and for how long it has been. */
  sync(how: FaultSound | null, seconds: number): void {
    if (this.fault !== how) this.change(how, how === 'cut' ? 0.008 : 0.025);
    const now = this.c.currentTime;
    if (how === 'crackle') this.planCrackle(now);
    if (how === 'squeal') this.extraGain?.gain.setTargetAtTime(SQUEAL_GAIN[0] + (SQUEAL_GAIN[1] - SQUEAL_GAIN[0]) * Math.min(1, seconds / SQUEAL_GROWS_S), now, 0.15);
  }

  private change(how: FaultSound | null, over: number): void {
    const now = this.c.currentTime, ease = Math.max(0.001, over);
    this.fault = how;
    this.cut.gain.setTargetAtTime(this.volume * (how === 'cut' ? 0 : how === 'droop' ? DROOP_GAIN : how === 'hum' ? HUM_DUCK : 1), now, ease);
    this.highpass.frequency.setTargetAtTime(how === 'droop' ? DROOP_HP_HZ : CLEAR_HP_HZ, now, ease);
    this.filter.frequency.setTargetAtTime(how === 'dull' ? (DULL_HZ[this.kind] ?? 400) : how === 'droop' ? DROOP_LP_HZ : CLEAR_HZ, now, ease);
    this.crackle.gain.cancelScheduledValues(now);
    this.crackle.gain.setTargetAtTime(1, now, 0.01);
    this.nextCrackleT = now;
    this.delay.delayTime.setTargetAtTime(how === 'wobble' ? WOBBLE_DELAY_S : 0, now, 0.08);
    this.stopExtras(now);
    if (how === 'hum') this.startHum(now);
    else if (how === 'wobble') this.startWobble(now);
    else if (how === 'squeal') this.startSqueal(now);
  }

  private osc(type: OscillatorType, hz: number, now: number): OscillatorNode {
    const o = this.c.createOscillator();
    o.type = type;
    o.frequency.value = hz;
    o.start(now);
    this.extras.push(o);
    return o;
  }

  private startHum(now: number): void {
    const g = (this.extraGain = this.c.createGain()), lp = this.c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = HUM_LP_HZ;
    g.gain.value = 0;
    g.gain.setTargetAtTime(HUM_GAIN, now, 0.03);
    this.osc('sawtooth', HUM_HZ, now).connect(lp);
    this.osc('square', HUM_HZ / 2, now).connect(lp);
    lp.connect(g).connect(this.near);
  }

  private startWobble(now: number): void {
    const g = (this.extraGain = this.c.createGain());
    g.gain.value = 0;
    g.gain.setTargetAtTime(WOBBLE_SWING_S, now + 0.2, 0.2);
    this.osc('sine', WOBBLE_HZ, now).connect(g).connect(this.delay.delayTime);
  }

  private startSqueal(now: number): void {
    const g = (this.extraGain = this.c.createGain()), hz = SQUEAL_HZ[this.kind] ?? 1900;
    g.gain.value = 0;
    this.osc('sine', hz, now).connect(g);
    const shiver = this.c.createGain();
    shiver.gain.value = 9;
    this.osc('sine', 5.5, now).connect(shiver).connect(this.extras[0]!.frequency);
    g.connect(this.near);
  }

  private stopExtras(now: number): void {
    this.extraGain?.gain.cancelScheduledValues(now);
    this.extraGain?.gain.setTargetAtTime(0, now, 0.02);
    for (const o of this.extras) o.stop(now + 0.15);
    this.extras = [];
    this.extraGain = null;
  }

  private planCrackle(now: number): void {
    let step = 0;
    while (this.nextCrackleT < now + CRACKLE_AHEAD_S) {
      const seed = Math.abs(Math.sin((this.nextCrackleT + step++) * 91.7));
      const offDur = 0.03 + seed * 0.12;
      const onDur = 0.03 + ((seed * 7.3) % 1) * 0.15;
      this.nextCrackleT = Math.max(this.nextCrackleT, now);
      this.crackle.gain.setValueAtTime(0.04, this.nextCrackleT);
      this.crackle.gain.setValueAtTime(1.15, this.nextCrackleT + offDur);
      this.nextCrackleT += offDur + onDur;
    }
  }

  fade(now: number, over: number): void {
    this.cut.gain.setTargetAtTime(0, now, over);
    this.stopExtras(now);
  }

  stop(): void {
    this.stopExtras(this.c.currentTime);
  }
}
