// A player's song has to fit in a phone. Decoded, six stereo tracks of four minutes take half a gigabyte.

/** Bytes of decoded sound above which a phone's browser may close the page. The house song takes about 170 MB. */
export const ROOM_BYTES = 260e6;
/** One channel goes through a centered panner 3 dB quieter than two alike. This evens it out. */
export const MONO_GAIN = Math.SQRT2;

const BYTES_PER_SAMPLE = 4;

type Sound = Pick<AudioBuffer, 'length' | 'numberOfChannels' | 'sampleRate' | 'getChannelData'>;

/** What each track keeps: nothing after the show ends, and one channel instead of two when there is no room for both. */
export function planFit(sounds: readonly Pick<Sound, 'length' | 'numberOfChannels' | 'sampleRate'>[], seconds: number): { lengths: number[]; mono: boolean } {
  const lengths = sounds.map((s) => Math.min(s.length, Math.ceil(seconds * s.sampleRate)));
  const bytes = sounds.reduce((sum, s, i) => sum + lengths[i]! * s.numberOfChannels * BYTES_PER_SAMPLE, 0);
  return { lengths, mono: bytes > ROOM_BYTES };
}

/** The same sound at the planned size, or the buffer itself when it fits as it is. */
export function fitTo(make: (channels: number, length: number, rate: number) => AudioBuffer, sound: AudioBuffer, length: number, mono: boolean): AudioBuffer {
  const channels = mono ? 1 : sound.numberOfChannels;
  if (channels === sound.numberOfChannels && length === sound.length) return sound;
  const out = make(channels, length, sound.sampleRate);
  if (channels === sound.numberOfChannels) {
    for (let c = 0; c < channels; c++) out.getChannelData(c).set(sound.getChannelData(c).subarray(0, length));
    return out;
  }
  const into = out.getChannelData(0);
  const share = MONO_GAIN / sound.numberOfChannels;
  for (let c = 0; c < sound.numberOfChannels; c++) {
    const from = sound.getChannelData(c);
    for (let i = 0; i < length; i++) into[i] = into[i]! + from[i]! * share;
  }
  return out;
}
