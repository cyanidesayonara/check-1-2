// The controller shakes with the roadie: a heartbeat for trouble, a hum for work and for standing in the light.

import { STAGE_EDGE_X, type ShowState } from '../sim/show.ts';
import type { ControllerInput } from './input.ts';

export function shakeHands(state: ShowState, input: ControllerInput): void {
  if (state.watch) return;
  const onStage = Math.abs(state.roadie.x) < STAGE_EDGE_X;
  const fear = Math.min(1, state.seen / 90 + (state.deadStreakT > 0 ? 0.42 : 0));
  const beat = Math.max(0, Math.sin(state.t * (6 + fear * 7))) ** 8;
  input.rumble(fear * 0.6 * beat + (state.lookActiveT > 0 && onStage ? 0.25 : 0), (state.inPool ? 0.42 : 0) + (state.roadie.holding ? 0.18 : 0));
}
