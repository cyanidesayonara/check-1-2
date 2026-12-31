// Seeded randomness, the fake brands, and the oddballs who might turn up tonight.
// Pure: no browser, no clock, no unseeded RNG (tools/check.mjs).

import type { HabitName } from './habits.ts';

export type Rng = () => number;

/** Mulberry32: fast 32-bit seeded generator so every show and bug report replays identically. */
export function createRng(seed: number): Rng {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function pickOne<T>(list: readonly T[], rng: Rng): T {
  return list[Math.floor(rng() * list.length)] ?? list[0]!;
}

export const PLAYERS = ['vocals', 'drums', 'bass', 'guitar', 'piano', 'other'] as const;
export type PlayerKind = (typeof PLAYERS)[number];

export const KINDS = ['vocals', 'guitar', 'bass', 'drums', 'piano', 'other', 'wind'] as const;
export type GearKind = (typeof KINDS)[number];

export const OTHERS = ['accordion', 'harmonica', 'theremin', 'keytar'] as const;
export type OtherInstrument = (typeof OTHERS)[number];

export const NAMES = {
  title: 'Check One Two',
  paper: 'Loud & Wrong',
} as const;

export interface GearSpec {
  name: string;
  short: string;
  the: string;
  /** Units drawn from a bargain power strip (each strip holds STRIP_CAPACITY). */
  load: number;
  home: readonly [number, number];
  /** Stage standing spot for the musician playing this part. */
  stand: readonly [number, number];
  /** How heavily an unfixed fault here weighs on the singer's ego and morning review. */
  weight: number;
}

/** Each bargain power strip trips above 6 units; all gear together draws 12, so both strips are needed. */
export const STRIP_CAPACITY = 6;
/** Left and right stage power strips; right-hand gear plugs into the right strip (PROTOTYPE.md). */
export const STRIPS: readonly (readonly [number, number])[] = [[-5.35, -1.55], [5.35, -1.55]];

export const GEAR: Record<GearKind, GearSpec> = {
  vocals: { name: 'Spitshield mic', short: 'Vocals', the: 'the mic', load: 1, home: [0, 1.72], stand: [0, 0.95], weight: 1.0 },
  guitar: { name: 'Loudmouth 100', short: 'Guitar', the: 'the guitar', load: 3, home: [3.45, -2.45], stand: [2.85, -0.7], weight: 0.9 },
  bass: { name: 'Big Nigel', short: 'Bass', the: 'the bass', load: 3, home: [-3.25, -2.6], stand: [-2.4, -1.1], weight: 0.65 },
  drums: { name: 'Thumpco drum mics', short: 'Drums', the: 'the drums', load: 2, home: [1.75, -1.72], stand: [0, -3.5], weight: 0.9 },
  piano: { name: 'Plinkmaster 61', short: 'Keys', the: 'the keys', load: 1, home: [-4.15, -0.05], stand: [-4.15, -0.85], weight: 0.5 },
  other: { name: 'mystery case', short: 'OTHER', the: 'OTHER', load: 1, home: [4.35, 1.35], stand: [4.6, 0.15], weight: 0.5 },
  wind: { name: 'wind machine', short: 'Wind', the: 'the wind machine', load: 1, home: [1.9, 2.22], stand: [1.9, 2.22], weight: 0 },
};

/** Whose plug it is, in the middle of a sentence. "The other plug" would send anybody to the wrong one. */
export const plugOf = (k: GearKind): string => (k === 'other' ? 'OTHER\u2019s plug' : `the ${GEAR[k].short.toLowerCase()} plug`);

export interface Pronouns {
  he: string;
  his: string;
  him: string;
  himself: string;
  hes: string;
  has: string;
  is: string;
  /** The s on a verb: he turns, they turn. */
  s: string;
}

const HE: Pronouns = { he: 'he', his: 'his', him: 'him', himself: 'himself', hes: 'he\u2019s', has: 'has', is: 'is', s: 's' };
const SHE: Pronouns = { he: 'she', his: 'her', him: 'her', himself: 'herself', hes: 'she\u2019s', has: 'has', is: 'is', s: 's' };
const THEY: Pronouns = { he: 'they', his: 'their', him: 'them', himself: 'themself', hes: 'they\u2019re', has: 'have', is: 'are', s: '' };

export type PartName =
  | 'mane' | 'beehive' | 'pompadour' | 'perm' | 'spikes' | 'afro' | 'mop' | 'bun' | 'combover' | 'curtain' | 'widow' | 'braids' | 'sideburns'
  | 'tophat' | 'bowler' | 'fedora' | 'chef' | 'wizard' | 'viking' | 'crown' | 'knight' | 'pigeon' | 'snorkel' | 'headband'
  | 'shades' | 'glasses' | 'monocle' | 'patch' | 'lashes' | 'moustache' | 'handlebar' | 'beard' | 'longbeard'
  | 'cape' | 'belt' | 'gown' | 'boa' | 'collar' | 'ruff' | 'beads' | 'tie' | 'braces' | 'apron' | 'secondkid';

/** What they came in. The view knows how to cut and print each one. */
export type WearName =
  | 'glam' | 'sequins' | 'leather' | 'tails' | 'knit' | 'robe' | 'bandtee' | 'vest' | 'turtleneck' | 'funky' | 'stripes' | 'armor' | 'tunic'
  | 'office' | 'feathers' | 'cardigan' | 'trench' | 'disco' | 'wetsuit' | 'velvet' | 'chefcoat' | 'holes' | 'tuxedo' | 'crew';

export interface CharacterLook {
  wear: WearName;
  shirt: number;
  legs: number;
  skin: number;
  hair: number;
  shiny?: boolean;
  boots?: number;
  sleeves?: boolean;
  shorts?: boolean;
  belly?: boolean;
  scale?: number;
  wide?: number;
  axe?: number;
  cape?: number;
  boa?: number;
  collar?: number;
  band?: number;
  hat?: number;
  tie?: number;
  parts: readonly PartName[];
}

export interface SingerProfile {
  name: string;
  short: string;
  says: Pronouns;
  /** What this singer does all evening (habits.ts). */
  habit: HabitName;
  flies: string;
  look: CharacterLook;
}

export interface PlayerProfile {
  name: string;
  short: string;
  who: string;
  look: CharacterLook;
}

export type MarkName =
  | 'forklift' | 'goose' | 'crumpet' | 'goblin' | 'thermometer' | 'fish' | 'invoice' | 'moth'
  | 'colander' | 'eclipse' | 'tooth' | 'parking' | 'cardigan' | 'turnip' | 'bolt' | 'cathedral' | 'doorknob';

export interface BandIdentity {
  words: readonly [string, string];
  name: string;
  mark: MarkName;
  hand: boolean;
}

export const SINGERS: readonly SingerProfile[] = [
  { name: 'Rex Vanity', short: 'Rex', says: HE, habit: 'vain', flies: 'hair', look: { wear: 'glam', shirt: 0xd9951a, legs: 0xd0246a, skin: 0xe0a583, hair: 0xf0c04a, shiny: true, boots: 0xf4f0e6, scale: 1.14, parts: ['mane', 'cape', 'belt'], cape: 0x5a1fa0 } },
  { name: 'Duchess Volume', short: 'Duchess', says: SHE, habit: 'grand', flies: 'gown', look: { wear: 'sequins', shirt: 0xc9a227, legs: 0xc9a227, skin: 0x8a5438, hair: 0x7a2fd0, shiny: true, boots: 0xc9a227, scale: 1.12, parts: ['beehive', 'gown', 'boa', 'lashes'], boa: 0xff5fa8 } },
  { name: 'Blaze Pemberton', short: 'Blaze', says: HE, habit: 'restless', flies: 'quiff', look: { wear: 'leather', shirt: 0x1a1a1f, legs: 0x1a1a1f, skin: 0xf0bfa0, hair: 0x15121a, shiny: true, boots: 0xe8e2d0, scale: 0.92, wide: 0.95, parts: ['pompadour', 'sideburns', 'shades', 'belt', 'collar'], collar: 0xd8321e } },
  { name: 'Lord Sequin', short: 'Sequin', says: HE, habit: 'shiny', flies: 'cape', look: { wear: 'tails', shirt: 0xc8ccd8, legs: 0xc8ccd8, skin: 0xf3d3bd, hair: 0xf4f2ee, shiny: true, boots: 0x2a2a33, scale: 1.18, wide: 0.88, parts: ['mane', 'crown', 'monocle', 'ruff', 'cape', 'handlebar'], cape: 0xa3182c } },
  { name: 'Mystic Brenda', short: 'Brenda', says: SHE, habit: 'psychic', flies: 'perm', look: { wear: 'knit', shirt: 0x2f9e8f, legs: 0x5b2a86, skin: 0xe9b492, hair: 0xe2571e, boots: 0x3a2418, scale: 1.0, wide: 1.12, parts: ['perm', 'headband', 'glasses', 'cape', 'beads'], cape: 0x8a4a1a, band: 0xf2ecdc } },
  { name: 'The Great Zoltan\u2019t', short: 'Zoltan\u2019t', says: THEY, habit: 'magic', flies: 'beard', look: { wear: 'robe', shirt: 0x2b2f86, legs: 0x2b2f86, skin: 0xc99574, hair: 0xe4e2ea, boots: 0x3a2418, scale: 1.08, parts: ['wizard', 'longbeard', 'gown', 'cape', 'belt'], cape: 0x2b2f86, hat: 0x2b2f86 } },
];

export const PLAYERS_FOR_HIRE: readonly PlayerProfile[] = [
  { name: 'Gristle McPhee', short: 'Gristle', who: 'once fell off a ferry on purpose', look: { wear: 'bandtee', shirt: 0x2f6f78, legs: 0x1b1a22, skin: 0x8a5a40, hair: 0x141217, sleeves: false, axe: 0xf0c21a, parts: ['spikes', 'patch'] } },
  { name: 'Big Dennis', short: 'Dennis', who: 'also fits kitchens', look: { wear: 'vest', shirt: 0xe9e4d6, legs: 0x2c4a7a, skin: 0xf0b79a, hair: 0x5a3a22, sleeves: false, belly: true, wide: 1.36, scale: 1.08, axe: 0xb0201c, parts: ['bowler', 'moustache', 'braces'] } },
  { name: 'Tall Colin', short: 'Colin', who: 'has not spoken since the second album', look: { wear: 'turtleneck', shirt: 0x4b4954, legs: 0x26242c, skin: 0xe6bd9c, hair: 0x3a2a20, scale: 1.16, wide: 0.86, axe: 0x3366aa, parts: ['tophat', 'sideburns'] } },
  { name: 'Auntie Voltage', short: 'Auntie', who: 'is nobody\u2019s actual aunt', look: { wear: 'funky', shirt: 0xb99a3a, legs: 0x3a2f2a, skin: 0x6e4530, hair: 0x1a1512, axe: 0xff7a2a, parts: ['afro', 'shades', 'beads'] } },
  { name: 'Spoons Malone', short: 'Spoons', who: 'was promised sandwiches', look: { wear: 'stripes', shirt: 0xc7c2b4, legs: 0x2a3552, skin: 0xf0c3a5, hair: 0xb04a1e, sleeves: false, wide: 1.1, axe: 0x2f9e55, parts: ['mop', 'headband'], band: 0xc92a24 } },
  { name: 'Sir Reginald Clank', short: 'Reginald', who: 'insists on the armor', look: { wear: 'armor', shirt: 0x9aa0aa, legs: 0x8a909a, skin: 0x9aa0aa, hair: 0xc92a24, shiny: true, wide: 1.08, axe: 0xd8d8e0, parts: ['knight'] } },
  { name: 'Olaf the Reasonable', short: 'Olaf', who: 'only pillages by appointment', look: { wear: 'tunic', shirt: 0x6b4a2a, legs: 0x4a4038, skin: 0xf0bfa0, hair: 0xd9822b, sleeves: false, wide: 1.2, scale: 1.05, axe: 0x6b3a22, parts: ['viking', 'beard', 'braids'] } },
  { name: 'Kevin from Accounts', short: 'Kevin', who: 'came for the receipts and never left', look: { wear: 'office', shirt: 0xdfe6ee, legs: 0x4a4e58, skin: 0xf2cdb4, hair: 0x6a5138, wide: 0.92, axe: 0x8a8f98, parts: ['combover', 'glasses', 'tie'], tie: 0xa3182c } },
  { name: 'Gerald, a Pigeon', short: 'Gerald', who: 'has never been seen without the head', look: { wear: 'feathers', shirt: 0x8a8f9c, legs: 0xd9822b, skin: 0x8a8f9c, hair: 0x5f6472, belly: true, wide: 1.14, axe: 0xb9c4a0, parts: ['pigeon'] } },
  { name: 'Granny Carnage', short: 'Granny', who: 'bakes between songs', look: { wear: 'cardigan', shirt: 0xe88fb0, legs: 0x6a5a7a, skin: 0xf0cdb8, hair: 0xd6d3da, scale: 0.86, wide: 1.1, axe: 0x15121a, parts: ['bun', 'glasses', 'gown', 'beads'] } },
  { name: 'Mr. Normal Adult', short: 'Mr. Adult', who: 'is definitely one person', look: { wear: 'trench', shirt: 0xb59a6a, legs: 0xb59a6a, skin: 0xf0c3a5, hair: 0x2a1c14, scale: 1.17, wide: 0.95, axe: 0xe8d44a, parts: ['fedora', 'moustache', 'gown', 'belt', 'secondkid'], hat: 0x6a5232 } },
  { name: 'Disco Lazarus', short: 'Lazarus', who: 'sleeps upright', look: { wear: 'disco', shirt: 0xf2f0ea, legs: 0xf2f0ea, skin: 0xb87a55, hair: 0x2a160c, shiny: true, axe: 0xff4fa0, parts: ['perm', 'shades', 'collar', 'beads', 'handlebar'], collar: 0xf2f0ea } },
  { name: 'Wet Susan', short: 'Susan', who: 'came here straight from the sea', look: { wear: 'wetsuit', shirt: 0x1d3f5a, legs: 0x1d3f5a, skin: 0xf0c3a5, hair: 0xf0c21a, shiny: true, boots: 0xf0c21a, axe: 0x20b6c0, parts: ['snorkel'] } },
  { name: 'Baron von Hum', short: 'Baron', who: 'lost the castle in a card game', look: { wear: 'velvet', shirt: 0x2a1420, legs: 0x17131a, skin: 0xdfe0d2, hair: 0x17131a, scale: 1.1, wide: 0.86, axe: 0x5a0f1c, parts: ['widow', 'monocle', 'handlebar', 'ruff'] } },
  { name: 'Chef Inferno', short: 'Chef', who: 'has left something in the oven', look: { wear: 'chefcoat', shirt: 0xf4f1e8, legs: 0x3d4654, skin: 0xe8a07a, hair: 0x2a1c14, belly: true, wide: 1.22, axe: 0xf07018, parts: ['chef', 'moustache', 'apron'] } },
  { name: 'Moth', short: 'Moth', who: 'cannot see any of this', look: { wear: 'holes', shirt: 0x3a3440, legs: 0x201d26, skin: 0xe9e2dc, hair: 0x241c30, wide: 0.84, axe: 0x4a3a5a, parts: ['curtain'] } },
];

export const OTHER_HIMSELF: PlayerProfile = {
  name: 'OTHER',
  short: 'OTHER',
  who: 'is OTHER',
  look: { wear: 'tuxedo', shirt: 0x16151a, legs: 0x16151a, skin: 0xe9d6c6, hair: 0x9a97a0, scale: 1.16, wide: 0.86, parts: [] },
};

const RAW_BANDS: readonly (readonly [string, string, MarkName])[] = [
  ['Velvet', 'Forklift', 'forklift'], ['Goose', 'Tribunal', 'goose'], ['Unholy', 'Crumpet', 'crumpet'], ['Tax', 'Goblin', 'goblin'],
  ['Lukewarm', 'Fury', 'thermometer'], ['Chrome', 'Haddock', 'fish'], ['Badger', 'Invoice', 'invoice'], ['Moth', 'Lawyer', 'moth'],
  ['Midnight', 'Colander', 'colander'], ['Sausage', 'Eclipse', 'eclipse'], ['Leather', 'Dentist', 'tooth'], ['Wizard', 'Parking', 'parking'],
  ['Satan\u2019s', 'Cardigan', 'cardigan'], ['Electric', 'Turnip', 'turnip'], ['Thunder', 'Nan', 'bolt'], ['Damp', 'Cathedral', 'cathedral'],
  ['Sponge', 'Doorknobs', 'doorknob'], // Santtu's idea; check or drop before a public release (docs/DECISIONS.md)
];

export const BANDS: readonly BandIdentity[] = RAW_BANDS.map(([a, b, mark]) => ({
  words: [a, b],
  name: `${a} ${b}`,
  mark,
  hand: /goblin|eclipse|tooth|turnip|doorknob/.test(mark),
}));

export const HIRED_SEATS = ['guitar', 'bass', 'drums', 'piano'] as const;
export type HiredSeat = (typeof HIRED_SEATS)[number];

export interface Cast {
  band: BandIdentity;
  vocals: SingerProfile;
  guitar: PlayerProfile;
  bass: PlayerProfile;
  drums: PlayerProfile;
  piano: PlayerProfile;
  other: PlayerProfile;
}

/** Rolls a new band with nobody returning from the night before. */
export function rollCast(rng: Rng, last?: Cast): Cast {
  const previous = new Set(last ? HIRED_SEATS.map((s) => last[s].name) : []);
  const pool = PLAYERS_FOR_HIRE.filter((p) => !previous.has(p.name));
  const pickFresh = <T>(list: readonly T[], avoid?: T): T => {
    const allowed = avoid ? list.filter((x) => x !== avoid) : list;
    return pickOne(allowed, rng);
  };
  const takePlayer = (): PlayerProfile => {
    const idx = Math.floor(rng() * pool.length);
    return pool.splice(idx, 1)[0] ?? PLAYERS_FOR_HIRE[0]!;
  };
  return {
    band: pickFresh(BANDS, last?.band),
    vocals: pickFresh(SINGERS, last?.vocals),
    guitar: takePlayer(),
    bass: takePlayer(),
    drums: takePlayer(),
    piano: takePlayer(),
    other: OTHER_HIMSELF,
  };
}

/** Fills {R}, {rex}, {band}, {guitar}/{bass}/{drums}/{piano}/{keys} and singer pronouns into a joke template. */
export function fill(text: string, cast: Cast): string {
  return text.replace(/\{(\w+)\}/g, (all, token: string) => {
    if (token === 'R') return cast.vocals.name;
    if (token === 'rex') return cast.vocals.short;
    if (token === 'band') return cast.band.name;
    if (token === 'keys' || token === 'piano') return cast.piano.short;
    if (token === 'guitar' || token === 'bass' || token === 'drums') return cast[token].short;
    const key = token.toLowerCase() as keyof Pronouns;
    const word = cast.vocals.says[key];
    if (word === undefined) return all;
    const first = token[0] ?? '';
    return first === first.toUpperCase() ? word.charAt(0).toUpperCase() + word.slice(1) : word;
  });
}
