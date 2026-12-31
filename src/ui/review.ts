// The morning after: a newspaper that credits the wrong person, and a pay slip.
// Imports only src/sim (tools/check.mjs).

import { NAMES } from '../sim/roster.ts';
import type { ShowState, Sticker, VenueId } from '../sim/show.ts';
import { stickerArt } from './stickers.ts';

const put = (id: string, text: string) => { document.getElementById(id)!.textContent = text; };

export function renderReport(rep: NonNullable<ShowState['report']>): void {
  put('paperTitle', NAMES.paper);
  put('rSong', rep.songLine);
  put('rHead', rep.headline);
  put('rSub', rep.subhead);
  put('rAlso', rep.alsoLine);
  put('rStars', rep.starsLine);
  put('rNote', rep.note);
  const rows = [...rep.slip, [rep.totalLabel, rep.totalValue] as const];
  document.getElementById('slip')!.replaceChildren(
    ...rows.map(([label, val], idx) => {
      const row = document.createElement('div');
      if (idx === rows.length - 1) row.className = 'sum';
      const dt = document.createElement('dt');
      const dd = document.createElement('dd');
      dt.textContent = label;
      dd.textContent = val;
      row.append(dt, dd);
      return row;
    }),
  );
  (document.getElementById('againBtn') as HTMLButtonElement).focus({ preventScroll: true });
}

/** What was earned last night goes under the paper, and on the case. */
export function renderFreshStickers(venue: VenueId, fresh: readonly Sticker[]): void {
  const box = document.getElementById('rStickers')!;
  box.hidden = fresh.length === 0;
  const note = document.createElement('p');
  note.textContent = fresh.length === 1 ? 'New on your case:' : 'New on your case, all at once:';
  box.replaceChildren(note, ...fresh.map((s) => stickerArt(venue, s, true)));
}
