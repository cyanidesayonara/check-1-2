// Sounds that are made here and not recorded: rain, the van and the jets of smoke. Plain numbers, so a check can read them.

/** The same noise every time: from -1 to 1, and the raw number it came from. */
function dice(seed: number): () => [number, number] {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return [(s / 2147483647) * 2 - 1, s];
  };
}

/** Two seconds that go round without a click: hiss, with a heavy drop now and then. */
export function rainNoise(rate: number): Float32Array<ArrayBuffer> {
  const out = new Float32Array(rate * 2), roll = dice(41);
  let soft = 0;
  for (let i = 0; i < out.length; i++) {
    const [n, raw] = roll();
    soft += (n - soft) * 0.35;
    out[i] = soft * 0.8 + (raw % 2100 === 0 ? n * 2.5 : 0);
  }
  return out;
}

/** Bangs a second in an old four-cylinder that has had enough. A whole number of them fits the loop. */
const BANGS = 58;
/** One cylinder is weaker than the rest, which is the limp everybody knows from an old van. */
const CYLINDERS = [1, 0.8, 0.95, 0.42] as const;
/** What rings with every bang: hertz, how fast it dies and how loud. The upper two are there for phone speakers, which have no bass. */
const RINGS = [[74, 26, 1], [210, 60, 0.8], [530, 130, 0.5]] as const;
/** Tires on wet asphalt under it. */
const TIRES = 0.3;

/** Two seconds of the van. */
export function vanNoise(rate: number): Float32Array<ArrayBuffer> {
  const out = new Float32Array(rate * 2), roll = dice(97), gap = rate / BANGS;
  for (let b = 0; b < BANGS * 2; b++) {
    const at = Math.round(b * gap), power = CYLINDERS[b % CYLINDERS.length]!;
    for (let i = 0; i < gap * 3; i++) {
      const t = i / rate, rise = Math.min(1, t / 0.002);
      let v = 0;
      for (const [hz, dies, loud] of RINGS) v += Math.sin(2 * Math.PI * hz * t) * Math.exp(-t * dies) * loud;
      out[(at + i) % out.length]! += v * rise * power * 0.42;
    }
  }
  let soft = 0;
  // The first round only warms up the filter, so the end meets the beginning.
  const road = Float32Array.from({ length: out.length }, () => roll()[0]);
  for (let i = -2000; i < out.length; i++) {
    soft += (road[(i + road.length) % road.length]! - soft) * 0.12;
    if (i >= 0) out[i]! += soft * TIRES;
  }
  return out;
}

/** Seconds a jet blows. */
export const JET_S = 1.5;
/** One jet of smoke: a bang of air, a hiss that sinks, then nothing. */
export function jetNoise(rate: number): Float32Array<ArrayBuffer> {
  const out = new Float32Array(Math.round(rate * JET_S)), roll = dice(1234);
  let soft = 0, low = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / rate, n = roll()[0];
    // It loses pressure, so it gets duller as it goes.
    soft += (n - soft) * (0.18 + 0.5 * Math.exp(-t * 2.2));
    low += (soft - low) * 0.03;
    out[i] = (soft - low) * Math.min(1, t / 0.012) * (Math.exp(-t * 2.6) + 0.5 * Math.exp(-t * 14)) * Math.min(1, (JET_S - t) / 0.25);
  }
  return out;
}

/** A sound that goes round and round while it is wanted. */
export class Loop {
  private on: { src: AudioBufferSourceNode; gain: GainNode } | null = null;
  constructor(private readonly make: (rate: number) => Float32Array<ArrayBuffer>, private readonly loud: number) {}

  /** share is 0 for silence and 1 for as loud as it gets. */
  set(c: AudioContext | null, out: AudioNode | null, share: number): void {
    if (!c || !out) return;
    if (share <= 0) {
      if (!this.on) return;
      this.on.gain.gain.setTargetAtTime(0, c.currentTime, 0.2);
      this.on.src.stop(c.currentTime + 1);
      this.on = null;
      return;
    }
    if (!this.on) {
      const src = c.createBufferSource(), gain = c.createGain();
      src.buffer = bufferOf(c, this.make);
      src.loop = true;
      gain.gain.value = 0;
      src.connect(gain).connect(out);
      src.start();
      this.on = { src, gain };
    }
    this.on.gain.gain.setTargetAtTime(this.loud * share, c.currentTime, 0.3);
  }
}

export function bufferOf(c: BaseAudioContext, make: (rate: number) => Float32Array<ArrayBuffer>): AudioBuffer {
  const data = make(c.sampleRate), buf = c.createBuffer(1, data.length, c.sampleRate);
  buf.copyToChannel(data, 0);
  return buf;
}
