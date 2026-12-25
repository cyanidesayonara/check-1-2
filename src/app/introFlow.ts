// App-level controller for the once-per-session live 3D mic-check intro curtain and replay flow.

import type { SfxName } from '../sim/types.ts';
import { syncIntroCurtain } from '../ui/tour.ts';
import {
  createIntroState, resetIntroToWait, skipIntro, stepIntro, triggerIntro,
  type IntroHooks, type IntroState,
} from '../view/intro.ts';
import { markIntroSeen, seenIntro } from './storage.ts';

export interface IntroControllerDeps {
  isDebug: boolean;
  isTitle: () => boolean;
  isReady: () => boolean;
  unlockAudio: () => void;
  sfx: (name: SfxName) => void;
  puff: (x: number, y: number, z: number, color?: number) => void;
  bump: (strong: number, weak: number, ms: number) => void;
  snapCamera: () => void;
}

export class IntroController {
  readonly state: IntroState;
  private readonly deps: IntroControllerDeps;
  private subtitle = '';
  private pending = false;
  private silent = false;
  /** The last key the intro took. Its auto-repeats belong to the intro until it is pressed anew. */
  private heldKey = '';
  private readonly hooks: IntroHooks;

  constructor(deps: IntroControllerDeps) {
    this.deps = deps;
    this.state = createIntroState(!deps.isDebug && !seenIntro());
    this.hooks = {
      sfx: deps.sfx,
      puff: deps.puff,
      bump: deps.bump,
      subtitle: (text) => { this.subtitle = text; },
    };
    this.bindDom();
    this.syncUi();
  }

  private bindDom(): void {
    document.getElementById('introCurtain')?.addEventListener('click', () => this.tapOrSkip());
    document.getElementById('replayIntroBtn')?.addEventListener('click', () => this.replay());
  }

  /** Offered every keydown before the game's input. True means the intro took it and nobody else may act on it. */
  claimKey(e: KeyboardEvent): boolean {
    if (e.repeat && e.code === this.heldKey) {
      e.preventDefault();
      return true;
    }
    this.heldKey = '';
    if (!this.active() || e.metaKey || e.ctrlKey || e.altKey || e.key === 'Tab') return false;
    e.preventDefault();
    this.heldKey = e.code;
    if (!e.repeat) this.tapOrSkip();
    return true;
  }

  active(): boolean {
    return this.deps.isTitle() && this.state.phase !== 'done';
  }

  onAudioReady(): void {
    if (this.pending && this.state.phase === 'wait') {
      this.pending = false;
      this.subtitle = '';
      triggerIntro(this.state);
      this.syncUi();
    }
  }

  /** No sound, no mic check. The title says what went wrong, so it must not stay behind the curtain. */
  onAudioFailed(): void {
    this.silent = true;
    this.skip();
  }

  tapOrSkip(): void {
    if (!this.deps.isTitle()) return;
    this.deps.unlockAudio();
    markIntroSeen();
    if (this.state.phase === 'wait') {
      if (this.deps.isReady()) {
        this.pending = false;
        this.subtitle = '';
        triggerIntro(this.state);
      } else {
        this.pending = true;
      }
      this.syncUi();
    } else if (this.state.phase === 'play' && this.state.t > 0.25) {
      this.skip();
    }
  }

  replay(): void {
    if (!this.deps.isTitle() || this.silent) return;
    this.deps.unlockAudio();
    markIntroSeen();
    this.subtitle = '';
    if (this.deps.isReady()) {
      this.pending = false;
      triggerIntro(this.state);
    } else {
      resetIntroToWait(this.state);
      this.pending = true;
    }
    this.syncUi();
  }

  skip(): void {
    skipIntro(this.state);
    this.pending = false;
    this.subtitle = '';
    this.deps.snapCamera();
    this.syncUi();
  }

  step(dt: number, padPressed: boolean): void {
    if (!this.deps.isTitle()) {
      if (this.state.phase !== 'done') this.skip();
      return;
    }
    if (padPressed && this.state.phase !== 'done') this.tapOrSkip();
    if (this.state.phase === 'play') stepIntro(this.state, dt, this.hooks);
    this.syncUi();
  }

  debugWait(): void {
    this.pending = false;
    this.subtitle = '';
    resetIntroToWait(this.state);
    this.syncUi();
  }

  debugPlay(atT = 0, forceDroop?: boolean): void {
    this.pending = false;
    this.subtitle = '';
    triggerIntro(this.state, forceDroop);
    while (this.state.t < atT && this.state.phase === 'play') {
      stepIntro(this.state, 1 / 60, this.hooks);
    }
    this.syncUi();
  }

  private syncUi(): void {
    syncIntroCurtain(this.deps.isTitle() ? this.state.phase : 'done', this.subtitle, this.deps.isReady(), this.pending);
  }
}
