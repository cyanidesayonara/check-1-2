import { describe, expect, it } from 'vitest';
import { PLAYERS } from '../src/sim/roster.ts';
import {
  createShow, startGig, startTutorial, stepShow, trackHealth, tutorialBanner, tutorialOver,
  type SimInput,
} from '../src/sim/show.ts';

const IDLE: SimInput = { moveX: 0, moveY: 0, useDown: false, usePressed: false, crouchDown: false };

describe('first-gig fairness and guided tutorial', () => {
  it('survives 15 seconds and two wrong amp checks on The Damp Cellar while giving both Sound Desk hints', () => {
    const s = createShow(701, undefined, 'cellar');
    startGig(s, 'show', { skipSetup: true });
    // Advance past walk-on and opening groove until first fault strikes.
    for (let i = 0; i < 60 * 24 && s.pastFaults.length === 0; i++) {
      stepShow(s, IDLE, 1 / 60);
    }
    expect(s.pastFaults.length).toBe(1);
    const broken = s.pastFaults[0]!.kind;
    expect(s.pastFaults[0]!.sound).toBe('cut');

    // Check two healthy amps to verify checkedFine memory and forgiving ego penalty.
    const wrong = PLAYERS.filter((k) => k !== broken).slice(0, 2);
    for (const k of wrong) {
      s.roadie.x = s.gear[k].x;
      s.roadie.z = s.gear[k].z + 0.8;
      for (let i = 0; i < 35; i++) stepShow(s, { ...IDLE, useDown: true, usePressed: i === 0 }, 1 / 60);
      stepShow(s, IDLE, 1 / 60);
      expect(s.gear[k].checkedFine).toBe(true);
    }

    // Keep listening for 16 seconds total on that first fault without storming off.
    const captions: string[] = [];
    for (let i = 0; i < 60 * 16; i++) {
      const evs = stepShow(s, IDLE, 1 / 60);
      for (const e of evs) if (e.type === 'caption') captions.push(e.text);
    }
    expect(s.stormedOff).toBe(false);
    expect(s.ego).toBeGreaterThan(25);
    expect(s.hinted).toBe(true);
    expect(s.deepHinted).toBe(true);
    expect(captions.some((c) => c.startsWith('Sound desk:'))).toBe(true);
    expect(captions.some((c) => c.startsWith('Sound desk (whispering):'))).toBe(true);
  });

  it('guides the player through all 4 interactive tutorial steps without ever allowing failure', () => {
    const s = createShow(702);
    startTutorial(s);
    expect(s.tutorial).toBe(true);
    expect(s.tutorialStep).toBe(0);
    expect(tutorialBanner(s, 'E', 'Shift')).toContain('1/4');

    // Step 0 -> Step 1: after 3.5s of groove, drums drop out and singer blames someone innocent.
    for (let i = 0; i < 60 * 4; i++) stepShow(s, IDLE, 1 / 60);
    expect(s.tutorialStep).toBe(1);
    expect(trackHealth(s, 'drums')).toBe('cut');
    expect(s.scapegoat).not.toBe('drums');

    // Step 1 -> Step 2: walk to drum monitor and hold Use to pop the loose plug.
    s.roadie.x = s.gear.drums.x;
    s.roadie.z = s.gear.drums.z + 0.8;
    for (let i = 0; i < 35; i++) stepShow(s, { ...IDLE, useDown: true, usePressed: i === 0 }, 1 / 60);
    stepShow(s, IDLE, 1 / 60);
    expect(s.tutorialStep).toBe(2);
    expect(s.gear.drums.strip).toBeNull();

    // Step 2 -> Step 3: grab the loose plug and plug it into strip 0.
    s.roadie.x = s.gear.drums.px;
    s.roadie.z = s.gear.drums.pz;
    stepShow(s, { ...IDLE, useDown: true, usePressed: true }, 1 / 60);
    stepShow(s, IDLE, 1 / 60);
    expect(s.roadie.carryingPlug).toBe('drums');
    s.roadie.x = s.strips[0]!.x;
    s.roadie.z = s.strips[0]!.z + 0.3;
    stepShow(s, { ...IDLE, useDown: true, usePressed: true }, 1 / 60);
    stepShow(s, IDLE, 1 / 60);
    expect(s.tutorialStep).toBe(3);
    expect(trackHealth(s, 'drums')).toBeNull();
    expect(s.lookActiveT).toBeGreaterThan(0);

    // Step 3 -> Step 4: crouch still on stage to become a flight case and finish tutorial.
    s.roadie.x = 0;
    s.roadie.z = 0.5;
    for (let i = 0; i < 70; i++) stepShow(s, { ...IDLE, crouchDown: true }, 1 / 60);
    expect(s.tutorialStep).toBe(4);
    expect(s.ego).toBeGreaterThanOrEqual(55);
    expect(tutorialBanner(s, 'E', 'Shift')).toContain('Tutorial complete');
  });
});

describe('after the last lesson', () => {
  it('leaves time for the applause and then says the tutorial is over', () => {
    const s = createShow(703);
    startTutorial(s);
    s.tutorialStep = 3;
    for (let i = 0; i < 90; i++) stepShow(s, { ...IDLE, crouchDown: true }, 1 / 60);
    expect(s.tutorialStep).toBe(4);
    expect(tutorialOver(s)).toBe(false);
    for (let i = 0; i < 60 * 7; i++) stepShow(s, IDLE, 1 / 60);
    expect(tutorialOver(s)).toBe(true);
  });
});
