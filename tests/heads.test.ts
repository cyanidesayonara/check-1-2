import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { OTHER_HIMSELF, PLAYERS_FOR_HIRE, SINGERS } from '../src/sim/roster.ts';
import { EYE, eyeSpot, type HeadShape, MOVE, readHeads, shapeHead, traitsOf } from '../src/view/heads.ts';

const file = readFileSync(new URL('../assets/people/heads.bin', import.meta.url));
const load = (fine: boolean) => readHeads(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) as ArrayBuffer, new THREE.MeshStandardMaterial(), fine);

/** Everybody in the roster with a face, by the numbers that make it. */
const faces = [...SINGERS, ...PLAYERS_FOR_HIRE, OTHER_HIMSELF].map((m) => ({ name: m.name, traits: traitsOf(m.look) }));

/** Where a point is after some moves. */
const moved = (h: HeadShape, i: number, k: number, moves: Partial<Record<keyof typeof MOVE, number>>) =>
  Object.entries(moves).reduce((p, [m, w]) => p + h.moves[MOVE[m as keyof typeof MOVE]]![i * 3 + k]! * w!, h.pos[i * 3 + k]!);

/** The gap between the lips in the middle of the mouth, in meters. */
function gap(h: HeadShape, jaw: number): number {
  const lips = [...h.lips.keys()].filter((i) => h.lips[i]! > 200 && Math.abs(h.pos[i * 3]!) < 0.012);
  // At rest the inner edge of each lip is where the two are nearest, so halves are told apart by how much the jaw takes along.
  const drop = (i: number) => -h.moves[MOVE.jaw]![i * 3 + 1]!;
  const most = Math.max(...lips.map(drop));
  const y = (i: number) => moved(h, i, 1, { jaw });
  return Math.min(...lips.filter((i) => drop(i) < most * 0.4).map(y)) - Math.max(...lips.filter((i) => drop(i) >= most * 0.4).map(y));
}

describe.each([
  ['a computer', true],
  ['a phone', false],
] as const)('faces on %s', (_where, fine) => {
  load(fine);
  const heads = faces.map((f) => ({ ...f, head: shapeHead(f.traits) }));
  load(fine);

  it('have no broken numbers', () => {
    for (const { head } of heads) for (const list of [head.pos, head.normal, ...head.moves, ...head.moveNormals]) expect(list.every(Number.isFinite)).toBe(true);
  });

  it('are the same on both sides', () => {
    for (const { name, head } of heads) {
      const side = (s: number) => Math.max(...Array.from({ length: head.count }, (_, i) => head.pos[i * 3]! * s));
      expect(Math.abs(side(1) - side(-1)), name).toBeLessThan(0.004);
    }
  });

  it('shut their mouths and open them', () => {
    for (const { name, head } of heads) {
      expect(gap(head, 0), name).toBeLessThan(0.004);
      expect(gap(head, 1), name).toBeGreaterThan(0.03);
    }
  });

  it('shut their eyes when they blink, and only then', () => {
    for (const { name, head } of heads) {
      const spot = eyeSpot();
      const near = [...head.lids.keys()].filter((i) => head.kind[i] === 0 && head.lids[i]! > 20 && Math.abs(Math.abs(head.pos[i * 3]!) - spot.x) < 0.012);
      const comes = (i: number) => -head.moves[MOVE.blink]![i * 3 + 1]!;
      // The upper lid comes all the way down. The lower one stays where it is.
      const lower = Math.max(...near.filter((i) => comes(i) < 0.002 && head.pos[i * 3 + 1]! < spot.y - 0.01).map((i) => moved(head, i, 1, { blink: 1 })));
      const upper = (blink: number) => Math.min(...near.filter((i) => comes(i) > 0.015).map((i) => moved(head, i, 1, { blink })));
      expect(upper(0) - lower, name).toBeGreaterThan(0.012);
      expect(upper(1) - lower, name).toBeLessThan(0.002);
    }
  });

  it('slide their lids over the eyeball, not through it', () => {
    const spot = eyeSpot();
    for (const { name, head } of heads)
      for (let i = 0; i < head.count; i++) {
        if (head.kind[i] !== 0 || head.lids[i]! < 200 || head.moves[MOVE.blink]![i * 3 + 1]! > -0.012) continue;
        const [x, y, z] = [0, 1, 2].map((k) => moved(head, i, k, { blink: 1 })) as [number, number, number];
        expect(Math.hypot(Math.abs(x) - spot.x, y - spot.y, z - spot.z) / spot.r, name).toBeGreaterThan(1.02);
      }
  });

  it('keep the skull under the hair', () => {
    for (const { name, head } of heads)
      for (let i = 0; i < head.count; i++) {
        const [x, y, z] = [head.pos[i * 3]!, head.pos[i * 3 + 1]!, head.pos[i * 3 + 2]!];
        if (y > 0.24) expect(Math.hypot(x / 0.166, (y - 0.168) / 0.176, (z + 0.022) / 0.172), name).toBeLessThan(1.01);
      }
  });

  it('are dark up the nose', () => {
    const { head } = heads[0]!;
    const up = [...head.light.keys()].filter((i) => head.kind[i] === 0 && Math.abs(head.pos[i * 3]!) < 0.03 && head.pos[i * 3 + 2]! > 0.13 && head.light[i]! < 60);
    expect(up.length).toBeGreaterThan(5);
  });
});

it('puts glasses where the eyes are', () => {
  const spot = eyeSpot();
  expect(Math.abs(spot.x - EYE.x)).toBeLessThan(0.003);
  expect(Math.abs(spot.y - EYE.y)).toBeLessThan(0.003);
  expect(Math.abs(spot.r - EYE.r)).toBeLessThan(0.003);
});
