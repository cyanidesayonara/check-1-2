// Opens the prototype in a real browser with a pretend controller.
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serve } from '../serve.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
export const out = fileURLToPath(new URL('../../out/', import.meta.url)); mkdirSync(out, { recursive: true });
export async function open(port, opt = {}) {
  const server = serve(port);
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
  const c = await b.newContext({ viewport: { width: opt.w || 1280, height: opt.h || 720 }, hasTouch: !!opt.touch, isMobile: !!opt.touch }), p = await c.newPage();
  const errors = []; p.on('pageerror', (e) => { errors.push(e.message); console.log('ERR', e.stack.slice(0, 400)); });
  p.on('console', (m) => m.type() === 'error' && !/ERR_|fonts|404/.test(m.text()) && console.log('LOG', m.text().slice(0, 200)));
  if (!opt.touch) await p.addInitScript(() => { window.PAD = { axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false })), connected: true, mapping: 'standard', vibrationActuator: { playEffect: () => Promise.resolve() } }; navigator.getGamepads = () => [window.PAD]; });
  await p.goto(opt.url || `http://localhost:${port}/#debug`); await p.waitForFunction('window.game', null, { timeout: 30000 }); if (opt.song !== false) await p.waitForFunction('game.sound.ready', null, { timeout: 90000 });
  return { p, errors, close: async () => { await b.close(); server.close(); } };
}
