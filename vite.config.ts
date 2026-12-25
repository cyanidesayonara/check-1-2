import { readdirSync, readFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';

/** Fonts and heads may be passed on only together with their licenses, so the built page carries them all in one file. */
const licenses = (): Plugin => ({
  name: 'licenses',
  apply: 'build',
  generateBundle() {
    const files = readdirSync('assets', { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('-license.txt')).sort();
    const source = files.map((f) => `==== ${f} ====\n\n${readFileSync(`assets/${f}`, 'utf8').trim()}\n`).join('\n');
    this.emitFile({ type: 'asset', fileName: 'licenses.txt', source });
  },
});

export default defineConfig({
  base: './',
  plugins: [licenses()],
  build: {
    target: 'es2023',
    assetsInlineLimit: 0,
  },
  server: {
    port: 5173,
    strictPort: true,
  },
  preview: {
    port: 4173,
    strictPort: true,
  },
});
