// Loads six made-up tracks, one tone each, breaks them one at a time in three ways while they really play,
// and measures that the broken track changes and the other five do not.
import { writeFileSync } from 'node:fs';
import { open, out } from './lib.mjs';
const RATE = 22050, SECS = 70, HZ = { drums: 1500, bass: 80, guitar: 2100, piano: 700, vocals: 1000, other: 3000 };
const files = Object.entries(HZ).map(([name, hz]) => {
  const n = RATE * SECS, d = Buffer.alloc(44 + n * 2); d.write('RIFF'); d.writeUInt32LE(36 + n * 2, 4); d.write('WAVEfmt ', 8); d.writeUInt32LE(16, 16); d.writeUInt16LE(1, 20); d.writeUInt16LE(1, 22); d.writeUInt32LE(RATE, 24); d.writeUInt32LE(RATE * 2, 28); d.writeUInt16LE(2, 32); d.writeUInt16LE(16, 34); d.write('data', 36); d.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) d.writeInt16LE(Math.round(Math.sin(2 * Math.PI * hz * i / RATE) * 6000), 44 + i * 2);
  const f = `${out}tone_${name}.wav`; writeFileSync(f, d); return f;
});
const { p, errors, close } = await open(5195, { w: 320, h: 180, song: false });
await p.setInputFiles('#files', files); await p.waitForFunction(() => /On stage/.test(document.getElementById('ownNote').textContent), null, { timeout: 30000 });
await p.evaluate(() => { game.begin('show'); game.S.walkOn = 0.05; }); await p.waitForFunction("game.S.mode==='show'&&game.S.song>1", null, { timeout: 40000 });
const rows = await p.evaluate(async (HZ) => {
  const g = game, c = g.sound.ctx, an = c.createAnalyser(); an.fftSize = 4096; an.smoothingTimeConstant = 0; g.sound.band.connect(an); g.S.due = 1e9; g.S.frozen = true; const beat = setInterval(() => g.step(0.03), 30); g.S.lookT = 1e9;
  const keys = Object.keys(HZ).map((k) => [k === 'piano' ? 'keys' : k, HZ[k]]), rest = (ms) => new Promise((r) => setTimeout(r, ms));
  const hear = async () => { const sum = {}, low = {}, a = new Float32Array(an.frequencyBinCount); for (const [k] of keys) { sum[k] = 0; low[k] = 0; } for (let i = 0; i < 16; i++) { await rest(50); an.getFloatFrequencyData(a); for (const [k, f] of keys) { const b = Math.round(f / c.sampleRate * 4096), v = Math.max(...a.slice(b - 2, b + 3)); sum[k] += 10 ** (v / 10) / 16; low[k] = Math.min(low[k], v); } } return Object.fromEntries(keys.map(([k]) => [k, { mean: 10 * Math.log10(sum[k]), low: low[k] }])); };
  const well = await hear(), rows = [];
  for (const [k] of keys) for (const sound of { vocals: ['cut', 'crackle'], guitar: ['cut', 'dull', 'crackle'], bass: ['cut', 'crackle'], drums: ['cut', 'dull'], keys: ['cut', 'crackle'], other: ['cut', 'dull', 'crackle'] }[k]) {
    g.items[k].fault = { sound, warn: 0, hidden: false, name: '', fix: '' }; await rest(300); const now = await hear(); g.items[k].fault = null; await rest(150);
    rows.push({ k, sound, own: now[k].mean - well[k].mean, dip: now[k].low - well[k].low, others: Math.max(...keys.filter(([q]) => q !== k).map(([q]) => Math.abs(now[q].mean - well[q].mean))) });
  }
  clearInterval(beat); return rows;
}, HZ);
let bad = errors.length;
for (const r of rows) { const ok = r.others < 1 && (r.sound === 'crackle' ? r.dip < -6 : r.own < (r.sound === 'cut' ? -30 : -12)); bad += ok ? 0 : 1; console.log(`${ok ? 'ok ' : 'BAD'} ${r.k} ${r.sound}: own ${r.own.toFixed(1)} dB, deepest dip ${r.dip.toFixed(1)} dB, the others moved ${r.others.toFixed(2)} dB`); }
await close(); process.exit(bad ? 1 : 0);
