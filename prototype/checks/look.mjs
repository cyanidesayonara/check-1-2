// Photographs the moments that matter: node prototype/checks/look.mjs desktop|phone [port]
import { open, out } from './lib.mjs';
const phone = process.argv[2] === 'phone', { p, errors, close } = await open(+(process.argv[3] ?? 5198), phone ? { w: 780, h: 360, touch: true, song: false } : { w: 1280, h: 720, song: false });
await p.waitForFunction('game.sound.ready', null, { timeout: 90000 });
const shot = (n) => p.screenshot({ path: `${out}${phone ? 'p' : 'd'}_${n}.png` });
await p.evaluate(() => {
  const g = game, S = g.S; S.frozen = true; S.manual = true; g.sound.play = () => {};
  window.run = (secs, use, hide) => { for (let i = 0; i < secs * 60; i++) { g.input.update(); g.input.down.use = !!use; g.input.down.crouch = !!hide; g.step(1 / 60); } g.draw(1 / 60); g.hud(); };
  window.put = (x, z) => { g.roadie.x = x; g.roadie.z = z; };
  window.hurt = (k, sound) => { S.due = 1e9; S.past.push({ kind: k, sound, t: S.song }); g.items[k].fault = { sound, warn: 0, hidden: false, name: '', fix: '' }; S.next = k; S.lineT = 0.2; S.badT = 0; S.hinted = false; };
});
await shot('1title');
await p.evaluate(() => { game.begin('show'); run(1.9); }); await shot('2linecheck');
await p.evaluate(() => { run(10.5); hurt('bass', 'cut'); put(-7, 0.6); run(1.6); }); await shot('3blame');
await p.evaluate(() => { put(-3.3, -1.7); run(0.5, true); }); await shot('4check');
await p.evaluate(() => { run(0.6, true); run(0.1); }); await shot('5found');
await p.evaluate(() => { const b = game.items.bass; b.strip = 0; b.plug = 'in'; hurt('guitar', 'dull'); put(-7, 0.6); run(10); }); await shot('6hint');
await p.evaluate(() => { game.items.guitar.fault = null; hurt('vocals', 'cut'); put(0.9, 2.3); run(3.5); }); await shot('7deadmic');
await p.evaluate(() => { game.S.ego = 70; game.S.found = 6; game.S.first = 4; game.finish(); run(0.3); }); await p.waitForTimeout(200); await shot('8review');
await close(); process.exit(errors.length ? 1 : 0);
