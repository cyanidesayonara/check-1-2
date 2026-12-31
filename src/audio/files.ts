// Where every sound lives. Written out in full, because the bundler only follows addresses it can read.

import type { OtherInstrument, PlayerKind } from '../sim/roster.ts';
import type { SfxName, VenueId } from '../sim/show.ts';

export type HouseTrack = Exclude<PlayerKind, 'other'>;

export const SONG_URLS: Record<VenueId, Record<HouseTrack | OtherInstrument, string>> = {
  cellar: {
    drums: new URL('../../assets/song/drums.mp3', import.meta.url).href,
    bass: new URL('../../assets/song/bass.mp3', import.meta.url).href,
    guitar: new URL('../../assets/song/guitar.mp3', import.meta.url).href,
    piano: new URL('../../assets/song/keys.mp3', import.meta.url).href,
    vocals: new URL('../../assets/song/vocals.mp3', import.meta.url).href,
    accordion: new URL('../../assets/song/other-accordion.mp3', import.meta.url).href,
    harmonica: new URL('../../assets/song/other-harmonica.mp3', import.meta.url).href,
    theremin: new URL('../../assets/song/other-theremin.mp3', import.meta.url).href,
    keytar: new URL('../../assets/song/other-keytar.mp3', import.meta.url).href,
  },
  ballroom: {
    drums: new URL('../../assets/song/ballroom/drums.mp3', import.meta.url).href,
    bass: new URL('../../assets/song/ballroom/bass.mp3', import.meta.url).href,
    guitar: new URL('../../assets/song/ballroom/guitar.mp3', import.meta.url).href,
    piano: new URL('../../assets/song/ballroom/keys.mp3', import.meta.url).href,
    vocals: new URL('../../assets/song/ballroom/vocals.mp3', import.meta.url).href,
    accordion: new URL('../../assets/song/ballroom/other-accordion.mp3', import.meta.url).href,
    harmonica: new URL('../../assets/song/ballroom/other-harmonica.mp3', import.meta.url).href,
    theremin: new URL('../../assets/song/ballroom/other-theremin.mp3', import.meta.url).href,
    keytar: new URL('../../assets/song/ballroom/other-keytar.mp3', import.meta.url).href,
  },
  festival: {
    drums: new URL('../../assets/song/festival/drums.mp3', import.meta.url).href,
    bass: new URL('../../assets/song/festival/bass.mp3', import.meta.url).href,
    guitar: new URL('../../assets/song/festival/guitar.mp3', import.meta.url).href,
    piano: new URL('../../assets/song/festival/keys.mp3', import.meta.url).href,
    vocals: new URL('../../assets/song/festival/vocals.mp3', import.meta.url).href,
    accordion: new URL('../../assets/song/festival/other-accordion.mp3', import.meta.url).href,
    harmonica: new URL('../../assets/song/festival/other-harmonica.mp3', import.meta.url).href,
    theremin: new URL('../../assets/song/festival/other-theremin.mp3', import.meta.url).href,
    keytar: new URL('../../assets/song/festival/other-keytar.mp3', import.meta.url).href,
  },
};

export const ONE_TWO_URL = new URL('../../assets/song/one-two.mp3', import.meta.url).href;
export type RecordedCue = Exclude<SfxName, 'onetwo' | 'clip' | 'jet'>;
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
  turn: new URL('../../assets/sfx/turn.mp3', import.meta.url).href,
  thunder: new URL('../../assets/sfx/thunder.mp3', import.meta.url).href,
  squeak: new URL('../../assets/sfx/squeak.mp3', import.meta.url).href,
};
