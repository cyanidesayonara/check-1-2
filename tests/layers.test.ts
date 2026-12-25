import { expect, it } from 'vitest';
import { OTHER_HIMSELF, PLAYERS_FOR_HIRE, SINGERS, type CharacterLook } from '../src/sim/roster.ts';
import { sculptLayers } from '../src/view/layers.ts';
import { outfitOf } from '../src/view/outfits.ts';

const crew: CharacterLook = { ...PLAYERS_FOR_HIRE[0]!.look, wear: 'crew', shorts: true, sleeves: false, belly: true, wide: 1.18, parts: [] };
const everybody = [...SINGERS, ...PLAYERS_FOR_HIRE, OTHER_HIMSELF].map((p) => [p.name, p.look] as const);

/** How far out the trousers reach from the middle of the body, looking one way. */
function reach(at: (x: number, y: number, z: number) => number, y: number, turn: number): number {
  for (let r = 0.45; r > 0; r -= 0.001) if (at(Math.sin(turn) * r, y, Math.cos(turn) * r) < 0) return r;
  return 0;
}

it.each([...everybody, ['the roadie', crew] as const])('%s has a shirt that covers the waist all the way round', (_name, look) => {
  const { shirt, legs } = sculptLayers(look, outfitOf(look));
  const hem = outfitOf(look).hem ?? -0.045;
  // A skirt hides what is under it.
  if (!legs) return;
  for (let turn = 0; turn < Math.PI * 2; turn += 0.35) for (const y of [0.12, 0.06, Math.max(0, hem + 0.03)]) {
    const r = reach(legs.at, y, turn) + 0.001;
    expect(shirt.at(Math.sin(turn) * r, y, Math.cos(turn) * r), `at ${y}, turned ${turn.toFixed(2)}`).toBeLessThan(0);
  }
});
