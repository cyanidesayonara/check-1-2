// The morning after: a headline for the wrong person, a pay slip and the stickers nobody asks about.
// Pure: no browser, no clock, no unseeded RNG.

import { fill, GEAR, HIRED_SEATS, NAMES, pickOne, PLAYERS, type Cast, type PlayerKind, type Rng } from './roster.ts';
import type { Sticker } from './tour.ts';
import type { VenueSpec } from './venues.ts';
import { ALSO, REVIEWS, type ReviewKey } from './words.ts';

export interface GigReport {
  paper: string;
  venueName: string;
  songLine: string;
  headline: string;
  subhead: string;
  alsoLine: string;
  stars: number;
  starsLine: string;
  slip: readonly (readonly [string, string])[];
  totalLabel: string;
  totalValue: string;
  netEur: number;
  note: string;
  /** The night did not end the way a night should, whatever the stars say. */
  failed: boolean;
  stickers: Record<Sticker, boolean>;
}

/** Weighted silence seconds above which an instrument fault makes the morning headline. */
const HEADLINE_FAULT_THRESHOLD = 2.2;
/** Fixed roadie deductions in euros, ensuring you almost always owe the band. */
const PARKING_EUR = -35;
const DIESEL_EUR = -20;
const SANDWICH_EUR = -4.5;
/** What the venue pays for furniture this convincing, each time the singer looked straight at it. */
const FURNITURE_EUR = 1.5;
/** Least found faults before being right about all of them counts as ears. */
const EARS_LEAST = 4;
/** Most seconds of trouble in a show that still count as fast hands. */
export const HANDS_S = 40;
/** Chance that a rained-on night is a story about rain. */
const RAIN_NEWS = 0.4;

/** A headline this player has not read yet. When all have been read they start over. */
function freshStory(key: ReviewKey, told: Set<string>, rng: Rng): readonly [string, string] {
  let left = REVIEWS[key].filter((r) => !told.has(r[0]));
  if (left.length === 0) { for (const r of REVIEWS[key]) told.delete(r[0]); left = [...REVIEWS[key]]; }
  const story = pickOne(left, rng);
  told.add(story[0]);
  return story;
}

export function buildReview(opts: {
  cast: Cast;
  venue: VenueSpec;
  told: Set<string>;
  banned: boolean;
  fooled: number;
  rained: boolean;
  songTitle: string;
  present: ReadonlySet<PlayerKind>;
  deadSeconds: Record<PlayerKind, number>;
  ego: number;
  stormedOff: boolean;
  thrownOut: number;
  trippedCount: number;
  powerSeconds: number;
  tomatoes: number;
  windWorking: boolean;
  found: number;
  firstTry: number;
  fixes: number;
  rng: Rng;
}): GigReport {
  const { cast, venue, told, banned, fooled, rained, songTitle, present, deadSeconds, ego, stormedOff, thrownOut, trippedCount, powerSeconds, tomatoes, windWorking, found, firstTry, fixes, rng } = opts;
  const worst = [...PLAYERS]
    .map((k): [PlayerKind, number] => [k, (deadSeconds[k] ?? 0) * GEAR[k].weight])
    .sort((a, b) => b[1] - a[1])[0] ?? ['guitar', 0];
  const { name: venueName, feeEur, extraDeduction } = venue;
  const key: ReviewKey = stormedOff
    ? 'booed'
    : banned
      ? 'banned'
    : thrownOut > 0
      ? 'thrown'
      : powerSeconds > 5
        ? 'power'
        : worst[1] > HEADLINE_FAULT_THRESHOLD
          ? worst[0]
          : rained && rng() < RAIN_NEWS ? 'rain' : 'none';
  const [rawHead, rawSub] = freshStory(key, told, rng);
  const secs = String(Math.round(key in deadSeconds ? deadSeconds[key as PlayerKind] : 0));
  const formatLine = (s: string) => fill(s, cast).replace('%s', secs);
  const stars = banned || stormedOff ? 1 : Math.max(1, Math.min(5, Math.round(ego / 20)));

  const seatsHere = HIRED_SEATS.filter((k) => present.has(k));
  const featured = seatsHere.length ? pickOne(seatsHere, rng) : null;
  const alsoLine = featured
    ? `On ${GEAR[featured].short.toLowerCase()} was ${cast[featured].name}, who ${cast[featured].who}. ${stars >= 4 ? pickOne(ALSO[venue.id], rng) : ''}`.trim()
    : '';

  const quietTotal = Math.round(PLAYERS.reduce((acc, k) => acc + (deadSeconds[k] ?? 0), 0));
  const items: [string, number][] = [
    [`Fee (${venueName})`, feeEur],
    ['Parking', PARKING_EUR],
    ['Van diesel', DIESEL_EUR],
  ];
  if (extraDeduction) items.push([extraDeduction[0], extraDeduction[1]]);
  if (thrownOut > 0) items.push([`Being seen, ${thrownOut} \u00d7`, -8 * thrownOut]);
  if (fooled > 0) items.push([`Work as furniture, ${fooled} \u00d7`, FURNITURE_EUR * fooled]);
  if (trippedCount > 0) items.push([`Electricity, spilled, ${trippedCount} \u00d7`, -6 * trippedCount]);
  if (quietTotal > 0) items.push([`Silence, ${quietTotal} s`, -quietTotal * 0.25]);
  if (tomatoes > 0) items.push([`Tomato removal, ${tomatoes} \u00d7`, -1.5 * tomatoes]);
  if (!windWorking) items.push([`${cast.vocals.short}\u2019s ${cast.vocals.flies}, distress`, -10]);
  items.push([`Crew sandwich (eaten by ${cast.vocals.short})`, SANDWICH_EUR]);

  const sum = items.reduce((acc, [, v]) => acc + v, 0);
  const fmtEur = (v: number) => `${v < 0 ? '\u2212' : ''}\u20ac${Math.abs(v).toFixed(2)}`;
  const earsText = found > 0 ? `Your ears: right first time ${firstTry} of ${found}. ` : '';
  const fixText = fixes > 0 ? `You fixed ${fixes} ${fixes === 1 ? 'thing' : 'things'}.` : 'You fixed nothing, bravely.';

  return {
    paper: NAMES.paper,
    venueName,
    songLine: `${venueName} \u2022 ${cast.band.name} played \u201c${songTitle}\u201d`,
    headline: formatLine(rawHead),
    subhead: formatLine(rawSub),
    alsoLine,
    stars,
    starsLine: `Band ${'\u2605'.repeat(stars)}${'\u2606'.repeat(5 - stars)}. Crew: not mentioned.`,
    slip: items.map(([label, val]) => [label, fmtEur(val)]),
    totalLabel: sum < 0 ? 'You owe the band' : 'You take home',
    totalValue: fmtEur(Math.abs(sum)),
    netEur: Math.round(sum * 100) / 100,
    note: `${earsText}${fixText} ${fill('{R} would like it known that {he} did it all {himself}.', cast)}`,
    failed: stormedOff || banned,
    stickers: { ears: found >= EARS_LEAST && firstTry === found, ghost: thrownOut === 0, hands: fixes > 0 && quietTotal < HANDS_S },
  };
}
