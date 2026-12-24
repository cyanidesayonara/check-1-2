// What can go wrong, how it looks, and what the papers said about it.
import { NAMES } from './names.js';
const g = NAMES.gear;
export const KINDS = ['vocals', 'guitar', 'bass', 'drums', 'keys', 'other', 'wind'];
export const GEAR = {
  guitar: { name: g.guitar, short: 'Guitar', load: 3, home: [3.6, -2.6], slow: 0.55, w: 0.9, dock: [-7.6, -2.9], fault: ['Loose jack', 'Wiggle the jack'] },
  bass: { name: g.bass, short: 'Bass', load: 3, home: [-3.3, -2.75], slow: 0.5, w: 0.65, dock: [-9.0, -2.7], fault: ['Blown fuse', 'Swap the fuse'] },
  drums: { name: g.drums, short: 'Drums', load: 2, home: [1.85, -2.1], slow: 0.8, w: 0.9, dock: [-7.7, -1.2], fault: ['Muted', 'Unmute the drums'] },
  keys: { name: g.keys, short: 'Keys', load: 1, home: [-4.2, -0.05], slow: 0.7, w: 0.5, dock: [-9.2, -0.6], fault: ['Jammed key', 'Free it with a knife'] },
  other: { name: g.other, short: 'Other', load: 1, home: [4.45, 1.45], slow: 0.8, w: 0.5, dock: [-8.6, 2.15], fault: ['Wrong adapter', 'Try the other adapter'] },
  vocals: { name: g.vocals, short: 'Vocals', load: 1, home: [0, 1.75], slow: 0.9, w: 1, dock: [-7.9, 0.4], fault: ['Lipstick', 'Unblock the mic'] },
  wind: { name: g.wind, short: 'Wind', load: 1, home: [1.95, 2.3], slow: 0.8, w: 0, dock: [-9.6, 1.1], fault: null },
};
export const LIVE = { smoke: ['Overheating', 'Hit it'], droop: ['Sagging', 'Tighten the stand'], loose: ['Coming loose', 'Push it back in'], trip: ['Cable pulled out', ''] };
export const STRIPS = [[-5.45, -1.55], [5.45, -1.55]], CAP = 6;

export function runningOrder(items, song, strips, rnd = Math.random) {
  const M = song.moments, out = [], used = {}; const add = (t, kind, type, mine) => { out.push({ t: Math.max(4, t), kind, type, mine }); used[kind] = (used[kind] || 0) + 1; };
  // Your own mistakes arrive first, just before the bits people came for.
  const mine = KINDS.filter(k => items[k].fault?.hidden && items[k].strip !== null).sort((a, b) => GEAR[b].w - GEAR[a].w), slots = M.map(m => m.t - 5);
  const solo = M.findIndex(m => m.name === 'Solo'); mine.forEach((k, i) => { const s = k === 'guitar' && solo > 0 && slots[solo] ? solo : slots.findIndex(Boolean); if (s >= 0 && slots[s]) { add(slots[s], k, 'mine', true); slots[s] = 0; } else add(12 + i * 9, k, 'mine', true); });
  const pool = [['vocals', 'droop'], ['guitar', 'smoke'], ['other', 'trip'], ['drums', 'loose'], ['keys', 'trip'], ['bass', 'smoke'], ['vocals', 'trip'], ['guitar', 'trip'], ['other', 'loose']].filter(([k]) => items[k].has); let i = Math.floor(rnd() * pool.length);
  const next = pref => { let p = pref && pool.find(x => x[0] === pref[0] && x[1] === pref[1]); if (!p || used[p[0]] > 1) for (let q = 0; q < pool.length; q++) { p = pool[i++ % pool.length]; if (!(used[p[0]] > 1)) break; } return p; };
  slots.forEach((t, s) => { if (t > 6) { const p = next(s === solo ? ['guitar', 'smoke'] : s === slots.length - 1 ? ['vocals', 'droop'] : null); if (p) add(t, p[0], p[1]); } });
  M.forEach((m, s) => { const gap = (M[s + 1]?.t ?? song.len) - m.t; for (const k of gap > 30 ? [0.28, 0.6] : gap > 18 ? [0.45] : []) { const p = next(); if (p) add(m.t + gap * k, p[0], p[1]); } });
  strips.forEach((s, n) => { if (s.load > CAP) out.push({ t: (M[0]?.t ?? 25) - 2, strip: n, type: 'overload', mine: true }); });
  return out.sort((a, b) => a.t - b.t);
}

// {names} and {pronouns} are filled in by roster.js.
export const BLAME = {
  vocals: ['Is this on? I am definitely on.', 'My microphone is jealous.', 'Sabotage. It’s the only explanation.'], guitar: ['Who hired {guitar}?', 'I could play that. I choose not to.'], drums: ['{drums} is hitting them wrong.', 'Somebody has stolen the rhythm.'],
  bass: ['Something is slightly better.', 'Was there always a bassist?'], keys: ['Finally.', 'Nobody touch it.'], other: ['Who is that man?', 'I never approved an OTHER.'], power: ['I meant to do that!', 'They can’t handle my electricity.'],
};
export const CREDIT = ['I fixed it. With my voice.', 'You’re welcome.', 'I just looked at it and it worked.', 'That’s called stage presence.', 'I heal machines now.', 'Another thing I did myself.'];
export const HECKLE = ['Boo!', 'Booooo!', 'Refund!', 'Louder!', 'Play the good one!', 'Is it broken?', 'I left work for this!'];
export const REVIEWS = {
  booed: ['Singer storms off, takes own applause along', '{R} blamed the sound, the lights, the building and “a bearded shape”.'],
  thrown: ['Stage invader repairs equipment, is removed', '“It came at me with a screwdriver,” said {R}, whose microphone then worked.'],
  power: ['Power cut hailed as bold artistic choice', '“I felt the darkness was right,” said {R}, who had been screaming for an electrician.'],
  vocals: ['{R} silent for %s seconds. Fans call it {his} best work', '{He} {has} already asked for a songwriting credit on the silence.'],
  guitar: ['Air guitar solo praised as “brave”', 'For %s seconds the guitarist played nothing, with enormous feeling.'],
  drums: ['Drummer hits things. Things decline to respond', 'For %s seconds {drums} was simply exercising in public.'],
  bass: ['Bass missing for %s seconds. Nobody noticed', 'The bassist also did not notice.'],
  keys: ['Keyboard falls silent for %s seconds', '“Finally,” said {R}, off the record, into a working microphone.'],
  other: ['OTHER falls silent for %s seconds', 'Critics agree something was missing. Critics cannot agree on what.'],
  none: ['{R} does it all {himself}, perfectly', 'No crew was visible all evening, because according to the singer there isn’t one.'],
};
