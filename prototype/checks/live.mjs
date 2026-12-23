// Plays the first half minute in real time with real sound: node prototype/checks/live.mjs [port] [path to a packed file]
import { open } from './lib.mjs';
import { pathToFileURL } from 'node:url';
const file = process.argv[3], { p, errors, close } = await open(+(process.argv[2] ?? 5200), { w: 320, h: 180, song: false, url: file && `${pathToFileURL(file).href}#debug` });
const t0 = Date.now(); await p.waitForFunction('game.sound.ready', null, { timeout: 80000 }); const ready = Date.now() - t0;
const r = await p.evaluate(async () => {
  const g = game, rest = (ms) => new Promise((f) => setTimeout(f, ms)), until = async (f, s) => { for (let i = 0; i < s * 10 && !f(); i++) await rest(100); return f(); };
  g.begin('show'); g.S.walkOn = 3; await until(() => g.S.mode === 'show', 15); await until(() => g.S.past.length, 25); const f = g.S.past[0]; if (!f) return { mode: g.S.mode, song: g.S.song };
  await rest(1200); const gone = g.sound.gains[f.kind].g.value; g.items[f.kind].fault = null; await rest(600);
  return { first: f, clockRuns: g.sound.time() > 7, goneTo: +gone.toFixed(4), backTo: +g.sound.gains[f.kind].g.value.toFixed(2), others: Object.keys(g.sound.gains).length - 1, goat: g.S.goat };
});
console.log(file ?? 'served', `band ready in ${(ready / 1000).toFixed(1)} s`, JSON.stringify(r)); await close();
process.exit(errors.length || !(r.goneTo < 0.01 && r.backTo > 0.5 && r.goat !== r.first.kind) ? 1 : 0);
