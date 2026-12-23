// Packs the prototype into one file that opens with a double click: out/by-ear.html
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

const at = (p) => fileURLToPath(new URL(p, import.meta.url)), safe = (s) => s.replace(/<\/script/gi, '<\\/script');
const made = await build({ root: at('.'), configFile: false, logLevel: 'error', build: { write: false, target: 'es2023', modulePreload: false, rollupOptions: { input: at('js/main.js') } } });
const code = [made].flat()[0].output.find((o) => o.type === 'chunk').code;
// The song is rendered in workers, which need its source as text.
const song = `globalThis.SONG_SOURCE=${JSON.stringify(readFileSync(at('js/song.js'), 'utf8'))};`;
const page = readFileSync(at('index.html'), 'utf8').replace(/<script type="importmap">.*?<\/script>\n/, '')
  .replace('<script type="module" src="./js/main.js"></script>', () => `<script>${safe(song)}</script><script type="module">${safe(code)}</script>`);
mkdirSync(at('../out'), { recursive: true }); writeFileSync(at('../out/by-ear.html'), page);
console.log(`out/by-ear.html: ${Math.round(page.length / 1024)} KB`);
