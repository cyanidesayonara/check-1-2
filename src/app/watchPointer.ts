// "Just watch": click or tap a player to pull their plug.

import type { PlayerKind } from '../sim/roster.ts';
import { toggleWatchPlug, type ShowState, type SimEvent } from '../sim/show.ts';

/** Seconds a player stays marked after the mouse leaves them. */
const HOVER_S = 1.2;

export function bindWatchPointer(
  canvas: HTMLCanvasElement,
  state: ShowState,
  pick: (x: number, y: number) => PlayerKind | null,
  isPaused: () => boolean,
  handle: (events: readonly SimEvent[]) => void,
): void {
  const live = () => state.watch && state.mode === 'show' && !isPaused();
  canvas.addEventListener('pointerdown', (e) => {
    const picked = live() ? pick(e.clientX, e.clientY) : null;
    if (picked) handle(toggleWatchPlug(state, picked));
  });
  canvas.addEventListener('pointermove', (e) => {
    const picked = live() && e.pointerType === 'mouse' ? pick(e.clientX, e.clientY) : null;
    canvas.style.cursor = picked ? 'pointer' : '';
    if (!picked) return;
    state.watchPick = picked;
    state.watchPickT = HOVER_S;
  });
}
