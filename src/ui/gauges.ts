// The panel in the corner during a show: the ego, what the singer's eyes are doing, how close you are to being seen and as what.
// Imports only src/sim (tools/check.mjs).

import { PASSES, STAGE_EDGE_X, VENUES, type ShowState } from '../sim/show.ts';

const el = (id: string) => document.getElementById(id)!;
const put = (e: Element, text: string) => { if (e.textContent !== text) e.textContent = text; };

/** Below this share of ego the singer is thinking of leaving. */
const EGO_LOW = 30;
/** Above this much of being seen the meter turns red. */
const SEEN_HOT = 60;

/** What the roadie is right now, to anybody who cares to look. */
export function coverText(state: ShowState): string {
  switch (state.cover) {
    case 'wings': return 'Off stage';
    case 'case': return 'A flight case';
    case 'seen': return 'Spotted!';
    case 'lit': return 'In the light';
    case 'dark': return 'In the dark';
    case 'air': return 'Leaving';
    case 'open': return state.lookActiveT > 0 ? 'In the open' : 'Unnoticed';
    default: return `Behind ${state.cover}`;
  }
}

function eyes(state: ShowState): readonly [look: string, text: string] {
  const who = state.cast.vocals.short;
  if (state.lookActiveT > 0) return state.gaze.sees ? ['sees', `${who} sees you`] : ['looks', `${who} is looking`];
  if (state.warnedLook) return ['turns', `${who} is turning`];
  return ['away', `${who} is singing`];
}

export function syncGauges(state: ShowState): void {
  const egoBar = el('egoBar');
  egoBar.style.width = `${state.ego}%`;
  egoBar.classList.toggle('low', state.ego < EGO_LOW);
  el('seenBar').style.width = `${state.seen}%`;
  const onStage = Math.abs(state.roadie.x) < STAGE_EDGE_X;
  el('seenRow').classList.toggle('hot', state.seen > SEEN_HOT || state.cover === 'seen');
  el('seenRow').classList.toggle('safe', !['open', 'lit', 'seen', 'air'].includes(state.cover));
  put(el('seenLabel'), coverText(state));
  const [look, text] = eyes(state), row = el('eyeRow');
  if (row.dataset.eye !== look) row.dataset.eye = look;
  row.classList.toggle('calm', !onStage);
  put(el('eyeText'), text);

  const box = el('passes'), total = state.reunion ? PASSES - 1 : PASSES, fuses = VENUES[state.venue].fuses;
  const key = `${total}/${state.passes}/${fuses}/${state.fuses}/${state.sandwich}`;
  if (box.dataset.key === key) return;
  box.dataset.key = key;
  box.replaceChildren(...Array.from({ length: total }, (_, i) => {
    const pass = document.createElement('i');
    pass.className = i < state.passes ? 'pass' : 'pass gone';
    pass.textContent = 'Crew';
    return pass;
  }));
  for (let i = 0; i < fuses; i++) {
    const f = document.createElement('i');
    f.className = i < state.fuses ? 'fuse' : 'fuse gone';
    box.append(f);
  }
  if (state.sandwich) {
    const s = document.createElement('i');
    s.className = 'sandwich';
    box.append(s);
  }
  box.setAttribute('aria-label', `${state.passes} of ${total} crew passes${fuses ? `, ${state.fuses} fuses` : ''}${state.sandwich ? ', one sandwich' : ''}`);
}
