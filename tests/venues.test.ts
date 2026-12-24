import { describe, expect, it } from 'vitest';
import {
  createShow, createTourProgress, parseTourProgress, recordGigResult, roadieRank, setVenue,
  stepShow, tourComplete, tourTotalStars, VENUE_ORDER, VENUES,
  type SimInput,
} from '../src/sim/show.ts';
import { playSeededShow } from './bot.ts';

const IDLE: SimInput = { moveX: 0, moveY: 0, useDown: false, usePressed: false, crouchDown: false };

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

    let res = recordGigResult(tour, 'cellar', 2, false, -14.5);
    tour = res.tour;
    expect(res.unlockedNext).toBeNull();
    expect(tour.unlocked.ballroom).toBe(false);

    res = recordGigResult(tour, 'cellar', 4, true, -20);
    tour = res.tour;
    expect(res.unlockedNext).toBeNull();
    expect(tour.unlocked.ballroom).toBe(false);

    res = recordGigResult(tour, 'cellar', 4, false, -4.5);
    tour = res.tour;
    expect(res.unlockedNext).toBe('ballroom');
    expect(tour.unlocked.ballroom).toBe(true);
    expect(tour.unlocked.festival).toBe(false);
    expect(tour.bestStars.cellar).toBe(4);

    res = recordGigResult(tour, 'ballroom', 3, false, -10);
    tour = res.tour;
    expect(res.unlockedNext).toBe('festival');
    expect(tour.unlocked.festival).toBe(true);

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
      const s = playSeededShow(303, 0.92, 1.8, id);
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
