// Unit tests for the live 3D mic-check intro timeline, sound cues, droop gag and camera zoom-out.

import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { SfxName } from '../src/sim/types.ts';
import {
  applyIntroCamera, createIntroState, INTRO_LEN_S, INTRO_REVEAL_S, resetIntroToWait,
  sampleIntroVisuals, skipIntro, stepIntro, triggerIntro, type IntroHooks,
} from '../src/view/intro.ts';

function makeHooks() {
  const sfx: SfxName[] = [];
  const subs: string[] = [];
  let puffs = 0;
  let bumps = 0;
  const hooks: IntroHooks = {
    sfx: (name) => sfx.push(name),
    puff: () => { puffs++; },
    bump: () => { bumps++; },
    subtitle: (text) => subs.push(text),
  };
  return { hooks, sfx, subs, counts: () => ({ puffs, bumps }) };
}

describe('live 3D mic-check intro', () => {
  it('fires tap, roadieCheck, squeak, and reveal plug in order and finishes cleanly', () => {
    const intro = createIntroState(true);
    expect(intro.phase).toBe('wait');
    const rec = makeHooks();

    triggerIntro(intro, false);
    expect(intro.phase).toBe('play');
    expect(intro.droopGag).toBe(false);

    let finished = false;
    for (let i = 0; i < 400 && intro.phase === 'play'; i++) {
      finished = stepIntro(intro, 1 / 60, rec.hooks);
    }

    expect(finished).toBe(true);
    expect(intro.phase).toBe('done');
    expect(rec.sfx).toEqual(['tap', 'roadieCheck', 'squeak', 'plug', 'sticks', 'sticks', 'sticks']);
    expect(rec.counts().puffs).toBe(1);
    expect(rec.counts().bumps).toBe(3);
    expect(rec.subs[0]).toContain('tap');
    expect(rec.subs[1]).toContain('Check');
    expect(rec.subs[rec.subs.length - 1]).toBe('');
  });

  it('triggers the mic-stand droop gag on even replays and bends micTilt mid-line', () => {
    const intro = createIntroState(true);
    triggerIntro(intro);
    expect(intro.droopGag).toBe(false);
    triggerIntro(intro);
    expect(intro.droopGag).toBe(true);

    intro.t = 1.55;
    const vis = sampleIntroVisuals(intro, 1.55);
    expect(vis.micTilt).toBeGreaterThan(0.35);
    expect(vis.bandVisible).toBe(false);
    expect(vis.roadiePose.crouch).toBe(true);
  });

  it('hides band before reveal, scurries the roadie off stage, and lands camera on title framing', () => {
    const intro = createIntroState(true);
    triggerIntro(intro, false);

    intro.t = 0.6;
    const closeVis = sampleIntroVisuals(intro, 0.6);
    expect(closeVis.bandVisible).toBe(false);
    expect(closeVis.roadieVisible).toBe(true);
    expect(closeVis.darkFactor).toBeLessThan(0.2);

    const endPos = new THREE.Vector3(-2.0, 2.15, 7.9);
    const endLook = new THREE.Vector3(-1.35, 1.38, -1.3);
    const camPos = new THREE.Vector3();
    const camLook = new THREE.Vector3();

    const closeFov = applyIntroCamera(intro, 0.6, true, camPos, camLook, endPos, endLook, () => [1, 1.5, 0]);
    expect(closeFov).toBe(34);
    expect(camPos.z).toBeLessThan(3.0);

    intro.t = INTRO_LEN_S;
    const endVis = sampleIntroVisuals(intro, INTRO_LEN_S);
    expect(endVis.bandVisible).toBe(true);
    expect(endVis.revealProgress).toBe(1);
    expect(endVis.roadieVisible).toBe(false);

    const finalFov = applyIntroCamera(intro, INTRO_LEN_S, true, camPos, camLook, endPos, endLook, () => [1, 1.5, 0]);
    expect(finalFov).toBeCloseTo(41, 4);
    expect(camPos.distanceTo(endPos)).toBeLessThan(0.001);
    expect(camLook.distanceTo(endLook)).toBeLessThan(0.001);
  });

  it('cuts to three of the band between the lights and the title, and never jumps while it pulls back', () => {
    const intro = createIntroState(true);
    triggerIntro(intro, false);
    const [pos, look, was, end] = [0, 0, 0, 0].map(() => new THREE.Vector3()) as [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3];
    const at = { drums: [0, 1.6, -3], guitar: [2.4, 1.6, -1], vocals: [0.4, 1.6, 1.2] } as Record<string, [number, number, number]>;
    const jumps: number[] = [];
    end.set(-2, 2.15, 7.9);
    for (let t = 0.02; t < INTRO_LEN_S; t += 1 / 60) {
      intro.t = t;
      applyIntroCamera(intro, t, true, pos, look, end, look.clone(), (k) => at[k]!);
      if (t > 0.05 && pos.distanceTo(was) > 0.6) jumps.push(t);
      was.copy(pos);
    }
    expect(jumps).toHaveLength(3);
    expect(jumps[0]).toBeGreaterThan(INTRO_REVEAL_S);
    // Less motion: one still picture of the stage instead.
    for (const t of [3, 3.6, 4.6, 5.5]) {
      intro.t = t;
      applyIntroCamera(intro, t, true, pos, look, end, look.clone(), (k) => at[k]!, true);
      expect(pos.distanceTo(end)).toBe(0);
    }
  });

  it('supports skipping and resetting back to wait cleanly', () => {
    const intro = createIntroState(true);
    triggerIntro(intro);
    intro.t = INTRO_REVEAL_S * 0.5;
    skipIntro(intro);
    expect(intro.phase).toBe('done');
    expect(intro.t).toBe(INTRO_LEN_S);

    resetIntroToWait(intro);
    expect(intro.phase).toBe('wait');
    expect(intro.t).toBe(0);
  });
});
