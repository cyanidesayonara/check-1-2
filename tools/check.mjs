// The rules a machine can hold (AGENTS.md). Prints "path:line: message"
// and exits 1. Each rule is a function over a tree, so tests/check.test.ts can plant a breach.
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { extname, join, relative, sep } from 'node:path';
import { pathToFileURL } from 'node:url';

export const MAX_LINES = 400;
/** Every session reads all of it, so it may not grow. */
export const MAX_GUIDE = 120;
const SKIP = new Set(['node_modules', 'dist', 'out', '.git', 'prototype']);
const TEXT = new Set(['.ts', '.mjs', '.js', '.md', '.html', '.css', '.json', '.yml']);
/** Which folder of src may import which. Rules know nothing of sound, pictures or the browser. */
const MAY = { sim: [], audio: ['sim'], view: ['sim'], ui: ['sim'], app: ['sim', 'audio', 'view', 'ui'] };

function* files(root, dir = root) {
  for (const name of readdirSync(dir).sort()) {
    if (SKIP.has(name)) continue;
    const path = join(dir, name);
    if (statSync(path).isDirectory()) yield* files(root, path);
    else yield relative(root, path).split(sep).join('/');
  }
}
const lines = (root, f) => readFileSync(join(root, f), 'utf8').split('\n');
const each = (root, want, test) => [...files(root)].filter(want).flatMap((f) =>
  lines(root, f).flatMap((l, i) => { const m = test(l, f); return m ? [`${f}:${i + 1}: ${m}`] : []; }));
const code = (f) => f.startsWith('src/') && f.endsWith('.ts');

export const RULES = {
  size: (root) => [...files(root)].filter((f) => code(f) || /^(tests|tools)\//.test(f)).flatMap((f) => {
    const n = lines(root, f).length; return n > MAX_LINES ? [`${f}:1: ${n} lines, over ${MAX_LINES}: split it`] : [];
  }),
  guide: (root) => existsSync(join(root, 'AGENTS.md')) && lines(root, 'AGENTS.md').length > MAX_GUIDE ? [`AGENTS.md:1: over ${MAX_GUIDE} lines: move detail to docs/ or a check`] : [],
  layers: (root) => each(root, code, (l, f) => {
    const from = f.split('/')[1], m = /from\s+['"]([^'"]+)['"]/.exec(l);
    if (!m || !(from in MAY)) return null;
    const to = /^\.\.\/(\w+)\//.exec(m[1])?.[1];
    if (to && to in MAY && !MAY[from].includes(to)) return `src/${from} may not import src/${to}`;
    return from !== 'view' && from !== 'app' && m[1].startsWith('three') ? `src/${from} may not import three` : null;
  }),
  // Same seed, same input, same show: that is what makes a replay a bug report.
  pure: (root) => each(root, (f) => f.startsWith('src/sim/') && f.endsWith('.ts'), (l) =>
    /\b(Math\.random|Date\.now|performance\.|window\.|document\.|navigator\.|setTimeout|requestAnimationFrame)/.test(l) ? 'src/sim is seeded and has no clock or browser' : null),
  // A player's songs stay on their device (docs/specs/stems.md).
  local: (root) => each(root, code, (l) =>
    /\b(sendBeacon|XMLHttpRequest|WebSocket|EventSource|RTCPeerConnection)\b/.test(l) || /fetch\(\s*['"`]https?:/.test(l) ? 'nothing leaves the device: no network calls but our own assets' : null),
  emoji: (root) => each(root, (f) => TEXT.has(extname(f)), (l) => /\p{Extended_Pictographic}/u.test(l.replace(/[©®™]/g, '')) ? 'no emoji' : null),
  credits: (root) => {
    const list = existsSync(join(root, 'docs/ASSETS.md')) ? readFileSync(join(root, 'docs/ASSETS.md'), 'utf8') : '';
    return [...files(root)].filter((f) => f.startsWith('assets/') && !f.endsWith('.gitkeep') && !list.includes(f.slice(7)))
      .map((f) => `${f}:1: not in docs/ASSETS.md: say where it came from and its license`);
  },
};

/** Commits carry Santtu's name only, with no tool credits. */
export const badMessage = (text) => /^(co-authored-by|generated-by|assisted-by|made-with|claude-session):|noreply@anthropic|generated with \[/im.test(text);
export function commits(root) {
  const log = execFileSync('git', ['log', '--format=%h%x1f%an%x1f%B%x1e'], { cwd: root, encoding: 'utf8' });
  return log.split('\x1e').map((e) => e.trim()).filter(Boolean).flatMap((e) => {
    const [hash, author, body = ''] = e.split('\x1f');
    return [...(author === 'Santtu Nykänen' ? [] : [`${hash}: author is ${author}`]), ...(badMessage(body) ? [`${hash}: no tool credits or co-authors`] : [])];
  });
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const root = process.cwd(), found = [...Object.values(RULES).flatMap((r) => r(root)), ...commits(root)];
  console.log(found.length ? found.join('\n') : `rules: ${Object.keys(RULES).length + 1} OK`);
  process.exit(found.length ? 1 : 0);
}
