import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { badMessage, MAX_GUIDE, MAX_LINES, RULES } from '../tools/check.mjs';

let root = '';
const plant = (tree: Record<string, string>) => {
  root = mkdtempSync(join(tmpdir(), 'rules-'));
  for (const [f, text] of Object.entries(tree)) { mkdirSync(dirname(join(root, f)), { recursive: true }); writeFileSync(join(root, f), text); }
  return root;
};
afterEach(() => root && rmSync(root, { recursive: true, force: true }));

// Every rule, both ways: it reports the breach, and leaves the honest version alone.
describe.each<[keyof typeof RULES, Record<string, string>, Record<string, string>]>([
  ['size', { 'src/sim/a.ts': '\n'.repeat(MAX_LINES + 1) }, { 'src/sim/a.ts': '\n'.repeat(MAX_LINES - 1) }],
  ['guide', { 'AGENTS.md': '\n'.repeat(MAX_GUIDE + 1) }, { 'AGENTS.md': '\n'.repeat(MAX_GUIDE - 1) }],
  ['layers', { 'src/sim/a.ts': "import { x } from '../view/b.ts';" }, { 'src/view/a.ts': "import { x } from '../sim/b.ts';\nimport * as THREE from 'three';" }],
  ['layers', { 'src/audio/a.ts': "import * as THREE from 'three';" }, { 'src/app/a.ts': "import { x } from '../audio/b.ts';" }],
  ['pure', { 'src/sim/a.ts': 'const r = Math.random();' }, { 'src/view/a.ts': 'const r = Math.random();' }],
  ['local', { 'src/app/a.ts': "fetch('https://example.com', { body });" }, { 'src/app/a.ts': 'fetch(songUrl);' }],
  ['emoji', { 'README.md': 'rock \u{1F918}' }, { 'README.md': 'rock' }],
  ['credits', { 'assets/sfx/thud.ogg': '', 'docs/ASSETS.md': '' }, { 'assets/sfx/thud.ogg': '', 'docs/ASSETS.md': 'sfx/thud.ogg, CC0' }],
])('rule %s', (rule, bad, good) => {
  it('reports a breach', () => expect(RULES[rule](plant(bad))).toHaveLength(1));
  it('leaves honest code alone', () => expect(RULES[rule](plant(good))).toEqual([]));
});

it('refuses tool credits in a commit', () => {
  expect(badMessage('Add amps\n\nCo-Authored-By: Somebody <a@b.c>')).toBe(true);
  expect(badMessage('Add amps\n\nThe bass now goes through the bass amp.')).toBe(false);
});
