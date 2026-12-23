// Plays six stems in step, so a cable that is out is an instrument that is gone.
import { SR, STEMS, OTHERS, SECTIONS, SONG_LEN, BPM, render, checkOneTwo } from './song.js';
// Keys and OTHER sit louder than a record would have them: a part nobody can hear cannot be missed.
const GAIN = { drums: 0.85, bass: 0.9, guitar: 1.6, keys: 1.25, vocals: 0.85 }, OTHER = { accordion: 2.1, harmonica: 1.6, theremin: 1.3, keytar: 1.9 };
const DULL = { drums: 240, guitar: 380, other: 380 };

export class Sound {
  constructor() { this.muted = false; this.raw = {}; this.buf = {}; this.progress = 0; this.song = null; this.src = []; this.alive = {}; this.playing = false; this.other = 'accordion'; }
  // The band rehearses in background threads while you read the title screen.
  async rehearse() {
    const done = (n, d) => { n = n.split(':')[0]; this.raw[n] = d; this.progress = Object.keys(this.raw).length / STEMS.length; this.onProgress?.(this.progress); };
    let src = globalThis.SONG_SOURCE; try { src ??= await (await fetch(new URL('./song.js', import.meta.url))).text(); } catch {}
    const slow = async n => { const g = render(n); for (;;) { const t = performance.now(); let r; do { r = g.next(); } while (!r.done && performance.now() - t < 5); if (r.done) return done(n, r.value); await new Promise(f => setTimeout(f, 4)); } };
    const todo = ['guitar', 'keys', 'drums', 'bass', 'vocals', 'other:' + this.other], lanes = Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1)); let url = null;
    if (src) try { url = URL.createObjectURL(new Blob([src.replace(/^export /gm, '') + '\n;onmessage=e=>{const g=render(e.data);let r;while(!(r=g.next()).done);postMessage(r.value,[r.value.buffer])}'], { type: 'text/javascript' })); } catch {}
    const lane = async () => { let w = null; if (url) try { w = new Worker(url); } catch {} for (let n; (n = todo.shift());) { let d = null; if (w) d = await new Promise(f => { w.onmessage = e => f(e.data); w.onerror = e => { e.preventDefault?.(); f(null); }; w.postMessage(n); }); if (d) done(n, d); else { w = null; await slow(n); } } w?.terminate(); };
    await Promise.all(Array.from({ length: lanes }, lane)); this.ready = true; if (!this.song) this.song = this.ownSong();
  }
  // OTHER has opened a different case.
  async setOther(kind) { this.want = kind; if (this.other === kind || this.custom) { this.other = kind; return; } this.other = kind; if (!this.ready) return; const g = render('other:' + kind); for (;;) { const t = performance.now(); let r; do { r = g.next(); } while (!r.done && performance.now() - t < 7); if (this.other !== kind) return; if (r.done) { this.raw.other = r.value; if (!this.custom) { delete this.buf.other; this.song = this.ownSong(); } return; } await new Promise(f => setTimeout(f, 4)); } }
  ownSong() { return { name: null, len: SONG_LEN, bpm: BPM, phase: 0, sections: SECTIONS.map(s => ({ name: s.name, t: s.t, end: s.end })), moments: SECTIONS.filter(s => /Chorus|Solo|Break/.test(s.name)).map(s => ({ t: s.t, name: s.name })), level: this.levels(this.raw, SR) }; }
  levels(raw, sr) { const out = {}; for (const n in raw) { const d = raw[n], w = Math.round(sr / 4), a = new Float32Array(Math.ceil(d.length / w)); let mx = 0; for (let i = 0; i < a.length; i++) { let s = 0; for (let k = i * w, e = Math.min(d.length, k + w); k < e; k += 7) s += d[k] * d[k]; a[i] = Math.sqrt(s / (w / 7)); mx = Math.max(mx, a[i]); } for (let i = 0; i < a.length; i++) a[i] /= mx || 1; out[n] = a; } return out; }

  // ---------- Your own stems ----------
  async load(files) {
    this.start(); const kind = s => /vox|voc|sing/.test(s) && !/no.?voc|instrumental/.test(s) ? 'vocals' : /drum|perc/.test(s) ? 'drums' : /bass/.test(s) && !/bassoon/.test(s) ? 'bass' : /guit|gtr/.test(s) ? 'guitar' : /accord|harmonica|mouth|theremin|keytar|sax|violin|fiddle|flute|brass|horn|trumpet|string|other|rest|inst|no.?voc|else/.test(s) ? 'other' : /pian|key|organ|synth/.test(s) ? 'keys' : null;
    const got = {}, bad = []; let hint = null; for (const f of files) { const s = f.name.toLowerCase(), k = kind(s); if (!k || got[k]) { bad.push(f.name); continue; } try { got[k] = await this.ctx.decodeAudioData(await f.arrayBuffer()); if (k === 'other') hint = Object.keys(OTHERS).find(x => s.includes(x)); } catch { bad.push(f.name); } }
    if (Object.keys(got).length < 2) throw new Error('I need at least two files, with names like vocals, drums, bass, guitar, piano or other.');
    const mono = b => { const o = new Float32Array(b.getChannelData(0)); if (b.numberOfChannels > 1) { const r = b.getChannelData(1); for (let i = 0; i < o.length; i++) o[i] = (o[i] + r[i]) / 2; } return o; };
    const sr = this.ctx.sampleRate, raw = {}, top = {}; for (const n in got) { const d = raw[n] = mono(got[n]), w = sr >> 2; top[n] = 0; for (let i = 0; i + w <= d.length; i += w) { let s = 0; for (let k = i; k < i + w; k += 7) s += d[k] * d[k]; top[n] = Math.max(top[n], Math.sqrt(s / (w / 7))); } }
    // A splitter always hands over every stem, even for instruments that were never there. Silence stays home.
    const max = Math.max(...Object.values(top)), home = Object.keys(got).filter(n => !(top[n] > max * 0.05)); if (!(max > 0.0005) || Object.keys(got).length - home.length < 1) throw new Error('Those files are silent. I checked twice.'); for (const n of home) { delete got[n]; delete raw[n]; }
    const len = Math.min(Math.max(...Object.values(got).map(b => b.duration)), 240); if (len < 20) throw new Error('That song is shorter than twenty seconds. Rex needs longer than that just to enter.');
    const song = { name: 'your song', len, custom: true, ...analyse(raw, sr, len), level: this.levels(raw, sr) }; this.buf = got; this.custom = true; this.song = song; return { song, names: Object.keys(got), home, bad, hint };
  }
  ownAgain() { this.custom = false; this.buf = {}; this.song = this.ready ? this.ownSong() : null; }
  level(n) { return n === 'other' ? OTHER[this.other] : GAIN[n]; }
  has(n) { return this.custom ? !!this.buf[n] : true; }
  active(n, t) { const l = this.song.level[n]; return l ? Math.max(l[Math.floor(t * 4)] || 0, l[Math.floor(t * 4) + 1] || 0) > 0.09 : false; }
  loud(t) { let s = 0, k = 0; for (const n in this.song.level) { s += this.song.level[n][Math.floor(t * 4)] || 0; k++; } return k ? s / k : 0; }

  // ---------- Engine ----------
  start() {
    if (this.ctx) { if (!this.held) this.ctx.resume?.().catch(() => {}); return; } const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; const c = this.ctx = new AC(); c.resume?.().catch(() => {});
    this.out = c.createGain(); this.out.gain.value = this.muted ? 0 : 0.8; const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; this.out.connect(comp); comp.connect(c.destination);
    const nb = this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // The room: small, low, and mostly beer.
    const ir = c.createBuffer(2, c.sampleRate * 0.9, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const a = ir.getChannelData(ch); let lp = 0; for (let i = 0; i < a.length; i++) { lp += (Math.random() * 2 - 1 - lp) * 0.5; a[i] = lp * Math.exp(-i / c.sampleRate * 7.5); } }
    this.band = c.createGain(); this.band.gain.value = 0.72; const cv = c.createConvolver(), wet = c.createGain(); cv.buffer = ir; wet.gain.value = 0.2; this.muffle = c.createBiquadFilter(); this.muffle.type = 'lowpass'; this.muffle.frequency.value = 20000; this.band.connect(this.muffle); this.muffle.connect(this.out); this.band.connect(cv); cv.connect(wet); wet.connect(this.out);
    const loop = (type, f, q) => { const s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(); s.buffer = nb; s.loop = true; fl.type = type; fl.frequency.value = f; fl.Q.value = q; g.gain.value = 0; s.connect(fl); fl.connect(g); g.connect(this.out); s.start(); return g; };
    this.crowdLo = loop('bandpass', 520, 0.7); this.crowdHi = loop('bandpass', 1500, 0.9); this.fizz = loop('highpass', 3500, 0.7);
    const o = c.createOscillator(), o2 = c.createOscillator(); this.hum = c.createGain(); this.hum.gain.value = 0; o.type = 'sawtooth'; o.frequency.value = 50; o2.type = 'square'; o2.frequency.value = 100.3; const hl = c.createBiquadFilter(); hl.type = 'lowpass'; hl.frequency.value = 700; o.connect(hl); o2.connect(hl); hl.connect(this.hum); this.hum.connect(this.out); o.start(); o2.start();
    const boo = this.booG = c.createGain(); boo.gain.value = 0; const bf = c.createBiquadFilter(); bf.type = 'bandpass'; bf.frequency.value = 380; bf.Q.value = 2.4; for (const f of [98, 107, 116, 131, 142]) { const q = c.createOscillator(); q.type = 'sawtooth'; q.frequency.value = f; q.connect(bf); q.start(); } bf.connect(boo); boo.connect(this.out);
  }
  buffer(n) { if (this.buf[n]) return this.buf[n]; const r = this.raw[n]; if (!r || !this.ctx) return null; const b = this.ctx.createBuffer(1, r.length, SR); b.copyToChannel(r, 0); return (this.buf[n] = b); }
  play(at = 0, delay = 0) {
    this.stop(); const c = this.ctx; if (!c || !this.song) return; this.t0 = c.currentTime + delay + 0.05 - at; this.gains = {};
    const add = (key, b, v) => { const s = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter(), k = c.createGain(), n = c.createGain(), p = c.createStereoPanner(); s.buffer = b; g.gain.value = this.alive[key] === false ? 0 : v; f.type = 'lowpass'; f.frequency.value = 20000; p.pan.value = this.pan?.[key] || 0; s.connect(g).connect(f).connect(k).connect(n).connect(p).connect(this.band); s.start(this.t0 + at, at); this.src.push(s); this.gains[key] = { g: g.gain, v, f: f.frequency, k: k.gain, n: n.gain, next: 0 }; };
    if (this.custom) { for (const n in this.buf) if (this.buf[n].duration) add(n, this.buf[n], 0.9); } else for (const n of STEMS) add(n, this.buffer(n), this.level(n));
    this.playing = true;
  }
  stop() { this.src.forEach(s => { try { s.stop(); } catch {} }); this.src = []; this.playing = false; }
  time() { return this.playing && this.ctx.state === 'running' ? this.ctx.currentTime - this.t0 : null; }
  live(n, on) { if (this.alive[n] === on) return; this.alive[n] = on; const g = this.gains?.[n]; if (g && this.playing) g.g.setTargetAtTime(on ? g.v : 0, this.ctx.currentTime, on ? 0.012 : 0.006); }
  // A fault you can only hear. null is well, 'cut' is silent, 'dull' is under a blanket, 'crackle' is a bad jack.
  health(n, how) {
    this.live(n, how !== 'cut'); const g = this.gains?.[n]; if (!g || !this.playing) return; const t = this.ctx.currentTime;
    if (g.how !== how) { g.how = how; g.f.setTargetAtTime(how === 'dull' ? DULL[n] || 400 : 20000, t, 0.03); g.k.cancelScheduledValues(t); g.k.setTargetAtTime(1, t, 0.01); g.next = t; }
    if (how === 'crackle') while (g.next < t + 0.2) { const off = 0.03 + Math.random() * 0.13, on = 0.03 + Math.random() * 0.16; g.next = Math.max(g.next, t); g.k.setValueAtTime(0.04, g.next); g.k.setValueAtTime(1.15, g.next + off); g.next += off + on; }
  }
  // Walk up to an amp and you hear more of it. Everybody else steps back a little.
  near(x, z, onStage, items) {
    if (!this.playing || !this.ctx) return; const t = this.ctx.currentTime, by = {}; let top = 0; for (const n in this.gains) { const i = items[n]; by[n] = onStage ? Math.max(0, 1 - Math.hypot(i.x - x, i.z - z) / 3) : 0; top = Math.max(top, by[n]); }
    for (const n in by) this.gains[n].n.setTargetAtTime(1 + by[n] * 1.3 - (top - by[n]) * 0.35, t, 0.12);
  }
  // In the wings the show is a rumour heard through a curtain, but every part of it is there.
  wings(k) { if (this.ctx) this.muffle.frequency.setTargetAtTime(k ? 6500 : 20000, this.ctx.currentTime, 0.12); }
  fadeOut(s = 1.5) { if (this.ctx && this.gains) for (const n in this.gains) this.gains[n].g.setTargetAtTime(0, this.ctx.currentTime, s / 3); }
  hold(on) { this.held = on; if (this.ctx) on ? this.ctx.suspend().catch(() => {}) : this.ctx.resume().catch(() => {}); }
  mute(m) { this.muted = m; if (this.ctx) this.out.gain.value = m ? 0 : 0.8; }
  room(cheer, boo, fizz, hum) { if (!this.ctx) return; const n = this.ctx.currentTime, s = (p, v) => p.setTargetAtTime(v, n, 0.15); s(this.crowdLo.gain, 0.03 + cheer * 0.16); s(this.crowdHi.gain, cheer * 0.1); s(this.booG.gain, boo * 0.16); this.fizz.gain.setTargetAtTime(fizz * (Math.random() < 0.4 ? 0.14 : 0.01), n, 0.008); s(this.hum.gain, hum * 0.05); }

  // ---------- One-shots ----------
  tone(f, dur, type = 'square', vol = 0.1, to = f, when = 0) { const c = this.ctx; if (!c) return; const t = c.currentTime + when, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.006); g.gain.setValueAtTime(vol, t + dur * 0.6); g.gain.linearRampToValueAtTime(0, t + dur); o.connect(g); g.connect(this.out); o.start(t); o.stop(t + dur + 0.02); }
  hiss(dur, f, vol, type = 'bandpass', when = 0) { const c = this.ctx; if (!c) return; const t = c.currentTime + when, s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; fl.type = type; fl.frequency.value = f; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur); s.connect(fl); fl.connect(g); g.connect(this.out); s.start(t, Math.random()); s.stop(t + dur); }
  step(q) { this.hiss(0.05, 320, q ? 0.06 : 0.16, 'lowpass'); }
  lift() { this.hiss(0.12, 300, 0.3, 'lowpass'); this.tone(90, 0.12, 'triangle', 0.14, 130); }
  drop() { this.hiss(0.16, 240, 0.7, 'lowpass'); this.tone(80, 0.16, 'sine', 0.4, 45); }
  grab() { this.tone(600, 0.04, 'triangle', 0.1, 420); }
  thunk() { this.tone(110, 0.1, 'sine', 0.55, 48); this.hiss(0.03, 2600, 0.5); this.hiss(0.05, 900, 0.4, 'lowpass', 0.03); }
  pop() { this.tone(70, 0.13, 'sine', 0.6, 30); this.hiss(0.06, 1800, 0.55); this.hiss(0.3, 4200, 0.12, 'highpass', 0.04); }
  bang() { this.hiss(0.09, 700, 0.8, 'lowpass'); this.tone(190, 0.12, 'triangle', 0.35, 70); }
  spark() { this.hiss(0.05, 5200, 0.2, 'highpass'); }
  trip() { this.hiss(0.05, 1500, 0.9); this.tone(420, 0.7, 'sawtooth', 0.12, 38); }
  good() { this.tone(660, 0.07, 'triangle', 0.11); this.tone(990, 0.13, 'triangle', 0.11, 990, 0.07); }
  bad() { this.tone(150, 0.2, 'sawtooth', 0.12, 140); this.tone(140, 0.4, 'sawtooth', 0.12, 100, 0.18); }
  splat() { this.hiss(0.12, 500, 0.6, 'lowpass'); this.tone(240, 0.12, 'sine', 0.22, 70); }
  boo() { for (const f of [104, 118, 131, 139]) this.tone(f * 1.12, 0.9 + Math.random() * 0.3, 'sawtooth', 0.035, f * 0.86, Math.random() * 0.12); }
  tap() { this.tone(130, 0.05, 'sine', 0.3, 70); }
  bell() { this.tone(1320, 0.5, 'sine', 0.16, 1316); this.tone(2640, 0.3, 'sine', 0.05, 2630); }
  sticks(when) { this.hiss(0.03, 2300, 0.8, 'bandpass', when); this.tone(1700, 0.03, 'square', 0.08, 1500, when); }
  clip(n, secs = 1.3) { // soundcheck: one bar of the real part
    const c = this.ctx, b = this.buffer(n); if (!c || !b) return; const at = this.custom ? this.firstLoud(n) : { drums: 14.55, bass: 7.27, guitar: 7.27, keys: 29.1, other: 30.92 }[n]; const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; g.gain.setValueAtTime(this.custom ? 0.8 : this.level(n), c.currentTime); g.gain.setTargetAtTime(0, c.currentTime + secs, 0.05); s.connect(g); g.connect(this.band); s.start(0, at, secs + 0.5); }
  firstLoud(n) { const l = this.song.level[n]; const i = l ? l.findIndex(x => x > 0.45) : 0; return Math.max(0, i / 4); }
  oneTwo(own) { const c = this.ctx; if (!c) return; if (!own && this.custom && this.buf.vocals) return this.clip('vocals'); const d = checkOneTwo(), b = c.createBuffer(1, d.length, SR); b.copyToChannel(d, 0); const s = c.createBufferSource(); s.buffer = b; s.connect(this.band); s.start(); }
}

// Finds the beat and the big moments in somebody else's song. Simple on purpose.
export function analyse(raw, sr, len) {
  const hop = Math.round(sr / 100), n = Math.floor(len * 100), env = src => { const e = new Float32Array(n); for (let i = 0; i < n; i++) { let s = 0; for (let k = i * hop, z = Math.min(src.length, k + hop); k < z; k += 4) s += src[k] * src[k]; e[i] = Math.sqrt(s / (hop / 4)); } return e; };
  const all = new Float32Array(n), one = {}; for (const k in raw) { one[k] = env(raw[k]); for (let i = 0; i < n; i++) all[i] += one[k][i]; }
  // Beat: how well does the drums' attack line up with itself one beat later?
  const d = one.drums || all, on = new Float32Array(n); for (let i = 1; i < n; i++) on[i] = Math.max(0, d[i] - d[i - 1]); let bpm = 120, best = 0; const ac = lag => { let s = 0; const k = Math.floor(lag), f = lag - k; for (let i = 0; i + k + 1 < n; i++) s += on[i] * (on[i + k] * (1 - f) + on[i + k + 1] * f); return s; };
  for (let b = 75; b <= 175; b += 0.5) { const l = 6000 / b, s = (ac(l) + 0.5 * ac(l * 2) + 0.25 * ac(l * 4)) * (1 - Math.abs(Math.log2(b / 122)) * 0.35); if (s > best) { best = s; bpm = b; } }
  const per = 6000 / bpm; let phase = 0, bp = -1; for (let p = 0; p < per; p += 1) { let s = 0; for (let x = p; x < n; x += per) s += on[Math.round(x)] || 0; if (s > bp) { bp = s; phase = p / 100; } }
  // Big moments: the next six seconds are clearly louder than the last four.
  const cum = new Float32Array(n + 1); for (let i = 0; i < n; i++) cum[i + 1] = cum[i] + all[i]; const mean = (a, b) => { a = Math.max(0, Math.round(a)); b = Math.min(n, Math.round(b)); return b > a ? (cum[b] - cum[a]) / (b - a) : 0; }, avg = mean(0, n) || 1, cand = []; for (let i = 900; i < n - 700; i += 10) cand.push([mean(i, i + 600) - mean(i - 400, i), i]); cand.sort((a, b) => b[0] - a[0]);
  const pick = []; for (const [v, i] of cand) { if (pick.length >= Math.min(6, Math.floor(len / 24)) || v < avg * 0.08) break; if (pick.every(p => Math.abs(p - i) > 1500)) pick.push(i); }
  for (let t = 20; pick.length < Math.max(2, Math.floor(len / 40)) && t < len - 8; t += 9) if (pick.every(p => Math.abs(p - t * 100) > 1500)) pick.push(t * 100);
  const moments = pick.sort((a, b) => a - b).map(i => { const t = i / 100, q = 60 / bpm; return { t: phase + Math.round((t - phase) / q) * q, name: 'Big bit' }; }), sections = []; let from = 0, k = 0; for (const m of [...moments, { t: len }]) { if (k && m.t - from > 14) { sections.push({ name: 'Big bit', t: from, end: from + 12 }); sections.push({ name: 'Quiet bit', t: from + 12, end: m.t }); } else sections.push({ name: k ? 'Big bit' : 'Start', t: from, end: m.t }); from = m.t; k++; }
  return { bpm, phase, moments, sections };
}
