// "I Did It All Myself": an original song, played by six separate synthesised instruments.
// Pure arithmetic, no Web Audio, so it can be rendered and checked outside a browser.
export const SR = 44100, BPM = 132, STEP = 60 / BPM / 4, BAR = STEP * 16;
const hz = m => 440 * 2 ** ((m - 69) / 12);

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

// ---------- Synthesis ----------
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 1073741823.5 - 1;
function biquad(type, f, q, gain = 0) { const w = 2 * Math.PI * f / SR, c = Math.cos(w), s = Math.sin(w), al = s / (2 * q), A = 10 ** (gain / 40); let b, a;
  if (type === 'lp') { b = [(1 - c) / 2, 1 - c, (1 - c) / 2]; a = [1 + al, -2 * c, 1 - al]; } else if (type === 'hp') { b = [(1 + c) / 2, -(1 + c), (1 + c) / 2]; a = [1 + al, -2 * c, 1 - al]; } else if (type === 'bp') { b = [al, 0, -al]; a = [1 + al, -2 * c, 1 - al]; } else { b = [1 + al * A, -2 * c, 1 - al * A]; a = [1 + al / A, -2 * c, 1 - al / A]; }
  const [b0, b1, b2, a1, a2] = [b[0], b[1], b[2], a[1], a[2]].map(x => x / a[0]); let x1 = 0, x2 = 0, y1 = 0, y2 = 0; return x => { const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; return y; }; }
// A plucked string: noise going round a delay line until it gives up.
function pluck(out, t, f, dur, amp, { bright = 0.5, sustain = 0.996, to = f, vib = 0 } = {}) {
  const n0 = Math.round(t * SR), n = Math.min(out.length - n0, Math.round((dur + 0.03) * SR)), L = Math.ceil(SR / Math.min(f, to)) + 4, line = new Float32Array(L); let w = 0, lp = 0, last = 0;
  const P = SR / f; let e = 0; for (let i = 0; i < P; i++) { e += (rnd() - e) * bright; line[i] = e; } let m = 0; for (let i = 0; i < P; i++) m += line[i]; m /= P; for (let i = 0; i < P; i++) line[i] -= m; w = Math.floor(P) + 1;
  const rel = 0.02 * SR, body = dur * SR;
  for (let i = 0; i < n; i++) { const x = i / body, ff = to === f && !vib ? f : f + (to - f) * Math.min(1, Math.max(0, x * 3 - 0.25)) + (vib && x > 0.45 ? Math.sin(i / SR * 36) * f * 0.007 * vib : 0), per = SR / ff - 0.5; let p = w - per; while (p < 0) p += L; const k = p | 0, fr = p - k, y = line[k % L] * (1 - fr) + line[(k + 1) % L] * fr; lp = (y + last) * 0.5; last = y; line[w % L] = lp * sustain; w = (w + 1) % L; out[n0 + i] += y * amp * (i > body ? Math.max(0, 1 - (i - body) / rel) : 1); }
}
function* amp(x, { drive, hp = 90, lp = 4600, mid = 3, level }) { const a = biquad('hp', hp, 0.7), p = biquad('pk', 900, 0.8, mid), l1 = biquad('lp', lp, 0.8), l2 = biquad('lp', lp * 1.1, 0.7), dc = biquad('hp', 60, 0.7); let prev = 0; for (let i = 0; i < x.length; i++) { const v = a(x[i]) * drive, m = (v + prev) / 2; prev = v; const y = (Math.tanh(v + 0.12) + Math.tanh(m + 0.12)) / 2; x[i] = l2(l1(p(dc(y)))) * level; if (i % 60000 === 0) yield; } }

function* drums(o) {
  const hits = { kk(n, a) { let ph = 0; for (let i = 0; i < 0.32 * SR; i++) { const t = i / SR; ph += (46 + 130 * Math.exp(-t * 38)) / SR; const v = Math.sin(ph * 6.283) * Math.exp(-t * 11) + (i < 180 ? rnd() * 0.35 * (1 - i / 180) : 0); add(n + i, Math.tanh(v * 1.8) * 0.75 * a); } },
    sn(n, a) { const bp = biquad('bp', 1900, 0.5), h = biquad('hp', 260, 0.7); let ph = 0; for (let i = 0; i < 0.3 * SR; i++) { const t = i / SR; ph += (188 + 90 * Math.exp(-t * 60)) / SR; const z = rnd(); add(n + i, (Math.tanh((Math.sin(ph * 6.283) * Math.exp(-t * 22) * 0.9 + h(bp(z) * 1.9 + z * 0.25) * Math.exp(-t * 15)) * 1.6)) * 0.62 * a); } },
    cl(n, a) { const bp = biquad('bp', 1300, 1.4); for (let i = 0; i < 0.2 * SR; i++) { const t = i / SR, e = [0, 0.011, 0.023].reduce((s, d) => s + (t > d ? Math.exp(-(t - d) * 110) : 0), 0) + Math.exp(-t * 24) * 0.35; add(n + i, bp(rnd()) * e * 1.3 * a); } },
    hh(n, a) { metal(n, a * 0.23, 0.06, 7600); }, oh(n, a) { metal(n, a * 0.26, 0.34, 6400); }, rd(n, a) { metal(n, a * 0.22, 0.5, 5200); }, cr(n, a) { metal(n, a * 0.42, 1.7, 3600); },
    t1(n, a) { tom(n, a, 165); }, t2(n, a) { tom(n, a, 122); }, t3(n, a) { tom(n, a, 88); } };
  const add = (i, v) => { if (i < o.length) o[i] += v; };
  const tom = (n, a, f) => { let ph = 0; for (let i = 0; i < 0.34 * SR; i++) { const t = i / SR; ph += f * (1 + 0.7 * Math.exp(-t * 26)) / SR; add(n + i, Math.tanh((Math.sin(ph * 6.283) * Math.exp(-t * 10) + rnd() * 0.18 * Math.exp(-t * 50)) * 1.5) * 0.6 * a); } };
  const metal = (n, a, dur, cut) => { const h = biquad('hp', cut, 0.8), R = [1, 1.342, 1.531, 1.932, 2.506, 2.79]; for (let i = 0; i < dur * 2.2 * SR; i++) { const t = i / SR; let s = 0; for (const r of R) s += (((t * 523 * r) % 1) < 0.5 ? 1 : -1); add(n + i, h(s * 0.13 + rnd() * 0.75) * Math.exp(-t * 4.2 / dur) * a); } };
  let k = 0; for (const h of DRUMS) { hits[h.d](Math.round((h.t + Math.abs(rnd()) * 0.003) * SR), h.a * (0.94 + Math.abs(rnd()) * 0.08)); if (++k % 6 === 0) yield; }
}
function* bass(o) { let k = 0; for (const n of BASS) { pluck(o, n.t, hz(n.midi), n.len, 0.9 * n.a, { bright: 0.42, sustain: 0.9985 }); const n0 = Math.round(n.t * SR), L = Math.round(n.len * SR), f = hz(n.midi); for (let i = 0; i < L && n0 + i < o.length; i++) o[n0 + i] += Math.sin(i / SR * f * 6.283) * 0.32 * n.a * Math.min(1, i / 200, (L - i) / 500); if (++k % 12 === 0) yield; } yield* amp(o, { drive: 1.7, hp: 30, lp: 1500, mid: 2, level: 0.62 }); }
function* guitar(o) {
  const lead = new Float32Array(o.length); let k = 0;
  for (const n of GTR) { for (const [iv, a] of [[0, 1], [7, 0.8], [12, 0.65]]) pluck(o, n.t + iv * 0.0006, hz(n.midi + iv) * (1 + rnd() * 0.0012), n.len, 0.5 * a * n.a, n.mute ? { bright: 0.3, sustain: 0.93 } : { bright: 0.75, sustain: 0.9992 }); if (++k % 6 === 0) yield; }
  yield* amp(o, { drive: 6.5, hp: 105, lp: 4300, mid: 4, level: 0.42 });
  for (const n of LEAD) { pluck(lead, n.t, hz(n.midi), n.len * 1.04, 0.95, { bright: 0.8, sustain: 1, to: hz(n.to), vib: n.len > 0.4 ? 1 : 0 }); if (++k % 8 === 0) yield; }
  yield* amp(lead, { drive: 9, hp: 260, lp: 3900, mid: 7, level: 0.5 }); const D = Math.round(STEP * 3 * SR); for (let i = 0; i < o.length; i++) { if (i >= D) lead[i] += lead[i - D] * 0.26; o[i] += lead[i]; if (i % 400000 === 0) yield; }
}
function* keys(o) { // A tired organ with a rotating speaker.
  const draw = [[0.5, 0.35], [1, 1], [2, 0.7], [3, 0.45], [4, 0.3], [6, 0.12]]; let k = 0;
  for (const n of KEYS) { const f = hz(n.midi), n0 = Math.round(n.t * SR), L = Math.round((n.len + 0.03) * SR); for (const [m, a] of draw) { const w = f * m * 6.28318 / SR; if (f * m > 9000) continue; let ph = Math.abs(rnd()) * 6; for (let i = 0; i < L && n0 + i < o.length; i++) { ph += w * (1 + 0.0022 * Math.sin((n0 + i) / SR * 41)); o[n0 + i] += Math.sin(ph) * a * 0.075 * n.a * Math.min(1, i / 260, (L - i) / 900) * (1 + 0.16 * Math.sin((n0 + i) / SR * 41 + 1)); } } if (++k % 4 === 0) yield; }
  for (let i = 0; i < o.length; i++) o[i] = Math.tanh(o[i] * 1.9) * 0.5;
}
// Whatever came out of the case.
export const OTHERS = {
  accordion: { h: [1, 0.75, 0.6, 0.42, 0.32, 0.2, 0.14, 0.08], det: [0, 9, -7], vib: 0.001, rate: 30, glide: 0.02, att: 0.03 },
  harmonica: { h: [1, 0.55, 0.75, 0.3, 0.35, 0.12, 0.1], det: [0], vib: 0.006, rate: 36, glide: 0.0012, att: 0.025, wah: 0.45, scoop: 0.94 },
  theremin: { h: [1, 0.1, 0.03], det: [0], vib: 0.02, rate: 39, glide: 0.00022, att: 0.09 },
  keytar: { h: [1, 0.5, 0.33, 0.25, 0.2, 0.16, 0.14, 0.12], det: [0, 12], vib: 0.007, rate: 34, glide: 0.0015, att: 0.008, scoop: 0.97 },
};
function* other(o, kind = 'accordion') {
  const q = OTHERS[kind] || OTHERS.accordion, ph = q.det.map(() => 0), pe = 1.0; let cur = hz(OTHER[0].midi), k = 0;
  OTHER.forEach((n, j) => { n.join = OTHER[j + 1] && OTHER[j + 1].t - n.t - n.len < 0.03; });
  for (const n of OTHER) { const n0 = Math.round(n.t * SR), L = Math.round((n.len + 0.02) * SR), f = hz(n.midi); for (let i = 0; i < L && n0 + i < o.length; i++) { const t = i / SR; cur += (f * (q.scoop ? 1 - (1 - q.scoop) * Math.exp(-t * 14) : 1) - cur) * q.glide; const v = 1 + q.vib * Math.sin(t * q.rate) * Math.min(1, t * 4), env = Math.min(1, t / q.att, (L - i) / (0.025 * SR)) * (1 - (q.wah || 0) * (0.5 + 0.5 * Math.sin(t * q.rate + 1)) * Math.min(1, t * 3)); let y = 0; for (let d = 0; d < ph.length; d++) { ph[d] += cur * v * 2 ** (q.det[d] / 1200) / SR; const w = ph[d] * 6.28318; for (let h = 0; h < q.h.length; h++) y += Math.sin(w * (h + 1)) * q.h[h]; } o[n0 + i] += y / ph.length * 0.3 * env * n.a * pe; } if (++k % 3 === 0) yield; }
}
const VOW = { a: [730, 1090, 2440, 3400], i: [290, 2200, 2950, 3500], I: [400, 1920, 2550, 3450], e: [550, 1780, 2500, 3450], u: [320, 900, 2240, 3300], o: [560, 860, 2410, 3300], A: [680, 1660, 2430, 3400], V: [630, 1200, 2400, 3350], r: [480, 1330, 1720, 3200] };
const GLIDE = { ai: ['a', 'I'], ei: ['e', 'i'], o: ['o', 'u'] };
const CONS = { s: [6500, 0.1, 0.5, 0], f: [5200, 0.07, 0.25, 0], h: [1500, 0.06, 0.3, 0], t: [4200, 0.035, 0.6, 0.02], k: [2100, 0.035, 0.6, 0.02], p: [900, 0.025, 0.5, 0.02], d: [3300, 0.018, 0.35, 0.02], b: [600, 0.015, 0.3, 0.02], g: [1700, 0.02, 0.35, 0.02] };
function* sing(o, notes, { level = 1, shift = 0, det = 0, grit = 0.5, size = 1 } = {}) {
  let ph = Math.abs(rnd()), cur = hz(notes[0]?.midi + shift || 60), k = 0, F = [...VOW.a];
  const st = [0, 0, 0, 0].map(() => [0, 0]), co = [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]], GA = [1, 0.75, 0.5, 0.3], BW = [90, 110, 160, 220];
  notes.forEach((n, ix) => { n.next = notes[ix + 1]; });
  for (const n of notes) {
    const gap = n.next ? n.next.t - n.t - n.len : 1, L = Math.round((n.len + (gap < 0.02 ? 0 : 0.05)) * SR), n0 = Math.round(n.t * SR), target = hz(n.midi + shift) * 2 ** (det / 1200), path = GLIDE[n.v] || [n.v, n.v], c = CONS[n.c], soft = 'mnlrwy'.includes(n.c) && n.c, cb = c && biquad('bp', c[0], 1.1), hold = c ? c[3] : 0, tail = gap < 0.02 ? 0.012 : 0.05; let amp1 = 0, tilt = 0;
    for (let i = 0; i < L && n0 + i < o.length; i++) {
      const t = i / SR, x = i / L; cur += (target * (1 - 0.05 * Math.exp(-t * 26)) - cur) * 0.0016; const vib = n.len > 0.42 && t > 0.28 ? Math.sin(t * 34) * 0.0085 * Math.min(1, (t - 0.28) * 4) : 0, f = cur * (1 + vib + rnd() * 0.0016);
      if (i % 48 === 0) { const from = VOW[path[0]], to = VOW[path[1]], g = Math.min(1, Math.max(0, x * 1.9 - 0.75)); for (let q = 0; q < 4; q++) { let tf = (from[q] + (to[q] - from[q]) * g) * size; if (soft && t < 0.07) tf = [280, 1100, 2300, 3300][q]; if (q === 0) tf = Math.max(tf, f * 1.02); F[q] += (tf - F[q]) * 0.09; const R = Math.exp(-Math.PI * BW[q] / SR); co[q][0] = 2 * R * Math.cos(6.28318 * F[q] / SR); co[q][1] = -R * R; co[q][2] = (1 - R) * 5.5; } }
      ph += f / SR; if (ph >= 1) ph -= 1; const dt = f / SR; let saw = 2 * ph - 1; if (ph < dt) { const z = ph / dt; saw -= 2 * z - z * z - 1; } else if (ph > 1 - dt) { const z = (ph - 1) / dt; saw -= z * z + 2 * z + 1; }
      tilt += (saw - tilt) * 0.32; const env = Math.min(1, Math.max(0, (t - hold) * (soft ? 22 : 55))) * Math.min(1, (L - i) / (tail * SR)) * (soft && t < 0.06 ? 0.55 : 1); amp1 += (env - amp1) * 0.02;
      const src = (tilt * (1 + grit * 0.25 * Math.sin(ph * 3.1416)) + rnd() * 0.07) * amp1; let y = 0; for (let q = 0; q < 4; q++) { const s = st[q], v = src * co[q][2] + co[q][0] * s[0] + co[q][1] * s[1]; s[1] = s[0]; s[0] = v; y += v * GA[q] * (q % 2 ? -1 : 1); }
      if (c) { const ct = t; if (ct < c[1] * 1.6) y += cb(rnd()) * c[2] * 1.3 * Math.min(1, ct * 90) * Math.max(0, 1 - ct / (c[1] * 1.6)); }
      o[n0 + i] += Math.tanh(y * (0.9 + grit)) * 0.5 * level;
    }
    if (++k % 3 === 0) yield;
  }
}
function* vocals(o) {
  yield* sing(o, VOX, { level: 1 }); const ch = VOX.filter(n => n.sec === 'Chorus');
  // He sings his own backing vocals too. Of course he does.
  const third = m => ({ 67: 72, 72: 76, 76: 79, 74: 79, 79: 84, 71: 74, 69: 72, 77: 81 }[m] ?? m + 4); yield* sing(o, ch.map(n => ({ ...n, midi: third(n.midi) - 12 })), { level: 0.42, det: 7, size: 1.05 }); yield* sing(o, ch, { level: 0.3, det: -11, size: 0.96 });
  for (const [s, d, z] of [[0, 9, 1.1], [-12, -14, 0.9], [0, -21, 0.97], [-12, 16, 1.03]]) yield* sing(o, CROWD, { level: 0.42, shift: s, det: d, size: z, grit: 0.9 });
}
const MAKE = { drums, bass, guitar, keys, vocals, other }, PEAK = { drums: 0.8, bass: 0.5, guitar: 0.42, keys: 0.3, vocals: 0.55, other: 0.22 };
export const STEMS = Object.keys(MAKE);
export function* render(full, secs = SONG_LEN) { const [name, kind] = full.split(':'), o = new Float32Array(Math.ceil(secs * SR)); seed = 7 + name.length * 131; yield* MAKE[name](o, kind); let p = 0; for (let i = 0; i < o.length; i++) p = Math.max(p, Math.abs(o[i])); const g = PEAK[name] / (p || 1); for (let i = 0; i < o.length; i++) o[i] *= g; return o; }
// "One, two." The only words the crew is allowed to say into the microphone.
export function checkOneTwo() { const o = new Float32Array(SR * 1.3), g = sing(o, [{ t: 0.05, len: 0.32, midi: 50, v: 'V', c: 'w' }, { t: 0.62, len: 0.4, midi: 47, v: 'u', c: 't' }], { level: 0.9, grit: 0.2 }); while (!g.next().done); return o; }
