// The morning after: a newspaper that credits the wrong person, and a pay slip.
// Imports only src/sim (tools/check.mjs).

import { NAMES } from '../sim/roster.ts';
import type { ShowState } from '../sim/show.ts';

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
