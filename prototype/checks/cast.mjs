// Dresses everybody on the roster, fills every joke for thousands of bands, draws every logo, and takes their pictures.
//   node prototype/checks/cast.mjs [port]
import { open, out } from './lib.mjs';
import * as R from '../js/roster.js';
import { BLAME, REVIEWS } from '../js/rules.js';
import { WRONG, HINT } from '../js/ears.js';
const bad = [], all = [...R.SINGERS, ...R.PLAYERS_FOR_HIRE], twice = (l) => l.filter((x, i) => l.indexOf(x) !== i), lines = [BLAME, REVIEWS, WRONG, HINT].flatMap((t) => Object.values(t)).flatMap((v) => Object.values(v));
if (twice(all.map((p) => p.name)).length || twice(all.map((p) => p.short)).length || twice(R.BANDS.map((b) => b.name)).length) bad.push('a name is used twice');
let last; for (let i = 0; i < 5000; i++) {
  const c = R.rollCast(last), four = (x) => ['guitar', 'bass', 'drums', 'keys'].map((k) => x[k].name);
  if (new Set(four(c)).size !== 4) bad.push('somebody plays two instruments'); if (last && (four(c).some((n) => four(last).includes(n)) || c.band === last.band || c.vocals === last.vocals)) bad.push('somebody came back the next night');
  if (i < 200) for (const l of lines) if (/[{}]/.test(R.fill(l, c))) bad.push(`left open: ${l}`); last = c;
}
const { p, errors, close } = await open(+(process.argv[2] ?? 5230), { w: 1280, h: 720 });
for (let i = 0; i < 6; i++) {
  await p.evaluate(async (i) => { const r = await import('./js/roster.js'), H = r.PLAYERS_FOR_HIRE, g = game, n = (k) => H[(i * 4 + k + (i > 3 ? 2 : 0)) % 16]; g.S.frozen = true; g.S.manual = true; g.sound.play = () => {}; g.sound.playing = true; g.sound.time = () => null; g.meet({ band: r.BANDS[i], vocals: r.SINGERS[i], guitar: n(0), bass: n(1), drums: n(2), keys: n(3), other: r.OTHER_HIMSELF }); g.watch(); for (let k = 0; k < 90; k++) g.step(1 / 60); g.S.song = 1; g.S.snap = true; g.draw(1 / 60); g.hud(); }, i);
  await p.screenshot({ path: `${out}cast${i}.png` });
}
await p.evaluate(async () => { const { banner } = await import('./js/logo.js'), { BANDS } = await import('./js/roster.js'); document.body.innerHTML = ''; const c = document.createElement('canvas'); c.width = 1280; c.height = 720; c.style = 'position:fixed;inset:0'; document.body.append(c); const o = document.createElement('canvas'); o.width = 1024; o.height = 420; BANDS.forEach((b, i) => { banner(o.getContext('2d'), 1024, 420, b); c.getContext('2d').drawImage(o, (i % 5) * 256, Math.floor(i / 5) * 180, 250, 172); }); });
await p.screenshot({ path: `${out}logos.png` }); await close();
bad.push(...errors); console.log(bad.length ? [...new Set(bad)].join('\n') : `ok: ${all.length} people, ${R.BANDS.length} bands, ${lines.length} lines`); process.exit(bad.length ? 1 : 0);
