// Passes on what happened in the show to whoever has to do something about it: the speakers, the screen, the picture and the hands.

import type { ClubMixer } from '../audio/mixer.ts';
import type { ShowState, SimEvent } from '../sim/show.ts';
import type { ClubHud } from '../ui/hud.ts';
import type { ClubView } from '../view/club.ts';
import type { ControllerInput } from './input.ts';

export function tell(events: readonly SimEvent[], to: { state: ShowState; mixer: ClubMixer; hud: ClubHud; view: ClubView; input: ControllerInput }): void {
  const { state, mixer, hud, view, input } = to;
  for (const ev of events) {
    if (ev.type === 'sfx') {
      mixer.playSfx(ev.name, ev.track, ev.quiet);
    } else if (ev.type === 'caption') {
      hud.showCaption(ev.text, ev.secs, Boolean(ev.lyric), state.settings.captions || !ev.aid);
    } else if (ev.type === 'toast') {
      hud.spawnToast(ev.text, view, state, { bad: ev.bad, boo: ev.boo, at: ev.at });
    } else if (ev.type === 'spark') {
      view.spawnSpark(ev.x, ev.y, ev.z);
    } else if (ev.type === 'puff') {
      view.spawnPuff(ev.x, ev.y, ev.z, ev.color);
    } else if (ev.type === 'bump') {
      input.bump(ev.strong, ev.weak, ev.ms);
    }
  }
}
