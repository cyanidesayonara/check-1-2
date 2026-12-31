// What goes on the roadie's case, drawn with a few shapes so it stays sharp at any size.

import { STICKER_TEXT, STICKERS, VENUE_ORDER, VENUES, type Sticker, type TourProgress, type VenueId } from '../sim/show.ts';

const ART: Record<Sticker, string> = {
  // An ear with a spark in it.
  ears: '<path d="M22 47c-7 0-8-6-8-11 0-4-4-7-4-14C10 12 17 6 25 6s15 6 15 15c0 8-7 10-9 15-2 4-2 11-9 11Z"/><path class="cut" d="M18 24c-1-7 3-10 8-10s8 4 7 9c-1 4-6 4-7 9"/><path d="M46 12l4-7 1 8 7 2-7 3-1 8-4-7-8-2z"/>',
  // A flight case with eyes.
  ghost: '<rect x="6" y="16" width="48" height="32" rx="3"/><path class="cut" d="M6 25h48M16 25v5M44 25v5"/><circle class="eye" cx="23" cy="38" r="4.5"/><circle class="eye" cx="37" cy="38" r="4.5"/><path d="M12 48h7v5h-7zM41 48h7v5h-7z"/>',
  // A plug with somewhere to be.
  hands: '<path d="M30 14h14c8 0 12 6 12 14s-4 14-12 14H30z"/><path d="M20 19h10v6H20zM20 31h10v6H20z"/><path class="line" d="M4 16h11M2 28h13M4 40h11"/>',
};
const TINT: Record<VenueId, string> = { cellar: '#f0b02c', ballroom: '#e2574a', festival: '#57c08a' };

export function stickerArt(venue: VenueId, sticker: Sticker, have: boolean): HTMLElement {
  const [name, how] = STICKER_TEXT[sticker];
  const fig = document.createElement('figure');
  fig.className = `sticker${have ? '' : ' missing'}`;
  fig.style.setProperty('--tint', TINT[venue]);
  fig.innerHTML = `<svg viewBox="0 0 60 56" aria-hidden="true">${ART[sticker]}</svg><figcaption><b></b><small></small></figcaption>`;
  fig.querySelector('b')!.textContent = name;
  fig.querySelector('small')!.textContent = have ? VENUES[venue].short : how;
  return fig;
}

export function renderStickerPage(box: HTMLElement, tour: TourProgress): void {
  box.replaceChildren(...VENUE_ORDER.map((id) => {
    const row = document.createElement('section'), head = document.createElement('h3');
    head.textContent = VENUES[id].name;
    row.append(head, ...STICKERS.map((s) => stickerArt(id, s, tour.stickers[id][s])));
    return row;
  }));
}
