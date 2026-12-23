// "I Did It All Myself": an original song, as words and notes. music/render.py plays them on recorded
// instruments and writes prototype/song/*.mp3, which is what the game loads.
export const BPM = 132, STEP = 60 / BPM / 4, BAR = STEP * 16;

const FORM = [['Intro', 4], ['Verse', 8], ['Build', 4], ['Chorus', 8], ['Verse', 8], ['Build', 4], ['Chorus', 8], ['Solo', 8], ['Break', 4], ['Chorus', 8], ['End', 2]];
let b0 = 0;
export const SECTIONS = FORM.map(([name, bars]) => { const s = { name, bar: b0, bars, t: b0 * BAR, end: (b0 + bars) * BAR }; b0 += bars; return s; });
export const SONG_LEN = b0 * BAR + 1.6;

// Roots as MIDI notes for a low guitar string; one per bar.
const N = { A: 45, G: 43, D: 38, F: 41, C: 48, E: 40 };
const CH = {
  Intro: 'A A G D', Verse: 'A A G D A A F G', Build: 'F G F E', Chorus: 'C G A F C G F G', Solo: 'A F C G A F C G', Break: 'A A F G', End: 'C C',
};
const chordAt = (s, i) => CH[s.name].split(' ')[i];
const MINOR = { A: 1, D: 0, E: 0 };

// ---------- Words ----------
// [step, length, note, vowel path, onset, text]
const chorusA = [[0, 2, 67, 'ai', '', 'I'], [2, 2, 72, 'I', 'd', 'did'], [4, 2, 72, 'I', '', 'it'], [6, 4, 76, 'o', '', 'all'], [10, 2, 74, 'ai', 'm', 'my']];
const chorus = [
  [0, [...chorusA, [12, 11, 74, 'e', 's', 'self']]], [2, [...chorusA, [12, 11, 72, 'e', 's', 'self']]],
  [4, [[0, 2, 76, 'o', 'n', 'No'], [2, 2, 76, 'V', 'b', 'bo'], [4, 2, 76, 'i', 'd', 'dy'], [6, 6, 79, 'e', 'h', 'helped'], [16, 2, 74, 'o', 'n', 'no'], [18, 2, 74, 'V', 'b', 'bo'], [20, 2, 74, 'i', 'd', 'dy'], [22, 6, 71, 'e', 'h', 'helped']]],
  [6, [[0, 2, 69, 'ai', '', 'I'], [2, 2, 72, 'I', 'd', 'did'], [4, 2, 72, 'I', '', 'it'], [6, 4, 77, 'o', '', 'all'], [10, 2, 76, 'ai', 'm', 'my'], [12, 14, 74, 'e', 's', 'self']]],
];
const line9 = (w) => w.map(([t, v, c], i) => [[2, 4, 6, 8, 10, 12, 14, 16, 20][i], i === 7 ? 4 : i === 8 ? 5 : 2, [57, 60, 60, 60, 57, 60, 62, 64, 60][i], v, c, t]);
const line6 = (w, p) => w.map(([t, v, c], i) => [[2, 4, 6, 8, 12, 16][i], [2, 2, 2, 4, 4, 9][i], p[i], v, c, t]);
const P2 = [59, 59, 59, 62, 59, 57], P4 = [65, 65, 64, 62, 60, 62];
const verse1 = [
  [0, line9([['I', 'ai', ''], ['car', 'A', 'k'], ['ried', 'i', 'r'], ['ev', 'e', ''], ['ery', 'i', 'r'], ['am', 'A', ''], ['pli', 'I', 'p'], ['fi', 'ai', 'f'], ['er', 'r', '']])],
  [2, line6([['I', 'ai', ''], ['drove', 'o', 'd'], ['the', 'V', 'd'], ['van', 'A', 'f'], ['all', 'o', ''], ['night', 'ai', 'n']], P2)],
  [4, [[2, 2, 57, 'ai', '', 'I'], [4, 2, 60, 'I', 'r', 'rigged'], [6, 2, 60, 'V', 'd', 'the'], [8, 2, 60, 'ai', 'l', 'lights'], [10, 2, 57, 'I', 'w', 'with'], [12, 2, 60, 'V', 'd', 'just'], [14, 2, 62, 'ai', 'm', 'my'], [16, 8, 64, 'i', 't', 'teeth']]],
  [6, line6([['I', 'ai', ''], ['got', 'a', 'g'], ['the', 'V', 'd'], ['wi', 'ai', 'w'], ['ring', 'I', 'r'], ['right', 'ai', 'r']], P4)],
];
const verse2 = [
  [0, line9([['I', 'ai', ''], ['sol', 'a', 's'], ['dered', 'r', 'd'], ['ev', 'e', ''], ['ery', 'i', 'r'], ['sin', 'I', 's'], ['gle', 'V', 'g'], ['ca', 'ei', 'k'], ['ble', 'V', 'b']])],
  [2, line6([['I', 'ai', ''], ['swept', 'e', 's'], ['the', 'V', 'd'], ['floor', 'o', 'f'], ['a', 'V', ''], ['lone', 'o', 'l']], P2)],
  [4, line9([['There’s', 'e', 'd'], ['no', 'o', 'n'], ['man', 'A', 'm'], ['dressed', 'e', 'd'], ['in', 'I', ''], ['black', 'A', 'b'], ['be', 'i', 'b'], ['hind', 'ai', 'h'], ['me', 'i', 'm']])],
  [6, line6([['I’m', 'ai', ''], ['up', 'V', ''], ['here', 'i', 'h'], ['on', 'a', ''], ['my', 'ai', 'm'], ['own', 'o', '']], P4)],
];
const build = [
  [0, [[0, 2, 65, 'I', '', 'If'], [2, 2, 65, 'u', 'y', 'you'], [4, 2, 65, 'i', 's', 'see'], [6, 2, 67, 'V', 's', 'some'], [8, 2, 65, 'a', 'b', 'bo'], [10, 4, 64, 'i', 'd', 'dy'], [16, 4, 67, 'o', 'k', 'craw'], [20, 7, 62, 'I', 'l', 'ling']]],
  [2, [[0, 2, 69, 'A', 'd', 'that’s'], [2, 2, 69, 'ai', 'm', 'my'], [4, 2, 69, 'A', 't', 'ta'], [6, 2, 71, 'e', 'l', 'lent'], [8, 4, 69, 'A', 'p', 'pas'], [12, 4, 67, 'I', 's', 'sing'], [16, 12, 68, 'u', 't', 'through']]],
];
const ask = (q, v, c) => [[0, 2, 65, 'u', 'h', 'Who'], [2, 2, 65, v, c, q], [4, 3, 67, 'I', '', 'it?']];
const brk = [[0, ask('did', 'I', 'd')], [1, ask('built', 'I', 'b')], [2, ask('lit', 'I', 'l')], [3, [[0, 2, 69, 'u', 'h', 'Who’s'], [2, 2, 69, 'V', 'd', 'the'], [4, 4, 71, 'V', 'w', 'one?']]]];
const shouts = [0, 1, 2].map(b => [b, [[8, 2, 69, 'ai', '', 'I'], [10, 4, 72, 'I', 'd', 'did!']]]).concat([[3, [[10, 2, 74, 'i', 'm', 'Me!'], [12, 4, 74, 'i', 'm', 'Me!']]]]);
const lastChorus = [...chorus.slice(0, 3), [6, [...chorus[3][1].slice(0, 5), [12, 4, 74, 'e', 's', 'se-'], [16, 4, 74, 'e', '', 'e-'], [20, 10, 76, 'e', '', 'e-'], [32, 26, 72, 'e', '', 'elf!']]]];

const VOX = [], CROWD = [];
{ let v = 0, c = 0; for (const s of SECTIONS) { const put = (list, out) => list.forEach(([b, l]) => l.forEach((n, i) => out.push({ t: (s.bar + b) * BAR + n[0] * STEP, len: n[1] * STEP, midi: n[2], v: n[3], c: n[4], text: n[5], line: i === 0, sec: s.name })));
  if (s.name === 'Verse') put(v++ ? verse2 : verse1, VOX); if (s.name === 'Build') put(build, VOX); if (s.name === 'Break') { put(brk, VOX); put(shouts, CROWD); } if (s.name === 'Chorus') put(++c === 3 ? lastChorus : chorus, VOX); } }

// Captions, one per sung line.
export const LYRICS = (() => { const out = []; for (const n of [...VOX, ...CROWD].sort((a, b) => a.t - b.t)) { if (n.line) out.push({ t: n.t, end: 0, w: [] }); const l = out[out.length - 1]; l.w.push(n.text); l.end = n.t + n.len; }
  const JOIN = { car: 1, ev: 1, am: 1, pli: 1, fi: 1, wi: 1, sol: 1, sin: 1, ca: 1, a: 1, be: 1, some: 1, bo: 1, craw: 1, ta: 1, pas: 1, my: 0, No: 1, no: 1, 'se-': 1, 'e-': 1 };
  const join = w => w.reduce((s, x, i) => { const p = w[i - 1]; const glue = p && (JOIN[p] && !(p === 'my') && !(/^no$/i.test(p) && x !== 'bo') || (p === 'my' && x === 'self') || (p === 'my' && x === 'se-')); return s + (i && !glue ? ' ' : '') + x; }, '').replace('se-e-e-elf!', 'seeeelf!');
  return out.map(l => ({ t: l.t, end: l.end + 0.25, text: join(l.w) })); })();

// ---------- The other parts, as note lists ----------
const GTR = [], BASS = [], KEYS = [], DRUMS = [], LEAD = [], OTHER = [];
const fill = (bar, k) => { const p = [['sn', 8], ['sn', 10], ['t1', 12], ['t1', 13], ['t2', 14], ['t3', 15]], q = [['sn', 0], ['sn', 2], ['t1', 4], ['t1', 6], ['t2', 8], ['t2', 9], ['t3', 10], ['t3', 11], ['sn', 12], ['sn', 13], ['sn', 14], ['sn', 15]]; (k ? q : p).forEach(([d, s]) => DRUMS.push({ t: bar * BAR + s * STEP, d, a: 0.75 + s * 0.016 })); };
for (const s of SECTIONS) for (let i = 0; i < s.bars; i++) {
  const c = chordAt(s, i), r = N[c], bar = s.bar + i, T = k => (bar * 16 + k) * STEP, last = i === s.bars - 1, g = (k, l, n, mute = 0, a = 1) => GTR.push({ t: T(k), len: l * STEP, midi: n, mute, a }), b = (k, l, n, a = 1) => BASS.push({ t: T(k), len: l * STEP, midi: n, a }), d = (k, n, a = 1) => DRUMS.push({ t: T(k), d: n, a });
  const low = r - 12 < 28 ? r : r - 12, triad = [0, MINOR[c] ? 3 : 4, 7];
  if (s.name === 'Intro' || s.name === 'Verse') {
    // The riff: a shove, two grumbles, a shrug.
    g(0, 3, r); g(3, 1, r, 1, 0.8); g(4, 2, r, 1); g(6, 2, r + 3); g(8, 3, r + 5); g(11, 1, r, 1, 0.8); g(12, 2, r + 3); g(14, 2, r, 1);
    for (let k = 0; k < 16; k += 2) b(k, 1.8, k === 6 ? low + 3 : k === 8 ? low + 5 : k === 12 ? low + 3 : low, k % 8 ? 0.85 : 1);
    [0, 6, 8, 11].forEach(k => d(k, 'kk', k === 11 ? 0.6 : 1)); [4, 12].forEach(k => d(k, 'sn')); for (let k = 0; k < 16; k += 2) d(k, 'hh', k % 4 ? 0.55 : 0.9);
    if (i === 0) d(0, 'cr', 0.8); if (last) fill(bar, 0);
    if (s.name === 'Verse') [2, 6, 10, 14].forEach(k => triad.forEach(x => KEYS.push({ t: T(k), len: STEP * 1.2, midi: r + 12 + x, a: 0.55 }))); else if (i >= 2) triad.forEach(x => KEYS.push({ t: T(0), len: STEP * 15, midi: r + 12 + x, a: 0.5 + i * 0.1 }));
    if (s.name === 'Intro' && i >= 2) [[0, i === 2 ? 74 : 78], [8, i === 2 ? 71 : 81]].forEach(([k, m]) => OTHER.push({ t: T(k), len: STEP * 7.8, midi: m, a: 0.9 })); if (s.name === 'Verse' && s.bar > 20) OTHER.push({ t: T(0), len: STEP * 15.6, midi: { A: 76, G: 74, D: 74, F: 72 }[c], a: 0.55 });
  } else if (s.name === 'Build') {
    for (let k = 0; k < 16; k += 2) { g(k, 1.7, r, 1, 0.7 + (i * 8 + k / 2) * 0.012); b(k, 1.8, low); d(k, 'kk', 0.7); } for (let k = i < 2 ? 0 : 0; k < 16; k += i < 2 ? 4 : i === 2 ? 2 : 1) d(k, 'sn', 0.35 + (i * 16 + k) / 64 * 0.6);
    triad.forEach(x => KEYS.push({ t: T(0), len: STEP * 15.5, midi: r + 12 + x, a: 0.5 + i * 0.13 }));
  } else if (s.name === 'Chorus' || s.name === 'Solo') {
    const solo = s.name === 'Solo';
    if (!solo) { g(0, 6, r); g(6, 4, r); g(10, 2, r); g(12, 4, r); } else { g(0, 14, r, 0, 0.6); }
    for (let k = 0; k < 16; k += 2) b(k, 1.85, last && k > 11 ? low + (k - 10) : k === 14 ? low + 7 : k === 6 ? low + 12 : low, k % 4 ? 0.85 : 1);
    [0, 2, 8, 10].forEach(k => d(k, 'kk')); [4, 12].forEach(k => d(k, 'sn', 1.1)); for (let k = 0; k < 16; k += 4) d(k, solo ? 'rd' : 'oh', 0.8); if (i % 2 === 0) d(0, 'cr'); if (last) fill(bar, 1); else if (i === 3) fill(bar, 0);
    triad.concat(12).forEach(x => KEYS.push({ t: T(0), len: STEP * 15.6, midi: r + (r > 45 ? 0 : 12) + x, a: solo ? 0.55 : 0.8 }));
    // OTHER answers the singer. He has asked OTHER not to.
    if (!solo && i % 2 === 1) [[4, 84], [6, 83], [8, 79], [10, 81], [12, 79]].forEach(([k, m]) => OTHER.push({ t: T(k), len: STEP * (k === 12 ? 3.8 : 1.95), midi: m, a: 1 }));
    if (solo && i > 3) OTHER.push({ t: T(0), len: STEP * 15.6, midi: [76, 77, 79, 74][i - 4], a: 0.7 });
  } else if (s.name === 'Break') {
    [0, 4, 8, 12].forEach(k => d(k, 'kk')); [4, 12].forEach(k => d(k, 'cl')); if (i === 3) fill(bar, 1); [0, 6].forEach(k => b(k, 2, low)); if (i === 3) g(8, 8, N.G, 0, 0.8);
    triad.forEach(x => KEYS.push({ t: T(8), len: STEP * 5, midi: r + 12 + x, a: 0.6 }));
  } else if (i === 0) { OTHER.push({ t: T(0), len: STEP * 30, midi: 79, a: 1 }); g(0, 30, r); g(0, 30, r + 12); b(0, 30, low); d(0, 'kk'); d(0, 'cr', 1.2); [0, 4, 7, 12, 16].forEach(x => KEYS.push({ t: T(0), len: STEP * 29, midi: r + 12 + x, a: 0.8 })); for (let k = 2; k < 14; k++) d(k, k % 2 ? 't2' : 'sn', 0.3 + k * 0.05); d(16, 'kk'); d(16, 'cr', 1.2); d(16, 'sn'); }
}
{ // The guitar solo. Bends are written as [from, to].
  const s = SECTIONS.find(x => x.name === 'Solo').bar * 16;
  const S = [[0, 6, [74, 76]], [6, 2, 72], [8, 2, 69], [10, 2, 72], [12, 4, 69], [16, 2, 67], [18, 2, 69], [20, 2, 72], [22, 4, [74, 76]], [26, 2, 72], [28, 4, 69],
    [32, 2, 76], [34, 2, 79], [36, 2, 76], [38, 2, 74], [40, 2, 72], [42, 2, 74], [44, 4, 76], [48, 6, [77, 79]], [54, 2, 76], [56, 2, 74], [58, 2, 71], [60, 4, 74],
    [64, 1, 69], [65, 1, 72], [66, 1, 76], [67, 1, 72], [68, 1, 69], [69, 1, 72], [70, 1, 76], [71, 1, 72], [72, 1, 69], [73, 1, 72], [74, 1, 76], [75, 1, 72], [76, 1, 74], [77, 1, 76], [78, 2, 79],
    [80, 1, 77], [81, 1, 76], [82, 1, 72], [83, 1, 69], [84, 1, 77], [85, 1, 76], [86, 1, 72], [87, 1, 69], [88, 4, [79, 81]], [92, 4, 81], [96, 2, 84], [98, 2, 79], [100, 2, 76], [102, 2, 79], [104, 2, 84], [106, 2, 79], [108, 4, 76], [112, 16, [81, 83]]];
  S.forEach(([k, l, m]) => LEAD.push({ t: (s + k) * STEP, len: l * STEP, midi: Array.isArray(m) ? m[0] : m, to: Array.isArray(m) ? m[1] : m })); }
export const PARTS = { drums: DRUMS, bass: BASS, guitar: GTR, lead: LEAD, keys: KEYS, other: OTHER, vocals: VOX, crowd: CROWD };

// Whatever came out of the case.
export const OTHERS = ['accordion', 'harmonica', 'theremin', 'keytar'];
export const STEMS = ['drums', 'bass', 'guitar', 'keys', 'vocals', 'other'];
