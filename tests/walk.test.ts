// Getting about: no corner of any stage may trap the roadie, and everything there is to press can be walked to.

import { describe, expect, it, vi } from 'vitest';
import { PLAYERS } from '../src/sim/roster.ts';
import { createShow, startGig, stepShow, VENUE_ORDER, type ShowState, type VenueId } from '../src/sim/show.ts';
import { stepRoadie } from '../src/sim/walk.ts';

vi.setConfig({ testTimeout: 30_000 });

const IDLE = { moveX: 0, moveY: 0, useDown: false, usePressed: false, crouchDown: false };
/** Side of one square of floor in meters, and how many frames the roadie walks before we look where that led. */
const CELL_M = 0.3;
const FRAMES = 8;
const WAYS = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => (i * Math.PI) / 4);

function onStage(venue: VenueId, seed: number): ShowState {
  const s = createShow(seed, undefined, venue);
  startGig(s, 'show', { skipSetup: true });
  while (s.mode !== 'show') stepShow(s, IDLE, 1 / 60);
  for (let i = 0; i < 60 * 3; i++) stepShow(s, IDLE, 1 / 60);
  s.dueFaultT = 1e9;
  return s;
}

/** Walks everywhere there is to walk with the game's own legs. Gives every square, where it leads and what it offers. */
function explore(s: ShowState): { from: Map<string, Set<string>>; offers: Set<string>; start: string } {
  const key = (x: number, z: number) => `${Math.round(x / CELL_M)},${Math.round(z / CELL_M)}`;
  const start = key(s.roadie.x, s.roadie.z);
  const queue: [string, number, number][] = [[start, s.roadie.x, s.roadie.z]];
  const seen = new Set([start]), from = new Map<string, Set<string>>(), offers = new Set<string>();
  for (let next = queue.pop(); next; next = queue.pop()) {
    const [here, x, z] = next;
    for (const way of WAYS) {
      s.roadie.x = x; s.roadie.z = z;
      const input = { ...IDLE, moveX: Math.cos(way), moveY: Math.sin(way) };
      for (let i = 0; i < FRAMES; i++) stepRoadie(s, input, 1 / 60, []);
      if (s.prompt) offers.add(s.prompt.id);
      const there = key(s.roadie.x, s.roadie.z);
      if (there === here) continue;
      if (!from.has(there)) from.set(there, new Set());
      from.get(there)!.add(here);
      if (!seen.has(there)) { seen.add(there); queue.push([there, s.roadie.x, s.roadie.z]); }
    }
  }
  return { from, offers, start };
}

describe.each(VENUE_ORDER)('the floor of the %s', (venue) => {
  it('has no trap: from everywhere there is a way back to the wings', () => {
    for (const seed of [1, 9]) {
      const { from, start } = explore(onStage(venue, seed));
      const home = new Set([start]), queue = [start];
      for (let at = queue.pop(); at; at = queue.pop()) for (const c of from.get(at) ?? []) if (!home.has(c)) { home.add(c); queue.push(c); }
      expect([...from.keys()].filter((c) => !home.has(c)), `seed ${seed}`).toEqual([]);
      expect(from.size).toBeGreaterThan(400);
    }
  });

  it('lets the roadie check every player and reset both strips', () => {
    for (const seed of [1, 9]) {
      const s = onStage(venue, seed);
      expect([...explore(s).offers]).toEqual(expect.arrayContaining(PLAYERS.filter((k) => s.gear[k].has).map((k) => `fix:${k}`)));
      for (const q of s.strips) q.tripped = true;
      expect([...explore(s).offers]).toEqual(expect.arrayContaining(['reset:0', 'reset:1']));
    }
  });

  it('lets a loose plug be picked up wherever it was dropped, and put in', () => {
    const s = onStage(venue, 5);
    for (const k of PLAYERS) if (s.gear[k].has) {
      const was = s.gear[k].strip;
      s.gear[k].strip = null; s.gear[k].plug = 'floor';
      expect([...explore(s).offers], k).toContain(`cable:${k}`);
      s.roadie.carryingPlug = k; s.gear[k].plug = 'hand';
      expect([...explore(s).offers].filter((o) => o.startsWith('plug:')).length, k).toBeGreaterThan(0);
      s.roadie.carryingPlug = null; s.gear[k].strip = was; s.gear[k].plug = 'floor';
    }
  });
});
