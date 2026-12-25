// Makes assets/people/heads.bin: one light head that can be eight people and pull faces.
//
//   git clone https://github.com/cyanidesayonara/glorious-intersection ../glorious-intersection
//   npm install --no-save meshoptimizer
//   node people/heads.mjs ../glorious-intersection
//
// The source is that game's cut of the ICT Face Model Light (MIT, see assets/people/heads-license.txt).
// Nobody in it is a real person: every face there is a random mix of many.

import { readFileSync, writeFileSync } from 'node:fs';
import { MeshoptSimplifier } from 'meshoptimizer';

const from = `${process.argv[2] ?? '../glorious-intersection'}/public/assets/`;
/** Triangles kept for each part: skin on a computer, skin on a phone, then the rest for both. */
const KEEP = { skin: 7200, light: 3800, mouth: 700, lashes: 420 };
/** What a face can do, each made of movements in the source. The order is the order of the morph targets in the game. */
const MOVES = {
  jaw: ['jawOpen'], round: ['mouthFunnel'], smile: ['mouthSmile_L', 'mouthSmile_R'], frown: ['mouthFrown_L', 'mouthFrown_R'],
  blink: ['eyeBlink_L', 'eyeBlink_R'], down: ['browDown_L', 'browDown_R'], up: ['browInnerUp_L', 'browInnerUp_R', 'browOuterUp_L', 'browOuterUp_R'],
  squint: ['cheekSquint_L', 'cheekSquint_R', 'eyeSquint_L', 'eyeSquint_R'],
};

/** Rounds of smoothing. */
const PLUMP = 60;

const read = (name) => { const b = readFileSync(from + name); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const buf = read('conductor.bin');
const n = new DataView(buf).getUint32(0, true);
const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n)));
const at = 4 + n;
const V = head.vertices;
let pos = new Float32Array(buf, at + head.position, V * 3);
const uv = new Float32Array(buf, at + head.uv, V * 2);
const index = new Uint32Array(buf, at + head.index, head.indices);
const weld = new Uint32Array(buf, at + head.weld, V);
const beard = new Uint8Array(buf, at + head.grow.beard, V);

const delta = (name) => {
  const m = head.morphs.find((q) => q.name === name);
  const [ix, d, out] = [new Uint16Array(buf, at + m.index, m.count), new Int16Array(buf, at + m.delta, m.count * 3), new Float32Array(V * 3)];
  ix.forEach((v, i) => { for (let k = 0; k < 3; k++) out[v * 3 + k] = d[i * 3 + k] * m.scale; });
  return out;
};

// Who is next to whom on the skin, seams sewn shut. Everything below is worked out for sewn points.
const S = weld.reduce((a, b) => Math.max(a, b), 0) + 1;
const near = Array.from({ length: S }, () => new Set());
const [onSkin, spot] = [new Uint8Array(S), new Float32Array(S * 2)];
for (const [name, start, n3] of head.groups) {
  if (name !== 'face' && name !== 'back') continue;
  for (let i = start; i < start + n3; i++) { const v = index[i]; onSkin[weld[v]] = 1; spot.set([uv[v * 2], uv[v * 2 + 1]], weld[v] * 2); }
  for (let i = start; i < start + n3; i += 3) for (let k = 0; k < 3; k++) { const [a, b] = [weld[index[i + k]], weld[index[i + ((k + 1) % 3)]]]; near[a].add(b); near[b].add(a); }
}
const sewn = (f) => { const out = new Float32Array(S * 3); for (let v = 0; v < V; v++) for (let k = 0; k < 3; k++) out[weld[v] * 3 + k] = f[v * 3 + k]; return out; };
const spread = (f) => Float32Array.from({ length: V * 3 }, (_, i) => f[weld[Math.floor(i / 3)] * 3 + (i % 3)]);

// Both halves of every face are made the same. A crooked mouth is a portrait, and a cartoon of one is a scare.
/** How far off, on the skin picture, a mirrored point may be found. */
const TWIN = 0.006;
const twin = new Int32Array(S).fill(-1);
{
  const cells = new Map();
  const cell = (u, w) => `${Math.floor(u / TWIN)},${Math.floor(w / TWIN)}`;
  for (let p = 0; p < S; p++) if (onSkin[p]) { const k = cell(spot[p * 2], spot[p * 2 + 1]); cells.set(k, [...(cells.get(k) ?? []), p]); }
  const flat = sewn(pos);
  for (let p = 0; p < S; p++) {
    if (!onSkin[p]) continue;
    const [u, w] = [spot[p * 2] > 1 ? 3 - spot[p * 2] : 1 - spot[p * 2], spot[p * 2 + 1]];
    let best = TWIN;
    for (const a of [-TWIN, 0, TWIN]) for (const b of [-TWIN, 0, TWIN]) for (const o of cells.get(cell(u + a, w + b)) ?? []) {
      const d = Math.hypot(spot[o * 2] - u, spot[o * 2 + 1] - w);
      if (d < best && Math.hypot(flat[p * 3] + flat[o * 3], flat[p * 3 + 1] - flat[o * 3 + 1], flat[p * 3 + 2] - flat[o * 3 + 2]) < 1.6) [best, twin[p]] = [d, o];
    }
  }
}
// Lips, teeth and lashes go where the skin beside them goes.
const beside = new Int32Array(S);
{
  const flat = sewn(pos);
  const skinned = [...onSkin.keys()].filter((p) => onSkin[p]);
  for (let p = 0; p < S; p++) {
    beside[p] = p;
    if (onSkin[p]) continue;
    let best = 1e9;
    for (const o of skinned) { const d = (flat[p * 3] - flat[o * 3]) ** 2 + (flat[p * 3 + 1] - flat[o * 3 + 1]) ** 2 + (flat[p * 3 + 2] - flat[o * 3 + 2]) ** 2; if (d < best) [best, beside[p]] = [d, o]; }
  }
}
const even = (f) => {
  const flat = sewn(f);
  let move = new Float32Array(S * 3);
  for (let p = 0; p < S; p++) if (twin[p] >= 0) { const t = twin[p] * 3; move[p * 3] = (-flat[p * 3] - flat[t]) / 2; for (const k of [1, 2]) move[p * 3 + k] = (flat[t + k] - flat[p * 3 + k]) / 2; }
  // Twins are a guess to within a point or so. The correction is a gentle thing, so its neighbors know better.
  for (let round = 0; round < 24; round++) {
    const next = move.slice();
    for (let p = 0; p < S; p++) if (near[p].size) for (let k = 0; k < 3; k++) { let q = 0; for (const o of near[p]) q += move[o * 3 + k]; next[p * 3 + k] = twin[p] < 0 ? q / near[p].size : (move[p * 3 + k] + q / near[p].size) / 2; }
    move = next;
  }
  return spread(flat.map((v, i) => v + move[beside[Math.floor(i / 3)] * 3 + (i % 3)]));
};
const sum = (names) => even(names.map(delta).reduce((a, b) => a.map((v, i) => v + b[i])));
const moves = Object.fromEntries(Object.entries(MOVES).map(([k, names]) => [k, sum(names)]));

const faces = read('faces.bin');
const [count, points] = new Uint32Array(faces, 0, 2);
const scale = new Float32Array(faces, 8, 1)[0];
const offsets = new Int16Array(faces, 12, count * points * 3);
const identity = (k) => { const out = new Float32Array(V * 3); for (let v = 0; v < V; v++) for (let c = 0; c < 3; c++) out[v * 3 + c] = offsets[(k * points + weld[v]) * 3 + c] * scale; return even(out); };
const people = Array.from({ length: count }, (_, k) => identity(k));
// Everybody starts from the average of all eight, which is smoother than any of them.
const average = people.reduce((a, b) => a.map((v, i) => v + b[i])).map((v) => v / count);
pos = even(pos).map((v, i) => v + average[i]);

// Lips are what rolls, lids are what blinks.
const size = (d, v) => Math.hypot(d[v * 3], d[v * 3 + 1], d[v * 3 + 2]);
const ramp = (lo, hi, v) => { const t = Math.min(1, Math.max(0, (v - lo) / (hi - lo))); return t * t * (3 - 2 * t); };
const blink = moves.blink;
const L = head.landmarks;
const [corner, middle] = [Math.abs(L[54][0]), (L[48][1] + L[54][1]) / 2];
const eye = [Math.abs(head.eyeL[0] - head.eyeR[0]) / 2, (head.eyeL[1] + head.eyeR[1]) / 2, (head.eyeL[2] + head.eyeR[2]) / 2];

// Plumps the cheeks, brow and jaw. Lids, lips, nostrils and ears keep their folds.
{
  let flat = sewn(pos);
  const free = Float32Array.from({ length: S }, (_, p) => {
    if (!onSkin[p]) return 0;
    const [x, y, z] = [Math.abs(flat[p * 3]), flat[p * 3 + 1], flat[p * 3 + 2]];
    const off = (cx, cy, cz, r0, r1) => ramp(r0, r1, Math.hypot(x - cx, y - cy, z - cz));
    return off(eye[0], eye[1], eye[2] + 1, 2.4, 3.6) * off(0, middle, 10.5, 3, 4.6) * off(1, 0, 11, 1.8, 3.4) * (x > 6.9 && y > -4 && y < 7 && z > -4 && z < 3.5 ? 0 : 1);
  });
  for (let round = 0; round < PLUMP; round++) {
    const next = flat.slice();
    for (let p = 0; p < S; p++) if (free[p]) for (let k = 0; k < 3; k++) { let q = 0; for (const o of near[p]) q += flat[o * 3 + k]; next[p * 3 + k] += (q / near[p].size - flat[p * 3 + k]) * 0.6 * free[p]; }
    flat = next;
  }
  pos = spread(flat);
}
// How much of the sky each point sees, by looking at the head from all around. It is what makes nostrils dark.
const VIEWS = 160;
const GRID = 220;
const light = new Float32Array(V);
{
  const normal = new Float32Array(V * 3);
  const shell = [0, 1].flatMap((g) => { const [, start, n3] = head.groups[g]; return [...index.slice(start, start + n3)]; });
  const shown = new Uint8Array(V);
  for (const v of shell) shown[v] = 1;
  const flat = new Float32Array(S * 3);
  for (let i = 0; i < shell.length; i += 3) {
    const [a, b, c] = [shell[i] * 3, shell[i + 1] * 3, shell[i + 2] * 3];
    const [u, w] = [[0, 1, 2].map((k) => pos[b + k] - pos[a + k]), [0, 1, 2].map((k) => pos[c + k] - pos[a + k])];
    const m = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    for (const p of [a, b, c]) for (let k = 0; k < 3; k++) flat[weld[p / 3] * 3 + k] += m[k];
  }
  for (let v = 0; v < V; v++) { const o = weld[v] * 3; const l = Math.hypot(flat[o], flat[o + 1], flat[o + 2]) || 1; for (let k = 0; k < 3; k++) normal[v * 3 + k] = flat[o + k] / l; }
  const total = new Float32Array(V);
  for (let s = 0; s < VIEWS; s++) {
    const z = 1 - (2 * s + 1) / VIEWS;
    const [r, a] = [Math.sqrt(1 - z * z), s * 2.39996];
    const d = [r * Math.cos(a), z, r * Math.sin(a)];
    const e = Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    let x = [e[1] * d[2] - e[2] * d[1], e[2] * d[0] - e[0] * d[2], e[0] * d[1] - e[1] * d[0]];
    const l = Math.hypot(...x); x = x.map((q) => q / l);
    const y = [d[1] * x[2] - d[2] * x[1], d[2] * x[0] - d[0] * x[2], d[0] * x[1] - d[1] * x[0]];
    const see = (v) => { const p = [pos[v * 3], pos[v * 3 + 1] + 1, pos[v * 3 + 2]]; const dot = (q) => q[0] * p[0] + q[1] * p[1] + q[2] * p[2]; return [(dot(x) / 20 + 0.5) * GRID, (dot(y) / 20 + 0.5) * GRID, dot(d)]; };
    const seen = Array.from({ length: V }, (_, v) => (shown[v] ? see(v) : null));
    const depth = new Float32Array(GRID * GRID).fill(-99);
    for (let i = 0; i < shell.length; i += 3) {
      const [A, B, C] = [seen[shell[i]], seen[shell[i + 1]], seen[shell[i + 2]]];
      const area = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]);
      if (Math.abs(area) < 1e-6) continue;
      for (let j = Math.max(0, Math.floor(Math.min(A[1], B[1], C[1]))); j <= Math.min(GRID - 1, Math.max(A[1], B[1], C[1])); j++) for (let h = Math.max(0, Math.floor(Math.min(A[0], B[0], C[0]))); h <= Math.min(GRID - 1, Math.max(A[0], B[0], C[0])); h++) {
        const w1 = ((h + 0.5 - A[0]) * (C[1] - A[1]) - (j + 0.5 - A[1]) * (C[0] - A[0])) / area;
        const w2 = ((B[0] - A[0]) * (j + 0.5 - A[1]) - (B[1] - A[1]) * (h + 0.5 - A[0])) / area;
        if (w1 < 0 || w2 < 0 || w1 + w2 > 1) continue;
        const q = A[2] + (B[2] - A[2]) * w1 + (C[2] - A[2]) * w2;
        if (q > depth[h + j * GRID]) depth[h + j * GRID] = q;
      }
    }
    for (let v = 0; v < V; v++) {
      if (!seen[v]) continue;
      const facing = normal[v * 3] * d[0] + normal[v * 3 + 1] * d[1] + normal[v * 3 + 2] * d[2];
      if (facing <= 0.05) continue;
      total[v] += facing;
      const p = [0, 1, 2].map((k) => pos[v * 3 + k] + normal[v * 3 + k] * 0.12);
      const [h, j, q] = [(p[0] * x[0] + (p[1] + 1) * x[1] + p[2] * x[2]) / 20 + 0.5, (p[0] * y[0] + (p[1] + 1) * y[1] + p[2] * y[2]) / 20 + 0.5, p[0] * d[0] + (p[1] + 1) * d[1] + p[2] * d[2]];
      const known = depth[Math.floor(h * GRID) + Math.floor(j * GRID) * GRID] ?? -99;
      if (q > known - 0.05) light[v] += facing;
    }
  }
  for (let v = 0; v < V; v++) light[v] = total[v] ? light[v] / total[v] : 1;
}

const lipAt = (v) => {
  const [x, y, z] = [Math.abs(pos[v * 3]), pos[v * 3 + 1], pos[v * 3 + 2]];
  if (x > corner * 1.03 || z < 8.6) return 0;
  const round = Math.sqrt(Math.max(0, 1 - (x / (corner * 1.03)) ** 2));
  const edge = y > middle ? (L[51][1] - middle) * (round * 0.92 + 0.1) + 0.05 : (middle - L[57][1]) * (round * 0.95 + 0.08) + 0.05;
  return ramp(1.15, 0.85, Math.abs(y - middle) / edge);
};

const group = (name) => { const [, start, count] = head.groups.find((g) => g[0] === name); return index.slice(start, start + count); };
// The shoulders of the scan go: shirts have their own.
const chin = L[8][1];
const cut = (v) => { const [x, y, z] = [pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]]; return (y < chin - 3.5 && Math.hypot(x, z + 0.5) > 8) || (y < chin + 1 && Math.abs(x) > 8.2) || y < chin - 7.5; };
const trim = (ix) => { const out = []; for (let i = 0; i < ix.length; i += 3) if (![0, 1, 2].some((k) => cut(ix[i + k]))) out.push(ix[i], ix[i + 1], ix[i + 2]); return out; };

// Two arches of teeth and a dark sack behind them. The source has thirty-two teeth with roots, which is more than a joke needs.
// Each point has a place and two numbers that say how far it goes along with the two rows of real teeth: the upper and the lower.
const made = { pos: [], jaw: [], kind: [], teeth: [], sack: [] };
{
  const grid = (across, down, id, list, f) => {
    const first = made.kind.length;
    for (let j = 0; j <= down; j++) for (let i = 0; i <= across; i++) { const [x, y, z, jaw] = f(i / across, j / down); made.pos.push(x, y, z); made.jaw.push(jaw); made.kind.push(id); }
    for (let j = 0; j < down; j++) for (let i = 0; i < across; i++) { const a = first + i + j * (across + 1); const [b, c, d] = [a + 1, a + across + 1, a + across + 2]; list.push(a, c, b, b, c, d); }
  };
  const front = Math.max(...Array.from(group('teeth'), (v) => pos[v * 3 + 2])) + 0.05;
  const arch = (u, back) => { const a = (u - 0.5) * 2; return [a * 2.55, front - back - 3.6 * Math.abs(a) ** 2.4]; };
  const row = (edge, tall, jaw) => grid(28, 3, 2, made.teeth, (u, q) => {
    const v = jaw ? 1 - q : q;
    const [x, z] = arch(u, 0.12 * Math.abs(v - 0.4) + (jaw ? 0.18 : 0));
    // Every tooth ends in a round corner.
    const tip = 0.13 * Math.abs(Math.sin(u * Math.PI * (jaw ? 9 : 7))) ** 0.5;
    return [x, edge + (jaw ? -1 : 1) * (tall * (1 - v) - tip * v), z, jaw];
  });
  row(middle - 0.12, 1.15, 0);
  row(middle + 0.02, 1.05, 1);
  grid(16, 10, 1, made.sack, (u, v) => { const [a, b] = [(u - 0.5) * Math.PI * 1.15, (v - 0.5) * Math.PI]; const y = Math.sin(b); return [-Math.sin(a) * Math.cos(b) * 3.3, middle - 0.3 + y * 2.3, 6.4 - Math.cos(a) * Math.cos(b) * 3.8, 0.5 - y * 0.5]; });
}
// How each row of real teeth moves, as one stiff piece: a shift that grows with how far back a point is.
const stiff = (d) => [0, 1].map((low) => {
  const pick = [...new Set(group('teeth'))].filter((v) => (pos[v * 3 + 1] < middle - 0.2) === Boolean(low));
  const mean = (f) => pick.reduce((q, v) => q + f(v), 0) / pick.length;
  const z0 = mean((v) => pos[v * 3 + 2]);
  const across = mean((v) => (pos[v * 3 + 2] - z0) ** 2);
  return [0, 1, 2].map((k) => { const at0 = mean((v) => d[v * 3 + k]); return { at0, z0, per: mean((v) => (pos[v * 3 + 2] - z0) * (d[v * 3 + k] - at0)) / across }; });
});
const extra = (d) => { const rows = stiff(d); return made.kind.flatMap((_, i) => [0, 1, 2].map((k) => { const by = ({ at0, z0, per }) => at0 + per * (made.pos[i * 3 + 2] - z0); return by(rows[0][k]) * (1 - made.jaw[i]) + by(rows[1][k]) * made.jaw[i]; })); };

await MeshoptSimplifier.ready;
const names = Object.keys(moves);
const ATTR = 3 + names.length * 3;
const attributes = new Float32Array(V * ATTR);
for (let v = 0; v < V; v++) {
  attributes[v * ATTR] = uv[v * 2]; attributes[v * ATTR + 1] = uv[v * 2 + 1]; attributes[v * ATTR + 2] = light[v];
  names.forEach((m, i) => { for (let k = 0; k < 3; k++) attributes[v * ATTR + 3 + i * 3 + k] = moves[m][v * 3 + k]; });
}
// How much a wrong movement counts against a wrong shape. Lids and lips are where a coarse face shows.
const weights = [0.2, 0.2, 0.25, ...names.flatMap((m) => Array(3).fill({ blink: 0.09, jaw: 0.05, round: 0.05 }[m] ?? 0.03))];
const thin = (ix, triangles) => MeshoptSimplifier.simplifyWithAttributes(Uint32Array.from(ix), pos, 3, attributes, ATTR, weights, null, triangles * 3, 1, ['Permissive'].filter(() => false))[0];

const skin = [...trim(group('face')), ...trim(group('back'))];
const fine = thin(skin, KEEP.skin);
const coarse = thin(fine, KEEP.light);
const rest = [['mouth', 1], ['lashes', 3]].map(([name, id]) => ({ id, ix: thin(group(name), KEEP[name]) }));

const map = new Map();
const kind = [];
const take = (v, id) => { let i = map.get(v); if (i === undefined) { i = map.size; map.set(v, i); kind.push(id); } return i; };
// The light skin comes first, so a phone can leave the other vertices alone.
const lists = [Array.from(coarse, (v) => take(v, 0)), ...rest.map((r) => Array.from(r.ix, (v) => take(v, r.id)))];
// The points made above have no number in the source, so they get one past its end.
lists[1].push(...made.sack.map((i) => take(V + i, 1)));
lists.splice(2, 0, made.teeth.map((i) => take(V + i, 2)));
const lightCount = map.size;
lists.push(Array.from(fine, (v) => take(v, 0)));
const kept = [...map.keys()];
const N = kept.length;

const blob = [];
let length = 0;
const put = (a) => { const o = length; const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength); blob.push(b, Buffer.alloc((4 - (b.length % 4)) % 4)); length += b.length + ((4 - (b.length % 4)) % 4); return o; };
const packed = (f, bits) => {
  const all = kept.flatMap((v) => [f[v * 3], f[v * 3 + 1], f[v * 3 + 2]]);
  const scale = all.reduce((m, q) => Math.max(m, Math.abs(q)), 0) / (2 ** (bits - 1) - 1);
  return { at: put((bits === 8 ? Int8Array : Int16Array).from(all, (q) => Math.round(q / scale))), scale };
};
const more = (f, tail) => Float32Array.from([...f, ...tail]);

const header = {
  vertices: N, few: lightCount, base: packed(more(pos, made.pos), 16),
  faces: people.map((p) => packed(((own) => more(own, extra(own)))(p.map((v, i) => v - average[i])), 8)),
  moves: Object.fromEntries(names.map((m) => [m, packed(more(moves[m], extra(moves[m])), 8)])),
  // The skin picture holds the face on the left and the back of the head small beside it. Everything else points at a blank spot.
  uv: put(Uint16Array.from(kept.flatMap((v, i) => {
    const [a, b] = [uv[v * 2], uv[v * 2 + 1]];
    const [x, y] = kind[i] ? [0.9, 0.65] : a <= 1 ? [a * 0.8, b] : [0.8 + (a - 1) * 0.2, b * 0.25];
    return [x * 65535, y * 65535].map((q) => Math.max(0, Math.min(65535, Math.round(q))));
  }))),
  kind: put(Uint8Array.from(kind)),
  lips: put(Uint8Array.from(kept, (v, i) => (kind[i] ? 0 : lipAt(v) * 255))),
  lids: put(Uint8Array.from(kept, (v, i) => (kind[i] ? 0 : ramp(0.1, 0.55, size(blink, v)) * 255))),
  light: put(Uint8Array.from(kept, (v) => (light[v] ?? 1) * 255)),
  beard: put(Uint8Array.from(kept, (v, i) => (kind[i] ? 0 : beard[v]))),
  index: Object.fromEntries(['coarse', 'mouth', 'teeth', 'lashes', 'fine'].map((k, i) => [k, { at: put(Uint16Array.from(lists[i])), count: lists[i].length }])),
  eye: { at: eye, r: head.eyeRadius },
};
let json = JSON.stringify(header);
json += ' '.repeat((4 - (json.length % 4)) % 4);
const first = Buffer.alloc(4);
first.writeUInt32LE(json.length);
writeFileSync(new URL('../assets/people/heads.bin', import.meta.url), Buffer.concat([first, Buffer.from(json), ...blob]));
console.log(`${N} vertices, ${lightCount} on a phone, ${lists.map((l) => l.length / 3).join(' + ')} triangles, ${Math.round((length + json.length) / 1024)} KB`);
