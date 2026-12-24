// Plays whole shows as a roadie with ears of a given quality, through the real controls.
//   node prototype/checks/ears.mjs <right> <slow> <shows> [port]
// right: how often the first guess is the right amp (0 guesses at random). slow: seconds spent listening first.
import { open } from './lib.mjs';
const [right = 0.85, slow = 3, shows = 4, port = 5191] = process.argv.slice(2).map(Number);
const { p, errors, close } = await open(port, { w: 480, h: 270 });
const result = await p.evaluate(({ right, slow, shows }) => {
  const g = game, S = g.S, R = g.roadie, P = PAD, all = ['vocals', 'guitar', 'bass', 'drums', 'keys', 'other'], pick = (a) => a[Math.floor(Math.random() * a.length)];
  S.frozen = true; S.manual = true; g.sound.play = () => {};
  const press = (i, on) => { P.buttons[i].pressed = on; };
  // Finds a way round the gear and the band on a quarter-meter grid.
  let route = [], aim = '', age = 0, beat = 0; const Q = 0.25, W = 83, H = 28, cell = (x, z) => Math.round((x + 10.25) / Q) + W * Math.round((z + 4.2) / Q);
  const plan = (x, z) => {
    const wall = new Set(), block = (cx, cz, r) => { for (let i = 0; i < W * H; i++) { const px = (i % W) * Q - 10.25, pz = Math.floor(i / W) * Q - 4.2; if (Math.hypot(px - cx, pz - cz) < r) wall.add(i); } };
    for (const k in g.items) if (g.items[k].placed) block(g.items[k].x, g.items[k].z, k === 'vocals' ? 0.42 : 0.75); for (const k of all) block(g.band[k].x, g.band[k].z, 0.55); block(0, -3, 2.1);
    const from = cell(R.x, R.z), to = cell(x, z), prev = new Map([[from, -1]]), line = [from]; let near = from, nd = 1e9;
    for (let h = 0; h < line.length; h++) { const i = line[h], d = Math.hypot(i % W - to % W, Math.floor(i / W) - Math.floor(to / W)); if (d < nd) { nd = d; near = i; } if (i === to) break; for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = i % W + dx, b = Math.floor(i / W) + dz, j = a + b * W; if (a < 0 || b < 0 || a >= W || b >= H || wall.has(j) || prev.has(j)) continue; prev.set(j, i); line.push(j); } }
    const back = []; for (let i = near; i !== -1; i = prev.get(i)) back.unshift(i); return back.slice(1).map((i) => [(i % W) * Q - 10.25, Math.floor(i / W) * Q - 4.2]);
  };
  const go = (x, z) => {
    const id = `${x.toFixed(1)},${z.toFixed(1)}`; if (id !== aim || ++age > 25) { aim = id; age = 0; route = plan(x, z); }
    while (route.length && Math.hypot(route[0][0] - R.x, route[0][1] - R.z) < 0.3) route.shift();
    const [tx, tz] = route[Math.min(1, route.length - 1)] ?? [x, z], dx = tx - R.x, dz = tz - R.z, d = Math.hypot(dx, dz) || 1; P.axes[0] = dx / d; P.axes[1] = dz / d;
  };
  const use = (id) => { const o = g.option(); if (!o || !o.id.startsWith(id)) return false; P.axes[0] = P.axes[1] = 0; press(0, o.hold ? true : beat++ % 6 < 2); return true; };
  const night = () => {
    g.begin('show'); let guess = null, tried = [], wait = 0, n = 0, low = 100, seen = 0; const took = [], trace = []; let since = 0;
    for (let f = 0; f < 60 * 200 && S.mode !== 'review'; f++) {
      P.axes = [0, 0, 0, 0]; P.buttons.forEach((b) => { b.pressed = false; });
      if (S.mode === 'show' && S.throwT <= 0) {
        const c = S.carry, out = all.find((k) => g.items[k].strip === null), ill = all.find((k) => g.sick(g.items[k])), on = Math.abs(R.x) < 6.1;
        if (S.past.length !== n) { n = S.past.length; tried = []; guess = null; wait = slow; since = S.song; }
        if (!ill && since) { took.push(S.song - since); since = 0; }
        if (S.look > 0 && on) press(1, true);
        else if (c?.kind === 'plug') { const s = g.strips[0].load + c.it.d.load <= 6 ? 0 : 1; if (!use('plug')) go(g.strips[s].x, g.strips[s].z + 0.3); }
        else if (out) { const q = g.items[out]; if (!use('cable' + out)) go(q.px, q.pz); }
        else if (ill && (wait -= 1 / 60) <= 0) {
          if (!guess) { const left = all.filter((k) => k !== ill && !tried.includes(k)); guess = !left.length || (right ? Math.random() < right : Math.random() < 1 / (left.length + 1)) ? ill : pick(left); }
          const q = g.items[guess], before = S.found + S.wrongAll; if (!use('fix' + guess)) go(q.x, q.z + 0.9);
          g.input.update(); g.step(1 / 60); if (S.found + S.wrongAll !== before) { tried.push(guess); guess = null; wait = right ? 0.8 : 0.2; press(0, false); } low = Math.min(low, S.ego); seen = Math.max(seen, S.seen); continue;
        } else if (on) go(R.x < 0 ? -7.6 : 7.6, 0.8);
      }
      if (f % 60 === 0 && S.badT > 9) trace.push(`${Math.round(S.song)}s ego${Math.round(S.ego)} ${all.find((k) => g.sick(g.items[k]))} at ${R.x.toFixed(1)},${R.z.toFixed(1)} ${S.carry ? 'plug' : guess} ${S.look > 0 ? 'look' : ''}${S.throwT > 0 ? 'thrown' : ''} seen${Math.round(S.seen)}`);
      g.input.update(); g.step(1 / 60); if (S.mode === 'show') { low = Math.min(low, S.ego); seen = Math.max(seen, S.seen); }
    }
    const o = { ended: S.storm ? `storms off at ${Math.round(S.song)} s` : 'finished', ego: Math.round(S.ego), low: Math.round(low), faults: S.past.length, found: S.found, first: S.first, wrong: S.wrongAll, mean: +(took.reduce((a, b) => a + b, 0) / (took.length || 1)).toFixed(1), thrown: S.thrown, kinds: S.past.map((q) => `${q.kind}:${q.sound}`).join(' ') };
    if (S.mode !== 'review') g.finish(); o.trace = trace; return o;
  };
  return Array.from({ length: shows }, night);
}, { right, slow, shows });
console.log(`right ${right}, slow ${slow} s`); for (const r of result) { const { trace, ...o } = r; console.log(JSON.stringify(o)); if (process.env.TRACE) console.log(trace.join('\n')); }
await close(); process.exit(errors.length ? 1 : 0);
