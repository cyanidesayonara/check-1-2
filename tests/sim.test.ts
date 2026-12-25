import { describe, expect, it } from 'vitest';
import { BLAME, CREDIT, HINT, LOOKAHEAD_S, WRONG } from '../src/sim/ears.ts';
import { createRng, fill, HIRED_SEATS, PLAYERS, rollCast, type Cast, type PlayerKind } from '../src/sim/roster.ts';
import {
  createShow, rerollBand, STAGE_EDGE_X, startGig, stepShow, toggleWatchPlug, trackHealth,
  type ShowState, type SimInput,
} from '../src/sim/show.ts';
import { isTrackActive } from '../src/sim/song.ts';

const IDLE: SimInput = { moveX: 0, moveY: 0, useDown: false, usePressed: false, crouchDown: false };

/** Drives the pure simulation through a full night with a scripted roadie of given ear accuracy. */
function playSeededShow(seed: number, accuracy: number, listenSeconds: number): ShowState {
  const s = createShow(seed);
  const rng = createRng(seed ^ 0x9e3779b9);
  startGig(s, 'show', { skipSetup: true });
  let faultSeenCount = 0;
  let waitT = 0;
  let guess: PlayerKind | null = null;
  let tried: PlayerKind[] = [];
  let prevUse = false;

  // Quarter-meter BFS around amps, musicians and the drum riser, matching prototype/checks/ears.mjs.
  const Q = 0.25;
  const W = 83;
  const H = 28;
  const cell = (x: number, z: number) => Math.round((x + 10.25) / Q) + W * Math.round((z + 4.2) / Q);
  let route: [number, number][] = [];
  let aimKey = '';
  let routeAge = 0;

  const plan = (tx: number, tz: number): [number, number][] => {
    const wall = new Set<number>();
    const block = (cx: number, cz: number, rad: number) => {
      for (let i = 0; i < W * H; i++) {
        const px = (i % W) * Q - 10.25;
        const pz = Math.floor(i / W) * Q - 4.2;
        if (Math.hypot(px - cx, pz - cz) < rad) wall.add(i);
      }
    };
    for (const k of [...PLAYERS, 'wind'] as const) {
      if (s.gear[k].placed) block(s.gear[k].x, s.gear[k].z, k === 'vocals' ? 0.42 : 0.74);
    }
    for (const k of PLAYERS) {
      if (s.gear[k].has) block(s.band[k].x, s.band[k].z, 0.54);
    }
    block(0, -3.0, 2.1);

    const from = cell(s.roadie.x, s.roadie.z);
    const to = cell(tx, tz);
    const prev = new Map<number, number>([[from, -1]]);
    const queue = [from];
    let nearest = from;
    let bestD = 1e9;
    for (let h = 0; h < queue.length; h++) {
      const cur = queue[h]!;
      const d = Math.hypot((cur % W) - (to % W), Math.floor(cur / W) - Math.floor(to / W));
      if (d < bestD) { bestD = d; nearest = cur; }
      if (cur === to) break;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const ax = (cur % W) + dx;
        const az = Math.floor(cur / W) + dz;
        const next = ax + az * W;
        if (ax < 0 || az < 0 || ax >= W || az >= H || wall.has(next) || prev.has(next)) continue;
        prev.set(next, cur);
        queue.push(next);
      }
    }
    const path: [number, number][] = [];
    for (let cur = nearest; cur !== -1; cur = prev.get(cur) ?? -1) {
      path.unshift([(cur % W) * Q - 10.25, Math.floor(cur / W) * Q - 4.2]);
    }
    return path.slice(1);
  };

  for (let frame = 0; frame < 60 * 180 && s.mode !== 'review'; frame++) {
    let moveX = 0;
    let moveY = 0;
    let useDown = false;
    let crouchDown = false;

    const steer = (tx: number, tz: number) => {
      const key = `${tx.toFixed(1)},${tz.toFixed(1)}`;
      if (key !== aimKey || ++routeAge > 25) { aimKey = key; routeAge = 0; route = plan(tx, tz); }
      while (route.length > 0 && Math.hypot(route[0]![0] - s.roadie.x, route[0]![1] - s.roadie.z) < 0.3) route.shift();
      const target = route[Math.min(1, route.length - 1)] ?? [tx, tz];
      const dx = target[0] - s.roadie.x;
      const dz = target[1] - s.roadie.z;
      const d = Math.hypot(dx, dz) || 1;
      moveX = dx / d;
      moveY = -dz / d;
    };

    if (s.mode === 'show' && s.throwT <= 0) {
      const onStage = Math.abs(s.roadie.x) < STAGE_EDGE_X;
      const unplugged = PLAYERS.find((k) => s.gear[k].has && s.gear[k].strip === null);
      const ill = PLAYERS.find((k) => trackHealth(s, k) !== null);

      if (s.pastFaults.length !== faultSeenCount) {
        faultSeenCount = s.pastFaults.length;
        tried = [];
        guess = null;
        waitT = listenSeconds;
      }

      const diagnosed = PLAYERS.find((k) => s.gear[k].has && s.gear[k].diagnosed && trackHealth(s, k) !== null);
      if (s.lookActiveT > 0 && onStage) {
        crouchDown = true;
      } else if (s.roadie.carryingPlug) {
        const carryKind = s.roadie.carryingPlug;
        const stripIdx = (s.strips[0]?.load ?? 0) + (carryKind === 'guitar' || carryKind === 'bass' ? 3 : carryKind === 'drums' ? 2 : 1) <= 6 ? 0 : 1;
        if (s.prompt?.id.startsWith('plug:')) {
          useDown = frame % 6 < 2;
        } else {
          const st = s.strips[stripIdx]!;
          steer(st.x, st.z + 0.3);
        }
      } else if (unplugged) {
        if (s.prompt?.id === `cable:${unplugged}`) {
          useDown = frame % 6 < 2;
        } else {
          steer(s.gear[unplugged].px, s.gear[unplugged].pz);
        }
      } else if (diagnosed) {
        if (s.prompt?.id === `wiggle:${diagnosed}` || s.prompt?.id === `thump:${diagnosed}`) {
          useDown = frame % 6 < 2;
        } else if (s.prompt?.id === `brace:${diagnosed}`) {
          useDown = true;
        } else {
          steer(s.gear[diagnosed].x, s.gear[diagnosed].z + 0.9);
        }
      } else if (ill && (waitT -= 1 / 60) <= 0) {
        if (!guess) {
          const wrongChoices = PLAYERS.filter((k) => k !== ill && !tried.includes(k));
          const hitRight = wrongChoices.length === 0 || (accuracy > 0 ? rng() < accuracy : rng() < 1 / (wrongChoices.length + 1));
          guess = hitRight ? ill : wrongChoices[Math.floor(rng() * wrongChoices.length)]!;
        }
        const beforeChecks = s.foundTotal + s.wrongTotal;
        if (s.prompt?.id === `fix:${guess}`) {
          useDown = true;
        } else {
          steer(s.gear[guess].x, s.gear[guess].z + 0.9);
        }
        const usePressed = useDown && !prevUse;
        prevUse = useDown;
        stepShow(s, { moveX, moveY, useDown, usePressed, crouchDown }, 1 / 60);
        if (s.foundTotal + s.wrongTotal !== beforeChecks) {
          tried.push(guess);
          guess = null;
          waitT = accuracy > 0 ? 0.8 : 0.25;
          prevUse = false;
        }
        continue;
      } else if (onStage) {
        steer(s.roadie.x < 0 ? -7.5 : 7.5, 0.8);
      }
    }

    const usePressed = useDown && !prevUse;
    prevUse = useDown;
    stepShow(s, { moveX, moveY, useDown, usePressed, crouchDown }, 1 / 60);
  }
  return s;
}

describe('seeded roster and jokes', () => {
  it('never books one player on two seats or repeats anybody two nights running', () => {
    const rng = createRng(99);
    let last: Cast | undefined;
    for (let i = 0; i < 2000; i++) {
      const cast = rollCast(rng, last);
      const names = HIRED_SEATS.map((s) => cast[s].name);
      expect(new Set(names).size).toBe(HIRED_SEATS.length);
      if (last) {
        expect(cast.band.name).not.toBe(last.band.name);
        expect(cast.vocals.name).not.toBe(last.vocals.name);
        for (const n of names) expect(HIRED_SEATS.map((s) => last![s].name)).not.toContain(n);
      }
      last = cast;
    }
  });

  it('fills every blame, credit and desk hint template with no leftover tokens', () => {
    const rng = createRng(42);
    const lines = [
      ...Object.values(WRONG).flat(),
      ...Object.values(BLAME).flat(),
      ...CREDIT,
      ...Object.values(HINT).flatMap((m) => Object.values(m)),
    ];
    for (let i = 0; i < 60; i++) {
      const cast = rollCast(rng);
      for (const tmpl of lines) {
        const rendered = fill(tmpl, cast);
        expect(rendered).not.toMatch(/\{|\}|undefined/);
      }
    }
  });
});

describe('pure show simulation', () => {
  it('replays identically from the same seed and inputs', () => {
    const a = createShow(777);
    const b = createShow(777);
    startGig(a, 'show');
    startGig(b, 'show');
    for (let i = 0; i < 1200; i++) {
      const inp: SimInput = { moveX: Math.sin(i * 0.05), moveY: Math.cos(i * 0.03), useDown: i % 40 < 10, usePressed: i % 40 === 0, crouchDown: i % 90 > 60 };
      stepShow(a, inp, 1 / 60);
      stepShow(b, inp, 1 / 60);
    }
    expect(a.ego).toBe(b.ego);
    expect(a.roadie).toEqual(b.roadie);
    expect(a.pastFaults).toEqual(b.pastFaults);
  });

  it('only breaks tracks that are playing and will keep playing, and never the same track twice in a row', () => {
    const s = playSeededShow(2026, 0.95, 1.5);
    expect(s.pastFaults.length).toBeGreaterThanOrEqual(4);
    for (let i = 0; i < s.pastFaults.length; i++) {
      const f = s.pastFaults[i]!;
      if (i > 0) expect(f.kind).not.toBe(s.pastFaults[i - 1]!.kind);
      let audible = 0;
      for (let w = 0; w < LOOKAHEAD_S * 2; w++) {
        if (isTrackActive(s.song, f.kind, f.t + w * 0.5)) audible++;
      }
      expect(audible / (LOOKAHEAD_S * 2)).toBeGreaterThan(0.75);
    }
  });

  it('isolates faults in watch mode to the single unplugged track', () => {
    const s = createShow(101);
    startGig(s, 'watch');
    stepShow(s, IDLE, 0.1);
    for (const k of PLAYERS) expect(trackHealth(s, k)).toBeNull();
    toggleWatchPlug(s, 'bass');
    expect(trackHealth(s, 'bass')).toBe('cut');
    for (const k of PLAYERS) {
      if (k !== 'bass') expect(trackHealth(s, k)).toBeNull();
    }
    toggleWatchPlug(s, 'bass');
    expect(trackHealth(s, 'bass')).toBeNull();
    rerollBand(s);
    expect(s.cast.other.name).toBe('OTHER');
  });

  it('requires distinct physical fixes for cut, crackle, dull and drooping mic faults', () => {
    const setupShow = () => {
      const s = createShow(505);
      startGig(s, 'show', { skipSetup: true });
      for (let i = 0; i < 60 * 14; i++) stepShow(s, IDLE, 1 / 60);
      for (const k of PLAYERS) { s.gear[k].fault = null; s.gear[k].diagnosed = false; s.gear[k].fixHits = 0; }
      s.dueFaultT = 999;
      return s;
    };

    // 1. Crackle: inspect then wiggle 3 taps.
    const sCrackle = setupShow();
    sCrackle.gear.bass.fault = 'crackle';
    sCrackle.roadie.x = sCrackle.gear.bass.x;
    sCrackle.roadie.z = sCrackle.gear.bass.z + 0.8;
    for (let i = 0; i < 50; i++) stepShow(sCrackle, { ...IDLE, useDown: true, usePressed: i === 0 }, 1 / 60);
    expect(sCrackle.gear.bass.diagnosed).toBe(true);
    expect(sCrackle.prompt?.id).toBe('wiggle:bass');
    for (let tap = 0; tap < 3; tap++) {
      stepShow(sCrackle, { ...IDLE, useDown: true, usePressed: true }, 1 / 60);
      stepShow(sCrackle, IDLE, 1 / 60);
    }
    expect(trackHealth(sCrackle, 'bass')).toBeNull();

    // 2. Dull: inspect then thump twice.
    const sDull = setupShow();
    sDull.gear.guitar.fault = 'dull';
    sDull.roadie.x = sDull.gear.guitar.x;
    sDull.roadie.z = sDull.gear.guitar.z + 0.8;
    for (let i = 0; i < 50; i++) stepShow(sDull, { ...IDLE, useDown: true, usePressed: i === 0 }, 1 / 60);
    expect(sDull.prompt?.id).toBe('thump:guitar');
    stepShow(sDull, { ...IDLE, useDown: true, usePressed: true }, 1 / 60);
    expect(trackHealth(sDull, 'guitar')).toBe('dull');
    stepShow(sDull, IDLE, 1 / 60);
    stepShow(sDull, { ...IDLE, useDown: true, usePressed: true }, 1 / 60);
    expect(trackHealth(sDull, 'guitar')).toBeNull();

    // 3. Droop: mic tilts down, inspect then hold to brace stand upright.
    const sDroop = setupShow();
    sDroop.gear.vocals.fault = 'droop';
    sDroop.roadie.x = sDroop.gear.vocals.x;
    sDroop.roadie.z = sDroop.gear.vocals.z + 0.8;
    for (let i = 0; i < 30; i++) stepShow(sDroop, IDLE, 1 / 60);
    expect(sDroop.gear.vocals.micTilt).toBeGreaterThan(0.5);
    for (let i = 0; i < 50; i++) stepShow(sDroop, { ...IDLE, useDown: true, usePressed: i === 0 }, 1 / 60);
    expect(sDroop.prompt?.id).toBe('brace:vocals');
    for (let i = 0; i < 100; i++) stepShow(sDroop, { ...IDLE, useDown: true, usePressed: i === 0 }, 1 / 60);
    expect(trackHealth(sDroop, 'vocals')).toBeNull();
    for (let i = 0; i < 30; i++) stepShow(sDroop, IDLE, 1 / 60);
    expect(sDroop.gear.vocals.micTilt).toBeLessThan(0.1);
  });

  it('lets a roadie with good ears finish every show while a random guesser storms off', () => {
    for (const seed of [11, 22, 33, 44]) {
      const good = playSeededShow(seed, 0.9, 2.0);
      expect(good.stormedOff).toBe(false);
      expect(good.ego).toBeGreaterThan(55);
      expect(good.report?.headline).toBeTruthy();
    }
    let failed = 0;
    for (const seed of [11, 22, 33, 44]) {
      const blind = playSeededShow(seed, 0, 3.0);
      if (blind.stormedOff) failed++;
    }
    expect(failed).toBeGreaterThanOrEqual(3);
  });
});

describe('OTHER', () => {
  it('brings a new instrument to every show, and it is known a show ahead', () => {
    const s = createShow(77);
    for (let i = 0; i < 6; i++) {
      const promised = s.otherNext;
      startGig(s, 'show');
      expect(s.otherActive).toBe(promised);
      expect(s.otherNext).not.toBe(promised);
    }
  });
});
