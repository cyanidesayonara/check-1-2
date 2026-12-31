// What is said in the van on the way to each town. The singer has the good seat. The roadie has the roof.

import type { PlayerKind } from './roster.ts';
import type { VenueId } from './venues.ts';

/** Who says it, or the roof, where nobody listens. */
export interface RoadLine { who: PlayerKind | 'roof'; text: string }
export interface RoadTalk { sign: string; km: number; lines: readonly [RoadLine, RoadLine, RoadLine] }

const talk = (sign: string, km: number, who: PlayerKind, first: string, answer: string, roof: string): RoadTalk => ({
  sign, km, lines: [{ who: 'vocals', text: first }, { who, text: answer }, { who: 'roof', text: roof }],
});

export const ROAD: Record<VenueId, RoadTalk> = {
  cellar: talk('Damp Cellar', 3, 'drums', 'The cellar again. I was promised a stadium.', 'The boiler asked about you.', 'There was room in the van. Nobody mentioned it.'),
  ballroom: talk('Civic Ballroom', 40, 'bass', 'Chandeliers! They remembered me.', 'We have never been there.', 'One seat was free. It went to the hats.'),
  festival: talk('Mudfest', 112, 'guitar', 'A whole field of people. For me.', 'There are also cows.', 'It has started to rain. Only up here.'),
};
export const REUNION_ROAD: Omit<RoadTalk, 'sign' | 'km'> = {
  lines: [{ who: 'vocals', text: 'I said never again.' }, { who: 'piano', text: 'That was Tuesday.' }, { who: 'roof', text: 'New van. Same roof.' }],
};

/** When each line starts and when the van is there, in seconds. */
export const ROAD_AT = [2.7, 5.3, 7.6] as const;
export const ROAD_S = 10.6;

/** Which line is being said at this moment, or -1. */
export const roadLine = (t: number): number => ROAD_AT.reduce((n, at, i) => (t >= at ? i : n), -1);
