// The show by ear: what breaks next, how it sounds, and who gets blamed for it.
// Nothing here says on screen what is wrong. That is the point.
import { KINDS, GEAR } from './rules.js';
export const PLAYERS = KINDS.filter(k => k !== 'wind');

// How a fault sounds. Bass has no treble to lose and a muffled singer is a mercy, so neither goes dull.
const SOUNDS = { vocals: ['cut', 'crackle'], guitar: ['cut', 'dull', 'crackle'], bass: ['cut', 'crackle'], drums: ['cut', 'dull'], keys: ['cut', 'crackle'], other: ['cut', 'dull', 'crackle'] };
export const FIX = { cut: 'Find the cable', crackle: 'Wiggle the jack', dull: 'Thump it' };
export const FOUND = { cut: 'The cable is out', crackle: 'Loose jack', dull: 'Blanket on the amp' };
export const COST = { cut: 1, crackle: 0.55, dull: 0.5 }; // how much a crowd minds, compared with silence
const AHEAD = 8; // seconds a track has to keep playing for its loss to be a fair question

/** Picks the next fault, or null when nobody who could break is playing right now. */
export function nextFault({ items, playing, t, past, rnd = Math.random }) {
  const last = past[past.length - 1], count = k => past.filter(p => p.kind === k).length;
  const heard = k => { let n = 0; for (let s = 0; s < AHEAD; s += 0.5) n += playing(k, t + s) ? 1 : 0; return n / (AHEAD * 2) > 0.75; };
  let can = PLAYERS.filter(k => items[k].has && items[k].placed && items[k].strip !== null && !items[k].fault && k !== last?.kind && heard(k));
  if (!past.length && can.some(k => k === 'drums' || k === 'guitar')) can = can.filter(k => k === 'drums' || k === 'guitar'); // start with an easy one
  if (!can.length) return null;
  const few = Math.min(...can.map(count)); can = can.filter(k => count(k) === few);
  const kind = can[Math.floor(rnd() * can.length)], ways = SOUNDS[kind].filter(s => past.length > 1 ? s !== last.sound || SOUNDS[kind].length < 2 : s === 'cut');
  return { kind, sound: ways[Math.floor(rnd() * ways.length)] };
}
/** Fix things fast and you get a breather. It gets shorter. */
export const rest = n => Math.max(4.5, 8 - n * 0.5);

// The singer is always wrong about whose fault it is. A sharp roadie can use that.
export const WRONG = {
  guitar: ['The guitar. It’s always the guitar.', '{guitar}! You’re ruining me!'], bass: ['It’s the bass player. Look at that face.', '{bass}! Stop doing that!'], drums: ['Drums! Hit them properly!', '{drums} is off. I can feel it.'],
  keys: ['{keys} on keys is finished.', 'It’s the keys. I never wanted keys.'], other: ['It’s him. It’s OTHER.', 'OTHER! What have you done?'], vocals: ['I’m a professional. I’m never the problem.'],
};
/** Somebody innocent, for the singer to point at. */
export function scapegoat(items, guilty, rnd = Math.random) { const a = PLAYERS.filter(k => k !== guilty && k !== 'vocals' && items[k].has && !items[k].fault && items[k].strip !== null); return a.length ? a[Math.floor(rnd() * a.length)] : null; }

// The sound desk is at the back of the room, holding a pie. It helps late and badly.
export const HINT = {
  cut: { drums: 'Nobody out here knows when to clap.', bass: 'The floor has stopped shaking. I liked the floor.', guitar: 'I can hear all the words. That’s not good.', keys: 'Something posh has stopped.', other: 'I miss him. I can’t explain it.', vocals: '{He} stopped singing. Do we have to fix it?' },
  crackle: { bass: 'Something low is frying.', guitar: 'Something with strings is frying.', keys: 'Something posh is frying.', other: 'Somebody very serious is frying.', vocals: '{Hes} breaking up. Like {he} did with the last three bands.' },
  dull: { drums: 'Is somebody hitting a sofa?', guitar: 'The loud one is playing inside a cupboard.', other: 'I think someone has sat on OTHER.' },
};
