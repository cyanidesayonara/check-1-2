// Shared BFS roadie bot for deterministic ear-accuracy and venue simulation tests.

import { createRng, PLAYERS, type PlayerKind } from '../src/sim/roster.ts';
import { applyPreShowLoads } from '../src/sim/prep.ts';
import type { SongSpec } from '../src/sim/song.ts';
import { coverFrom, covers } from '../src/sim/stealth.ts';
import { NEEDLE_GOOD, RISER } from '../src/sim/types.ts';
import { createShow, setSong, STAGE_EDGE_X, startGig, stepShow, trackHealth, VENUES, type ShowState, type VenueId } from '../src/sim/show.ts';

const STEPS = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;

/** What the roadie does about being looked at: nothing, a flight case when the eyes are on the stage, or what a person would do. */
export type Hiding = 'never' | 'late' | 'wise';
export interface BotOptions { overload?: boolean; song?: SongSpec; hide?: Hiding; reunion?: boolean }

export function playSeededShow(seed: number, accuracy: number, listenSeconds: number, venue: VenueId = 'cellar', { overload = false, song, hide = 'wise', reunion = false }: BotOptions = {}): ShowState {
  const s = createShow(seed, undefined, venue);
  s.reunion = reunion;
  if (song) setSong(s, song);
  const rng = createRng(seed ^ 0x9e3779b9);
  startGig(s, 'show', { skipSetup: true });
  if (overload) {
    // Went straight to the doors without looking at the strips.
    applyPreShowLoads(s);
    s.strips[0]!.retripT = 6;
  }
  let faultSeenCount = 0;
  let waitT = 0;
  let guess: PlayerKind | null = null;
  let tried: PlayerKind[] = [];
  let prevUse = false;
  /** Been in the light for too long: sit still until they forget. */
  let shy = false;

  const Q = 0.25;
  const W = 83;
  const H = 28;
  const cell = (x: number, z: number) => Math.round((x + 10.25) / Q) + W * Math.round((z + 4.2) / Q);
  let route: [number, number][] = [];
  let aimKey = '';
  let routeAge = 0;

  const plan = (tx: number, tz: number): [number, number][] => {
    // Typed arrays, and only the cells near each thing: this runs thousands of times in a sample of shows.
    const wall = new Uint8Array(W * H);
    const block = (cx: number, cz: number, rad: number) => {
      const lowZ = Math.max(0, Math.floor((cz - rad + 4.2) / Q)), highZ = Math.min(H - 1, Math.ceil((cz + rad + 4.2) / Q));
      const lowX = Math.max(0, Math.floor((cx - rad + 10.25) / Q)), highX = Math.min(W - 1, Math.ceil((cx + rad + 10.25) / Q));
      for (let iz = lowZ; iz <= highZ; iz++) {
        for (let ix = lowX; ix <= highX; ix++) {
          const dx = ix * Q - 10.25 - cx, dz = iz * Q - 4.2 - cz;
          if (dx * dx + dz * dz < rad * rad) wall[iz * W + ix] = 1;
        }
      }
    };
    for (const k of [...PLAYERS, 'wind'] as const) {
      if (s.gear[k].placed) block(s.gear[k].x, s.gear[k].z, k === 'vocals' ? 0.42 : 0.74);
    }
    for (const k of PLAYERS) {
      if (s.gear[k].has) block(s.band[k].x, s.band[k].z, 0.54);
    }
    for (const p of VENUES[venue].props) block(p.x, p.z, p.r + 0.3);
    for (let iz = 0; iz < H; iz++) for (let ix = 0; ix < W; ix++) if (Math.abs(ix * Q - 10.25) < RISER.x + 0.1 && iz * Q - 4.2 < RISER.front + 0.1) wall[iz * W + ix] = 1;

    const from = cell(s.roadie.x, s.roadie.z);
    const to = cell(tx, tz);
    const prev = new Int32Array(W * H).fill(-2);
    prev[from] = -1;
    const queue = [from];
    let nearest = from;
    let bestD = 1e9;
    for (let h = 0; h < queue.length; h++) {
      const cur = queue[h]!;
      const ex = (cur % W) - (to % W), ez = Math.floor(cur / W) - Math.floor(to / W), d = ex * ex + ez * ez;
      if (d < bestD) { bestD = d; nearest = cur; }
      if (cur === to) break;
      for (const [dx, dz] of STEPS) {
        const ax = (cur % W) + dx;
        const az = Math.floor(cur / W) + dz;
        const next = ax + az * W;
        if (ax < 0 || az < 0 || ax >= W || az >= H || wall[next] || prev[next] !== -2) continue;
        prev[next] = cur;
        queue.push(next);
      }
    }
    const path: [number, number][] = [];
    for (let cur = nearest; cur !== -1; cur = prev[cur]!) {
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
      const diagnosed = PLAYERS.find((k) => s.gear[k].has && s.gear[k].diagnosed && trackHealth(s, k) !== null);
      const ill = PLAYERS.find((k) => trackHealth(s, k) !== null);
      const dead = s.strips.findIndex((x) => x.tripped);
      const heavy = s.strips.findIndex((x) => x.load > 6);

      if (s.pastFaults.length !== faultSeenCount) {
        faultSeenCount = s.pastFaults.length;
        tried = [];
        guess = null;
        waitT = listenSeconds;
      }

      const v = s.band.vocals, looking = s.lookActiveT > 0 || (hide === 'wise' && s.warnedLook);
      const covered = looking && coverFrom(covers(s), v.x, v.z, s.roadie.x, s.roadie.z, true) !== null;
      if (s.seen > 50) shy = true;
      else if (s.seen < 18) shy = false;
      if (hide === 'wise' && covered && s.prompt && s.roadie.holding) {
        // Behind something solid there is no hurry. Finish the job.
        useDown = true;
        crouchDown = true;
      } else if (onStage && hide !== 'never' && (looking || (hide === 'wise' && shy))) {
        crouchDown = true;
      } else if (s.roadie.carryingPlug) {
        const carryKind = s.roadie.carryingPlug;
        const stripIdx = (s.strips[0]?.load ?? 0) + (carryKind === 'guitar' || carryKind === 'bass' ? 3 : carryKind === 'drums' ? 2 : 1) <= 6 ? 0 : 1;
        if (s.prompt?.id === `plug:${carryKind}:${stripIdx}`) useDown = frame % 6 < 2;
        else steer(s.strips[stripIdx]!.x, s.strips[stripIdx]!.z + 0.3);
      } else if (dead >= 0) {
        if (s.prompt?.id === `reset:${dead}`) useDown = true;
        else steer(s.strips[dead]!.x, s.strips[dead]!.z + 0.3);
      } else if (heavy >= 0) {
        if (s.prompt?.id.startsWith('unplug:')) useDown = frame % 6 < 2;
        else steer(s.strips[heavy]!.x, s.strips[heavy]!.z + 0.3);
      } else if (unplugged) {
        if (s.prompt?.id === `cable:${unplugged}`) useDown = frame % 6 < 2;
        else steer(s.gear[unplugged].px, s.gear[unplugged].pz);
      } else if (diagnosed) {
        if (s.prompt?.id === `wiggle:${diagnosed}` || s.prompt?.id === `thump:${diagnosed}`) useDown = frame % 6 < 2;
        else if (s.prompt?.id === `tune:${diagnosed}`) useDown = !prevUse && Math.abs(s.prompt.needle! - 0.5) < NEEDLE_GOOD * 0.6;
        else if (['brace', 'hum', 'squeal'].some((f) => s.prompt?.id === `${f}:${diagnosed}`)) useDown = true;
        else steer(s.gear[diagnosed].x, s.gear[diagnosed].z + 0.9);
      } else if (ill && (waitT -= 1 / 60) <= 0) {
        if (!guess) {
          const wrongChoices = PLAYERS.filter((k) => k !== ill && !tried.includes(k));
          const hitRight = wrongChoices.length === 0 || (accuracy > 0 ? rng() < accuracy : rng() < 1 / (wrongChoices.length + 1));
          guess = hitRight ? ill : wrongChoices[Math.floor(rng() * wrongChoices.length)]!;
        }
        const beforeChecks = s.foundTotal + s.wrongTotal;
        if (s.prompt?.id === `fix:${guess}`) useDown = true;
        else steer(s.gear[guess].x, s.gear[guess].z + 0.9);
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
