import { describe, expect, it } from 'vitest';
import {
  createShow, createTourProgress, parseTourProgress, recordGigResult, roadieRank, setVenue,
  stepShow, STICKERS, tourComplete, tourTotalStars, VENUE_ORDER, VENUES,
  type GigResult, type SimInput,
} from '../src/sim/show.ts';
import { playSeededShow } from './bot.ts';

const IDLE: SimInput = { moveX: 0, moveY: 0, useDown: false, usePressed: false, crouchDown: false };

const NONE = { ears: false, ghost: false, hands: false };
const gig = (stars: number, failed: boolean, netEur: number, more: Partial<GigResult> = {}): GigResult => ({ stars, failed, netEur, stickers: NONE, ...more });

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

    let res = recordGigResult(tour, 'cellar', gig(2, false, -14.5));
    tour = res.tour;
    expect(res.unlockedNext).toBeNull();
    expect(tour.unlocked.ballroom).toBe(false);

    res = recordGigResult(tour, 'cellar', gig(4, true, -20));
    tour = res.tour;
    expect(res.unlockedNext).toBeNull();
    expect(tour.unlocked.ballroom).toBe(false);

    res = recordGigResult(tour, 'cellar', gig(4, false, -4.5));
    tour = res.tour;
    expect(res.unlockedNext).toBe('ballroom');
    expect(tour.unlocked.ballroom).toBe(true);
    expect(tour.unlocked.festival).toBe(false);
    expect(tour.bestStars.cellar).toBe(4);

    res = recordGigResult(tour, 'ballroom', gig(3, false, -10));
    tour = res.tour;
    expect(res.unlockedNext).toBe('festival');
    expect(tour.unlocked.festival).toBe(true);

    const parsed = parseTourProgress({ unlocked: { cellar: false, ballroom: true }, bestStars: { cellar: 9, ballroom: -2 }, gigsPlayed: 5, netEur: -42 });
    expect(parsed.unlocked.cellar).toBe(true);
    expect(parsed.unlocked.ballroom).toBe(true);
    expect(parsed.bestStars.cellar).toBe(5);
    expect(parsed.bestStars.ballroom).toBe(0);
    expect(parsed.gigsPlayed).toBe(5);
    // Saved before there were stickers, a pocket or a reunion.
    expect(parsed.stickers.festival).toEqual(NONE);
    expect(parsed.pocket).toBe('tape');
    expect(parseTourProgress({ pocket: 'sandwich' }).pocket).toBe('tape');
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
      tour = recordGigResult(tour, id, s.report!).tour;
    }
    expect(tour.unlocked).toEqual({ cellar: true, ballroom: true, festival: true });
    expect(tour.gigsPlayed).toBe(3);
    expect(tourComplete(tour)).toBe(true);
    expect(tourTotalStars(tour)).toBeGreaterThanOrEqual(9);
    expect(roadieRank(tour)).not.toBe('Unpaid Intern');
  });

  it('hands out each sticker once, never for a night that went wrong, and keeps the reunion stars apart', () => {
    const all = { ears: true, ghost: true, hands: true };
    const bad = recordGigResult(createTourProgress(), 'cellar', gig(1, true, 0, { stickers: all }));
    expect(bad.fresh).toEqual([]);
    const good = recordGigResult(bad.tour, 'cellar', gig(4, false, 0, { stickers: all }));
    expect(good.fresh).toEqual([...STICKERS]);
    const again = recordGigResult(good.tour, 'cellar', gig(5, false, 0, { stickers: all, reunion: true }));
    expect(again.fresh).toEqual([]);
    expect(again.tour.bestStars.cellar).toBe(4);
    expect(again.tour.reunionStars.cellar).toBe(5);
    expect(parseTourProgress(JSON.parse(JSON.stringify(again.tour)))).toEqual(again.tour);
  });

  it('plays the house song of each venue, and lets a player\u2019s own song come along', () => {
    const s = createShow(5);
    const titles = VENUE_ORDER.map((id) => { setVenue(s, id); return s.song.title; });
    expect(new Set(titles).size).toBe(3);
    s.song = { ...s.song, custom: true, title: 'Mine' };
    setVenue(s, 'cellar');
    expect(s.song.title).toBe('Mine');
  });
});
