// The intro and the game share one keyboard: a key that taps the mic or skips must not also start a show.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ControllerInput } from '../src/app/input.ts';
import { IntroController } from '../src/app/introFlow.ts';

class FakeWindow extends EventTarget {
  matchMedia = () => ({ matches: false });
}

let win: FakeWindow;
let onTitle: boolean;
let input: ControllerInput;
let intro: IntroController;

function press(code: string, repeat = false, extra: object = {}): Event {
  const e = new Event('keydown', { cancelable: true });
  win.dispatchEvent(Object.assign(e, { code, key: code, repeat, ...extra }));
  input.poll();
  return e;
}

beforeEach(() => {
  win = new FakeWindow();
  onTitle = true;
  vi.stubGlobal('window', win);
  vi.stubGlobal('document', {
    activeElement: null,
    body: { toggleAttribute: () => undefined },
    getElementById: () => null,
  });
  input = new ControllerInput();
  intro = new IntroController({
    isDebug: false,
    isTitle: () => onTitle,
    isReady: () => true,
    unlockAudio: () => undefined,
    sfx: () => undefined,
    puff: () => undefined,
    bump: () => undefined,
    snapCamera: () => undefined,
  });
  input.claimKey = (e) => intro.claimKey(e);
});

afterEach(() => vi.unstubAllGlobals());

describe('keys during the mic-check intro', () => {
  it.each(['Enter', 'Escape', 'KeyP'])('skips with %s and does not pass it on as start', (code) => {
    intro.debugPlay(1);
    press(code);
    press(code, true);
    expect(intro.state.phase).toBe('done');
    expect(input.take('start')).toBe(false);
  });

  it('keeps playing while the key that tapped the mic is held', () => {
    expect(intro.state.phase).toBe('wait');
    press('KeyE');
    intro.step(0.5, false);
    press('KeyE', true);
    expect(intro.state.phase).toBe('play');
    press('KeyE');
    expect(intro.state.phase).toBe('done');
  });

  it('does not let a held skip key press the button that has focus', () => {
    intro.debugPlay(1);
    press('Enter');
    expect(press('Enter', true).defaultPrevented).toBe(true);
  });

  it('gives the keys back once the intro is over, and never takes browser shortcuts', () => {
    intro.debugPlay(1);
    press('KeyR', false, { ctrlKey: true });
    expect(intro.state.phase).toBe('play');
    press('Enter');
    press('Enter');
    expect(input.take('start')).toBe(true);
  });
});
