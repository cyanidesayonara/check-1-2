// Just watching, in real time with real sound: every track plays, a pulled plug silences only that player,
// nothing breaks by itself and nobody loses their temper. node prototype/checks/watch.mjs [port]
import { open, out } from './lib.mjs';
const { p, errors, close } = await open(+(process.argv[2] ?? 5210), { w: 960, h: 540 });
const r = await p.evaluate(async () => {
  const g = game, rest = (ms) => new Promise((f) => setTimeout(f, ms)), ks = ['vocals', 'drums', 'bass', 'guitar', 'keys', 'other']; g.watch(); await rest(600);
  g.sound.play(44); g.S.song = 44; await rest(1500); // the first chorus, where everybody plays
  const loud = async () => { const m = Object.fromEntries(ks.map((k) => [k, 0])); for (let i = 0; i < 25; i++) { await rest(60); for (const k of ks) m[k] = Math.max(m[k], g.sound.meter(k)); } return m; };
  const all = await loud(); g.pull('bass'); await rest(500); const without = await loud(); g.pull('bass'); await rest(300); const back = await loud();
  return { sec: g.S.sec, all, without, back, broke: g.S.past.length, ego: g.S.ego, mode: g.S.mode };
});
await p.screenshot({ path: `${out}watch.png` });
// The stick picks a player and the button pulls the plug.
await p.evaluate(() => { game.input.pressed = {}; window.PAD.axes[0] = 1; }); await p.waitForTimeout(400); const pick = await p.evaluate(() => { window.PAD.axes[0] = 0; return game.S.pick; }); await p.waitForTimeout(200);
await p.evaluate(() => { window.PAD.buttons[0].pressed = true; }); await p.waitForTimeout(400); const padPull = await p.evaluate((k) => { window.PAD.buttons[0].pressed = false; return !!game.items[k]?.fault; }, pick);
await p.screenshot({ path: `${out}watch2.png` });
console.log(JSON.stringify({ ...r, pick, padPull }));
const ok = !errors.length && Object.values(r.all).every((v) => v > 0.2) && r.without.bass < 0.02 && ['vocals', 'drums', 'guitar', 'keys', 'other'].every((k) => r.without[k] > 0.2) && r.back.bass > 0.2 && !r.broke && Math.abs(r.ego - 85) < 1 && r.mode === 'show' && padPull;
await close(); console.log(ok ? 'ok' : 'BAD'); process.exit(ok ? 0 : 1);
