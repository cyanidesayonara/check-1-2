// Fault selection by ear, blame lines, late hints, newspaper reviews and the morning pay slip.
// Pure: no browser, no clock, no unseeded RNG.

import { fill, GEAR, HIRED_SEATS, NAMES, pickOne, PLAYERS, type Cast, type PlayerKind, type Rng } from './roster.ts';

export type FaultSound = 'cut' | 'crackle' | 'dull' | 'droop';

export interface PastFault {
  kind: PlayerKind;
  sound: FaultSound;
  t: number;
}

/** Bass has no treble to lose and a muffled singer is a mercy; vocals get a sagging stand instead. */
export const FAULT_SOUNDS: Record<PlayerKind, readonly FaultSound[]> = {
  vocals: ['cut', 'crackle', 'droop'],
  guitar: ['cut', 'dull', 'crackle'],
  bass: ['cut', 'crackle'],
  drums: ['cut', 'dull'],
  piano: ['cut', 'crackle'],
  other: ['cut', 'dull', 'crackle'],
};

export const FIX_LABEL: Record<FaultSound, string> = {
  cut: 'Find the cable',
  crackle: 'Wiggle the jack',
  dull: 'Thump it',
  droop: 'Hold up the mic stand',
};

export const FOUND_LABEL: Record<FaultSound, string> = {
  cut: 'The cable is out',
  crackle: 'Loose jack',
  dull: 'Blanket on the amp',
  droop: 'Sagging mic stand',
};

/** How much the crowd minds each fault compared with complete silence. */
export const FAULT_COST: Record<FaultSound, number> = {
  cut: 1,
  crackle: 0.55,
  dull: 0.5,
  droop: 0.65,
};

/** Seconds a track must keep playing after a fault strikes so noticing it is a fair test. */
export const LOOKAHEAD_S = 8;
/** Share of half-second windows over LOOKAHEAD_S where the track must be audible. */
const ACTIVE_SHARE_MIN = 0.75;
/** Seconds of breathing room after the first repair, shrinking by REST_STEP_S down to REST_MIN_S. */
const REST_START_S = 8;
const REST_STEP_S = 0.5;
const REST_MIN_S = 4.5;

export function restSeconds(faultCount: number): number {
  return Math.max(REST_MIN_S, REST_START_S - faultCount * REST_STEP_S);
}

export interface FaultCandidateGear {
  has: boolean;
  placed: boolean;
  strip: number | null;
  fault: FaultSound | null;
  taped?: boolean;
}

/** Picks the next fair audible fault, or null if nobody eligible will stay playing long enough. */
export function nextFault(opts: {
  gear: Record<PlayerKind, FaultCandidateGear>;
  playing: (kind: PlayerKind, t: number) => boolean;
  t: number;
  past: readonly PastFault[];
  rng: Rng;
  beginnerStage?: boolean;
}): { kind: PlayerKind; sound: FaultSound } | null {
  const { gear, playing, t, past, rng, beginnerStage } = opts;
  const last = past[past.length - 1];
  const countOf = (k: PlayerKind) => past.filter((p) => p.kind === k).length;
  // Never the same one twice running, unless nobody else is in the band.
  const alone = PLAYERS.filter((k) => gear[k].has).length === 1;
  const staysAudible = (k: PlayerKind) => {
    let activeWindows = 0;
    const steps = LOOKAHEAD_S * 2;
    for (let i = 0; i < steps; i++) {
      if (playing(k, t + i * 0.5)) activeWindows++;
    }
    return activeWindows / steps > ACTIVE_SHARE_MIN;
  };

  let candidates = PLAYERS.filter((k) => {
    const g = gear[k];
    return g.has && g.placed && g.strip !== null && g.fault === null && (alone || k !== last?.kind) && staysAudible(k);
  });
  // What you skipped taping during setup breaks first, unless every playing track is taped.
  const untaped = candidates.filter((k) => !gear[k].taped);
  if (untaped.length > 0) candidates = untaped;
  // Open the night (and first two Cellar faults) on unmistakable off-center instruments when playing.
  const lead = candidates.filter((k) => k === 'drums' || k === 'guitar');
  if ((past.length === 0 || (beginnerStage && past.length < 2)) && lead.length > 0) {
    candidates = lead;
  }
  if (candidates.length === 0) return null;

  const fewest = Math.min(...candidates.map(countOf));
  candidates = candidates.filter((k) => countOf(k) === fewest);
  const kind = pickOne(candidates, rng);
  const possible = FAULT_SOUNDS[kind];
  const nonCut = gear[kind].taped ? possible.filter((s) => s !== 'cut') : possible;
  const pool = nonCut.length > 0 ? nonCut : possible;
  const preferCut = past.length <= 1 || Boolean(beginnerStage && past.length < 2);
  const ways = pool.filter((s) => (preferCut ? s === 'cut' || Boolean(gear[kind].taped) : s !== last?.sound || pool.length < 2));
  return { kind, sound: pickOne(ways.length ? ways : pool, rng) };
}

/** Picks an innocent bandmate for the singer to accuse; never picks the broken track or the singer. */
export function scapegoat(
  gear: Record<PlayerKind, FaultCandidateGear>,
  guilty: PlayerKind,
  rng: Rng,
): PlayerKind | null {
  const innocent = PLAYERS.filter(
    (k) => k !== guilty && k !== 'vocals' && gear[k].has && gear[k].fault === null && gear[k].strip !== null,
  );
  return innocent.length ? pickOne(innocent, rng) : null;
}

export const WRONG: Record<PlayerKind, readonly string[]> = {
  guitar: ['The guitar. It\u2019s always the guitar.', '{guitar}! You\u2019re ruining me!'],
  bass: ['It\u2019s the bass player. Look at that face.', '{bass}! Stop doing that!'],
  drums: ['Drums! Hit them properly!', '{drums} is off. I can feel it.'],
  piano: ['{keys} on keys is finished.', 'It\u2019s the keys. I never wanted keys.'],
  other: ['It\u2019s him. It\u2019s OTHER.', 'OTHER! What have you done?'],
  vocals: ['I\u2019m a professional. I\u2019m never the problem.'],
};

export const BLAME: Record<PlayerKind | 'power', readonly string[]> = {
  vocals: ['Is this on? I am definitely on.', 'My microphone is jealous.', 'Sabotage. It\u2019s the only explanation.'],
  guitar: ['Who hired {guitar}?', 'I could play that. I choose not to.'],
  drums: ['{drums} is hitting them wrong.', 'Somebody has stolen the rhythm.'],
  bass: ['Something is slightly better.', 'Was there always a bassist?'],
  piano: ['Finally.', 'Nobody touch it.'],
  other: ['Who is that man?', 'I never approved an OTHER.'],
  power: ['I meant to do that!', 'They can\u2019t handle my electricity.'],
};

/** With the pointing off the singer names nobody. Naming the broken one would give it away. */
export const BLAME_NOBODY: readonly string[] = ['Sabotage. It\u2019s the only explanation.', 'I meant to do that!'];

export const CREDIT: readonly string[] = [
  'I fixed it. With my voice.',
  'You\u2019re welcome.',
  'I just looked at it and it worked.',
  'That\u2019s called stage presence.',
  'I heal machines now.',
  'Another thing I did myself.',
];

export const HECKLE: readonly string[] = [
  'Boo!', 'Booooo!', 'Refund!', 'Louder!', 'Play the good one!', 'Is it broken?', 'I left work for this!',
];

/** What the sound desk says to everybody: that something is wrong, never what. The song is won by ear. */
export const VAGUE_HINT: readonly string[] = [
  'Something is wrong up there. I can\u2019t put my finger on it.',
  'One of them doesn\u2019t sound right. Not the singer. Well, maybe the singer.',
  'It sounded better a moment ago.',
];
/** After a longer wait it tells how to find it, still not where. */
export const VAGUE_DEEP_HINT = 'Walk past them one by one and listen up close.';

/** Names the instrument, only for whoever asked for that in the settings. */
export const HINT: Record<FaultSound, Partial<Record<PlayerKind, string>>> = {
  cut: {
    drums: 'The drums are gone. Nobody out here knows when to clap.',
    bass: 'The bass dropped out. The floor has stopped shaking.',
    guitar: 'The guitar vanished. I can hear all the words. That\u2019s not good.',
    piano: 'The keys went dead. Something posh has stopped.',
    other: 'OTHER cut out. I miss him. I can\u2019t explain it.',
    vocals: 'The vocal mic is dead. {He} stopped singing. Do we have to fix it?',
  },
  crackle: {
    bass: 'The bass amp is frying.',
    guitar: 'The guitar amp is spitting static.',
    piano: 'The keyboard is crackling away.',
    other: 'OTHER\u2019s case is frying.',
    vocals: 'The vocal mic is breaking up, like {he} did with the last three bands.',
  },
  dull: {
    drums: 'The drums sound muffled, like somebody is hitting a sofa.',
    guitar: 'The guitar amp sounds muffled, like it\u2019s inside a cupboard.',
    other: 'OTHER sounds muffled. I think someone sat on his case.',
  },
  droop: {
    vocals: 'The mic stand is drooping. {He} is singing into the floorboards.',
  },
};

type ReviewKey = PlayerKind | 'booed' | 'thrown' | 'power' | 'none';

const REVIEWS: Record<ReviewKey, readonly [string, string]> = {
  booed: ['Singer storms off, takes own applause along', '{R} blamed the sound, the lights, the building and \u201ca bearded shape\u201d.'],
  thrown: ['Stage invader repairs equipment, is removed', '\u201cIt came at me with a screwdriver,\u201d said {R}, whose microphone then worked.'],
  power: ['Power cut hailed as bold artistic choice', '\u201cI felt the darkness was right,\u201d said {R}, who had been screaming for an electrician.'],
  vocals: ['{R} silent for %s seconds. Fans call it {his} best work', '{He} {has} already asked for a songwriting credit on the silence.'],
  guitar: ['Air guitar solo praised as \u201cbrave\u201d', 'For %s seconds the guitarist played nothing, with enormous feeling.'],
  drums: ['Drummer hits things. Things decline to respond', 'For %s seconds {drums} was simply exercising in public.'],
  bass: ['Bass missing for %s seconds. Nobody noticed', 'The bassist also did not notice.'],
  piano: ['Keyboard falls silent for %s seconds', '\u201cFinally,\u201d said {R}, off the record, into a working microphone.'],
  other: ['OTHER falls silent for %s seconds', 'Critics agree something was missing. Critics cannot agree on what.'],
  none: ['{R} does it all {himself}, perfectly', 'No crew was visible all evening, because according to the singer there isn\u2019t one.'],
};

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
}

/** Weighted silence seconds above which an instrument fault makes the morning headline. */
const HEADLINE_FAULT_THRESHOLD = 2.2;
/** Fixed roadie deductions in euros, ensuring you almost always owe the band. */
const PARKING_EUR = -35;
const DIESEL_EUR = -20;
const SANDWICH_EUR = -4.5;

export function buildReview(opts: {
  cast: Cast;
  venueName: string;
  feeEur: number;
  extraDeduction: readonly [string, number] | null;
  customSong: boolean;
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
  const { cast, venueName, feeEur, extraDeduction, customSong, songTitle, present, deadSeconds, ego, stormedOff, thrownOut, trippedCount, powerSeconds, tomatoes, windWorking, found, firstTry, fixes, rng } = opts;
  const worst = [...PLAYERS]
    .map((k): [PlayerKind, number] => [k, (deadSeconds[k] ?? 0) * GEAR[k].weight])
    .sort((a, b) => b[1] - a[1])[0] ?? ['guitar', 0];
  const key: ReviewKey = stormedOff
    ? 'booed'
    : thrownOut > 0
      ? 'thrown'
      : powerSeconds > 5
        ? 'power'
        : worst[1] > HEADLINE_FAULT_THRESHOLD
          ? worst[0]
          : 'none';
  const [rawHead, rawSub] = REVIEWS[key];
  const secs = String(Math.round(key in deadSeconds ? deadSeconds[key as PlayerKind] : 0));
  const formatLine = (s: string) => fill(s, cast).replace('%s', secs);
  const stars = Math.max(1, Math.min(5, Math.round(ego / 20)));

  const seatsHere = HIRED_SEATS.filter((k) => present.has(k));
  const featured = seatsHere.length ? pickOne(seatsHere, rng) : null;
  const alsoLine = featured
    ? `On ${GEAR[featured].short.toLowerCase()} was ${cast[featured].name}, who ${cast[featured].who}.`
    : '';

  const quietTotal = Math.round(PLAYERS.reduce((acc, k) => acc + (deadSeconds[k] ?? 0), 0));
  const items: [string, number][] = [
    [`Fee (${venueName})`, feeEur],
    ['Parking', PARKING_EUR],
    ['Van diesel', DIESEL_EUR],
  ];
  if (extraDeduction) items.push([extraDeduction[0], extraDeduction[1]]);
  if (thrownOut > 0) items.push([`Being seen, ${thrownOut} \u00d7`, -8 * thrownOut]);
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
    songLine: customSong ? `${venueName} \u2022 ${cast.band.name} played \u201c${songTitle}\u201d` : `${venueName} \u2022 ${cast.band.name} played \u201c${NAMES.song}\u201d`,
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
  };
}
