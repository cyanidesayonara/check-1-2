// The last page: the tour is over and the singer has written a book about it. You are in it, sort of.
// Imports only src/sim (tools/check.mjs).

import { fill, PLAYERS, type Cast } from '../sim/roster.ts';
import { tourStickers, tourTotalStars, type TourProgress } from '../sim/show.ts';

export interface Memoirs { what: string; title: string; text: string[]; credits: string; news: string }

export function memoirs(cast: Cast, tour: TourProgress): Memoirs {
  const say = (t: string) => fill(t, cast);
  const band = PLAYERS.filter((k) => k !== 'vocals').map((k) => (k === 'other' ? 'OTHER, probably' : cast[k].name));
  return {
    what: say('From the memoirs of {R}'),
    title: 'I Did It All Myself',
    text: [
      say('In the cellar my microphone died, and I looked at it, and it lived. In the ballroom a light followed somebody who was not me. I forgave it. In the field I made it rain, twice.'),
      'People ask who looked after the cables. I tell them: listen. Do you hear a crew? No. That is because there wasn\u2019t one.',
      'There was a flight case, though. It was in every town. It was never in the same place twice. I have thought about that case more than I have thought about most people.',
      'If you are reading this, case: you were good. You were very quiet.',
    ],
    credits: say(`The author thanks {R}, {R}\u2019s hair, the weather, ${band.join(', ')}, and a sandwich.`),
    news: `You are not in the index. ${tourTotalStars(tour)} of 15 stars, ${tourStickers(tour)} of 9 stickers. The reunion tour has been announced: less rest, two things broken at once, and they only printed two passes.`,
  };
}
