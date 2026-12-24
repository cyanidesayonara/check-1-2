// Every band's logo cost more than its van. Drawn in one color, so the lights can tint it.
const O = (g, x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }, E = (g, x, y, a, b, t = 0) => { g.beginPath(); g.ellipse(x, y, a, b, t, 0, 7); g.fill(); }, P = (g, ...p) => { g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.closePath(); g.fill(); }, L = (g, w, ...p) => { g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.stroke(); };
// Each in a 100 by 100 square. cut(f) draws in the background color.
const MARK = {
  forklift(g, cut) { g.fillRect(42, 42, 44, 32); g.fillRect(46, 14, 5, 30); g.fillRect(78, 14, 5, 30); g.fillRect(43, 12, 43, 5); g.fillRect(32, 8, 6, 70); g.fillRect(2, 70, 32, 6); O(g, 52, 78, 11); O(g, 78, 78, 11); cut(() => { O(g, 52, 78, 4); O(g, 78, 78, 4); }); },
  goose(g, cut) { E(g, 58, 70, 34, 18, -0.15); L(g, 13, 32, 64, 28, 40, 34, 22); O(g, 35, 20, 10); P(g, 28, 14, 6, 22, 28, 26); L(g, 4, 52, 84, 50, 98); L(g, 4, 66, 84, 66, 98); g.fillRect(20, 4, 30, 7); g.fillRect(27, -8, 16, 14); cut(() => O(g, 33, 18, 2.5)); },
  crumpet(g, cut) { E(g, 50, 60, 42, 26); P(g, 18, 34, 10, 6, 34, 28); P(g, 82, 34, 90, 6, 66, 28); cut(() => { for (const [x, y] of [[30, 54], [46, 48], [62, 52], [74, 60], [38, 66], [54, 64], [66, 72], [24, 64]]) O(g, x, y, 3.6); }); },
  goblin(g, cut) { E(g, 50, 52, 26, 30); P(g, 28, 44, -4, 26, 28, 62); P(g, 72, 44, 104, 26, 72, 62); cut(() => { P(g, 32, 42, 48, 50, 34, 54); P(g, 68, 42, 52, 50, 66, 54); g.font = '700 30px Archivo, sans-serif'; g.textAlign = 'center'; g.fillText('%', 50, 80); }); },
  thermometer(g, cut) { L(g, 24, 50, 16, 50, 68); O(g, 50, 80, 18); cut(() => { L(g, 12, 50, 16, 50, 68); O(g, 50, 80, 11); }); L(g, 6, 50, 52, 50, 74); O(g, 50, 80, 7); for (const y of [20, 34, 48]) L(g, 4, 70, y, 82, y); },
  fish(g, cut) { E(g, 44, 50, 38, 20); P(g, 72, 50, 100, 26, 92, 50, 100, 74); P(g, 36, 34, 54, 16, 62, 36); cut(() => { O(g, 20, 45, 4); L(g, 3, 34, 38, 38, 50, 34, 62); for (const x of [50, 62]) L(g, 2.5, x, 42, x + 4, 50, x, 58); }); },
  invoice(g, cut) { P(g, 20, 4, 66, 4, 82, 20, 82, 98, 20, 98); cut(() => { for (const y of [58, 70]) L(g, 4, 32, y, 70, y); L(g, 6, 52, 86, 70, 86); E(g, 48, 34, 14, 12); }); g.fillRect(45, 22, 6, 24); cut(() => { O(g, 42, 32, 0.1); }); },
  moth(g, cut) { E(g, 26, 40, 28, 20, 0.5); E(g, 74, 40, 28, 20, -0.5); E(g, 32, 70, 18, 13, -0.5); E(g, 68, 70, 18, 13, 0.5); E(g, 50, 54, 7, 28); L(g, 3, 48, 28, 36, 8); L(g, 3, 52, 28, 64, 8); cut(() => { O(g, 24, 38, 6); O(g, 76, 38, 6); P(g, 46, 44, 54, 44, 52, 50, 55, 66, 50, 72, 45, 66, 48, 50); }); },
  colander(g, cut) { g.beginPath(); g.arc(50, 44, 40, 0, Math.PI); g.fill(); g.fillRect(2, 38, 96, 8); g.fillRect(36, 82, 28, 8); cut(() => { for (const [x, y] of [[26, 54], [38, 54], [50, 54], [62, 54], [74, 54], [32, 65], [44, 65], [56, 65], [68, 65], [44, 75], [56, 75]]) O(g, x, y, 3); }); O(g, 50, 18, 12); cut(() => O(g, 56, 14, 11)); },
  eclipse(g, cut) { for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283; L(g, 5, 50 + Math.cos(a) * 38, 50 + Math.sin(a) * 38, 50 + Math.cos(a) * 49, 50 + Math.sin(a) * 49); } O(g, 50, 50, 33); cut(() => L(g, 25, 28, 62, 72, 38)); L(g, 15, 30, 61, 70, 39); },
  tooth(g, cut) { P(g, 18, 16, 34, 8, 50, 16, 66, 8, 82, 16, 86, 40, 74, 62, 70, 96, 60, 94, 54, 66, 46, 66, 40, 94, 30, 96, 26, 62, 14, 40); cut(() => { for (const [x, y] of [[28, 28], [72, 28], [28, 46], [72, 46], [50, 34]]) O(g, x, y, 4); }); },
  parking(g, cut) { g.fillRect(14, 36, 72, 62); P(g, 50, -14, 22, 34, 78, 34); g.fillRect(6, 30, 88, 7); cut(() => { g.font = '700 58px Archivo, sans-serif'; g.textAlign = 'center'; g.fillText('P', 50, 88); O(g, 48, 12, 3); O(g, 56, 24, 2.5); }); },
  cardigan(g, cut) { P(g, 26, 10, 74, 10, 100, 34, 92, 78, 78, 74, 78, 96, 22, 96, 22, 74, 8, 78, 0, 34); P(g, 32, 12, 26, -12, 44, 8); P(g, 68, 12, 74, -12, 56, 8); cut(() => { P(g, 38, 8, 62, 8, 50, 44); L(g, 3, 50, 44, 50, 96); for (const y of [54, 68, 82]) O(g, 58, y, 3); }); },
  turnip(g, cut) { E(g, 50, 56, 32, 27); P(g, 38, 78, 62, 78, 50, 104); L(g, 7, 50, 32, 50, 4); L(g, 7, 46, 32, 28, 8); L(g, 7, 54, 32, 72, 8); cut(() => P(g, 56, 36, 38, 60, 49, 60, 44, 78, 63, 53, 52, 53)); },
  bolt(g, cut) { O(g, 50, 40, 26); O(g, 50, 10, 13); g.fillRect(28, 58, 44, 10); P(g, 58, 60, 36, 84, 48, 84, 40, 108, 68, 78, 55, 78); cut(() => { g.lineWidth = 4; for (const x of [39, 61]) { g.beginPath(); g.arc(x, 42, 8, 0, 7); g.stroke(); } L(g, 4, 47, 42, 53, 42); }); },
  cathedral(g, cut) { g.fillRect(12, 40, 76, 50); P(g, 6, 42, 24, -4, 42, 42); P(g, 58, 42, 76, -4, 94, 42); cut(() => { g.beginPath(); g.arc(50, 70, 12, Math.PI, 0); g.fill(); g.fillRect(38, 70, 24, 22); O(g, 50, 50, 5); }); for (const [x, y] of [[20, 104], [50, 102], [80, 106]]) O(g, x, y - 4, 4); },
};
const FONTS = ['"New Rocker", Impact, serif', '"Permanent Marker", "Comic Sans MS", cursive'], fontOf = b => FONTS[b.hand ? 1 : 0];
function mark(g, name, x, y, s, fg, bg) { g.save(); g.translate(x, y); g.scale(s / 100, s / 100); const set = c => { g.fillStyle = g.strokeStyle = c; }; set(fg); MARK[name](g, f => { set(bg); f(); set(fg); }); g.restore(); }
function word(g, t, x, y, size, max, font) { g.font = `${size}px ${font}`; const w = g.measureText(t).width; g.font = `${size * Math.min(1, max / w)}px ${font}`; g.fillText(t, x, y); return Math.min(w, max); }

export function banner(g, w, h, band) {
  const bg = '#0e0b12', [a, b] = band.words, f = fontOf(band); g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.textAlign = 'left'; const wa = word(g, a, 90, 180, 158, 640, f); g.textAlign = 'right'; word(g, b, w - 70, 338, 158, 720, f);
  mark(g, band.mark, Math.max(90 + wa + 60, 620), 40, 135, '#fff', bg);
}
export function drumhead(g, w, h, band) { const bg = '#efe8d8', fg = '#1a181d', f = fontOf(band); g.fillStyle = bg; g.fillRect(0, 0, w, h); mark(g, band.mark, w / 2 - 34, 26, 68, fg, bg); g.fillStyle = fg; g.textAlign = 'center'; word(g, band.words[0], w / 2, 154, 60, 200, f); word(g, band.words[1], w / 2, 208, 60, 176, f); }
export const marks = Object.keys(MARK);
