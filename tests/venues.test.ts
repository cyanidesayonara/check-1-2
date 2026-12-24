import { describe, expect, it } from 'vitest';
import { createRng, PLAYERS, type PlayerKind } from '../src/sim/roster.ts';
import {
  createShow, createTourProgress, parseTourProgress, recordGigResult, roadieRank, setVenue,
  STAGE_EDGE_X, startGig, stepShow, tourComplete, tourTotalStars, trackHealth, VENUE_ORDER, VENUES,
  type ShowState, type SimInput, type VenueId,
} from '../src/sim/show.ts';

const IDLE: SimInput = { moveX: 0, moveY: 0, useDown: false, usePressed: false, crouchDown: false };

function runVenueWithGoodEars(venue: VenueId, seed: number): ShowState {
  const s = createShow(seed, undefined, venue);
  const rng = createRng(seed ^ 0x517cc1b7);
  startGig(s, 'show', { skipSetup: true });
  let faultSeenCount = 0;
  let waitT = 0;
  let guess: PlayerKind | null = null;
  let tried: PlayerKind[] = [];
  let prevUse = false;

  for (let frame = 0; frame < 60 * 180 && s.mode !== 'review'; frame++) {
    let moveX = 0;
    let moveY = 0;
    let useDown = false;
    let crouchDown = false;

    const steer = (tx: number, tz: number) => {
      const dx = tx - s.roadie.x;
      const dz = tz - s.roadie.z;
      const d = Math.hypot(dx, dz) || 1;
      moveX = dx / d;
      moveY = -dz / d;
    };

    if (s.mode === 'show' && s.throwT <= 0) {
      const onStage = Math.abs(s.roadie.x) < STAGE_EDGE_X;
      const unplugged = PLAYERS.find((k) => s.gear[k].has && s.gear[k].strip === null);
      const diagnosed = PLAYERS.find((k) => s.gear[k].has && s.gear[k].diagnosed && trackHealth(s, k) !== null);
      const ill = PLAYERS.find((k) => trackHealth(s, k) !== null);

      if (s.pastFaults.length !== faultSeenCount) {
        faultSeenCount = s.pastFaults.length;
        tried = [];
        guess = null;
        waitT = 1.6;
      }

      if (s.lookActiveT > 0 && onStage) {
        crouchDown = true;
      } else if (s.roadie.carryingPlug) {
        const carryKind = s.roadie.carryingPlug;
        const stripIdx = (s.strips[0]?.load ?? 0) + (carryKind === 'guitar' || carryKind === 'bass' ? 3 : carryKind === 'drums' ? 2 : 1) <= 6 ? 0 : 1;
        if (s.prompt?.id.startsWith('plug:')) useDown = frame % 6 < 2;
        else steer(s.strips[stripIdx]!.x, s.strips[stripIdx]!.z + 0.3);
      } else if (unplugged) {
        if (s.prompt?.id === `cable:${unplugged}`) useDown = frame % 6 < 2;
        else steer(s.gear[unplugged].px, s.gear[unplugged].pz);
      } else if (diagnosed) {
        if (s.prompt?.id === `wiggle:${diagnosed}` || s.prompt?.id === `thump:${diagnosed}`) useDown = frame % 6 < 2;
        else if (s.prompt?.id === `brace:${diagnosed}`) useDown = true;
        else steer(s.gear[diagnosed].x, s.gear[diagnosed].z + 0.9);
      } else if (ill && (waitT -= 1 / 60) <= 0) {
        if (!guess) {
          const wrongChoices = PLAYERS.filter((k) => k !== ill && !tried.includes(k));
          guess = wrongChoices.length === 0 || rng() < 0.92 ? ill : wrongChoices[Math.floor(rng() * wrongChoices.length)]!;
        }
        const before = s.foundTotal + s.wrongTotal;
        if (s.prompt?.id === `fix:${guess}`) useDown = true;
        else steer(s.gear[guess].x, s.gear[guess].z + 0.9);
        const usePressed = useDown && !prevUse;
        prevUse = useDown;
        stepShow(s, { moveX, moveY, useDown, usePressed, crouchDown }, 1 / 60);
        if (s.foundTotal + s.wrongTotal !== before) {
          tried.push(guess);
          guess = null;
          waitT = 0.6;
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

describe('three venues and tour progression', () => {
  it('escalates spotlight count, sweep speed, exposure and room acoustics across all three venues', () => {
    const cellar = VENUES.cellar;
    const ballroom = VENUES.ballroom;
    const festival = VENUES.festival;

    expect(cellar.moverCount).toBe(3);
    expect(ballroom.moverCount).toBe(4);
    expect(festival.moverCount).toBe(5);
    expect(ballroom.poolSpeed).toBeGreaterThan(cellar.poolSpeed);
    expect(festival.poolSpeed).toBeGreaterThan(ballroom.poolSpeed);
    expect(ballroom.reverbS).toBeGreaterThan(cellar.reverbS);
    expect(festival.reverbS).toBeLessThan(cellar.reverbS);

    for (const id of VENUE_ORDER) {
      const s = createShow(123, undefined, id);
      stepShow(s, IDLE, 0.2);
      expect(s.pools.length).toBe(VENUES[id].moverCount);
    }
  });

  it('unlocks tour stops sequentially only on 3+ star shows without storming off, and sanitizes stored JSON', () => {
    let tour = createTourProgress();
    expect(tour.unlocked).toEqual({ cellar: true, ballroom: false, festival: false });

    // Storming off or 2 stars does not unlock Ballroom.
    let res = recordGigResult(tour, 'cellar', 2, false, -14.5);
    tour = res.tour;
    expect(res.unlockedNext).toBeNull();
    expect(tour.unlocked.ballroom).toBe(false);

    res = recordGigResult(tour, 'cellar', 4, true, -20);
    tour = res.tour;
    expect(res.unlockedNext).toBeNull();
    expect(tour.unlocked.ballroom).toBe(false);

    // 4-star clean cellar gig unlocks Ballroom.
    res = recordGigResult(tour, 'cellar', 4, false, -4.5);
    tour = res.tour;
    expect(res.unlockedNext).toBe('ballroom');
    expect(tour.unlocked.ballroom).toBe(true);
    expect(tour.unlocked.festival).toBe(false);
    expect(tour.bestStars.cellar).toBe(4);

    // 3-star clean ballroom gig unlocks Mudfest.
    res = recordGigResult(tour, 'ballroom', 3, false, -10);
    tour = res.tour;
    expect(res.unlockedNext).toBe('festival');
    expect(tour.unlocked.festival).toBe(true);

    // Parsing corrupt or partial saved data always keeps cellar unlocked.
    const parsed = parseTourProgress({ unlocked: { cellar: false, ballroom: true }, bestStars: { cellar: 9, ballroom: -2 }, gigsPlayed: 5, netEur: -42 });
    expect(parsed.unlocked.cellar).toBe(true);
    expect(parsed.unlocked.ballroom).toBe(true);
    expect(parsed.bestStars.cellar).toBe(5);
    expect(parsed.bestStars.ballroom).toBe(0);
    expect(parsed.gigsPlayed).toBe(5);
  });

  it('lets a roadie with good ears finish all three venues with 3+ stars and unlock the full tour', () => {
    let tour = createTourProgress();
    expect(tourComplete(tour)).toBe(false);
    expect(roadieRank(tour)).toBe('Unpaid Intern');
    for (const id of VENUE_ORDER) {
      const s = runVenueWithGoodEars(id, 303);
      setVenue(s, id);
      expect(s.stormedOff).toBe(false);
      expect(s.report).not.toBeNull();
      expect(s.report!.venueName).toBe(VENUES[id].name);
      expect(s.report!.stars).toBeGreaterThanOrEqual(3);
      tour = recordGigResult(tour, id, s.report!.stars, s.stormedOff, s.report!.netEur).tour;
    }
    expect(tour.unlocked).toEqual({ cellar: true, ballroom: true, festival: true });
    expect(tour.gigsPlayed).toBe(3);
    expect(tourComplete(tour)).toBe(true);
    expect(tourTotalStars(tour)).toBeGreaterThanOrEqual(9);
    expect(roadieRank(tour)).not.toBe('Unpaid Intern');
  });
});
