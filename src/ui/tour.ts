// Tour venue strip and unlock banner helpers for the minimal HUD overlay.
// Imports only src/sim (tools/check.mjs).

import { nextVenueOf, roadieRank, tourComplete, tourTotalStars, VENUE_ORDER, VENUES, type TourProgress, type VenueId } from '../sim/venues.ts';

const fmtEur = (v: number) => `${v < 0 ? '\u2212' : ''}\u20ac${Math.abs(v).toFixed(2)}`;

export function renderTourStrip(
  container: HTMLElement,
  noteEl: HTMLElement,
  activeVenue: VenueId,
  tour: TourProgress,
  onSelect: (id: VenueId) => void,
  lockedHint?: VenueId | null,
): void {
  const focused = container.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset.venue : undefined;
  container.replaceChildren(
    ...VENUE_ORDER.map((id, idx) => {
      const spec = VENUES[id];
      const unlocked = tour.unlocked[id];
      const stars = tour.bestStars[id];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `venueBtn${id === activeVenue ? ' active' : ''}${unlocked ? '' : ' locked'}`;
      btn.dataset.venue = id;
      btn.setAttribute('aria-pressed', String(id === activeVenue));
      const badge = !unlocked ? 'Locked' : stars > 0 ? '\u2605'.repeat(stars) + '\u2606'.repeat(5 - stars) : `Stop ${idx + 1}`;
      btn.innerHTML = `<b></b><small></small>`;
      btn.children[0]!.textContent = spec.short;
      btn.children[1]!.textContent = badge;
      btn.onclick = () => onSelect(id);
      return btn;
    }),
  );

  // The buttons are new, so whoever is choosing with keys or a controller gets their place back.
  if (focused) container.querySelector<HTMLButtonElement>(`[data-venue="${focused}"]`)?.focus();

  if (lockedHint) {
    noteEl.textContent = VENUES[lockedHint].unlockHint;
    return;
  }
  const spec = VENUES[activeVenue];
  const tally = tour.gigsPlayed > 0
    ? ` ${tourComplete(tour) ? 'Tour complete! ' : ''}${roadieRank(tour)} (${tourTotalStars(tour)}/15\u2605, ${fmtEur(tour.netEur)}).`
    : '';
  noteEl.textContent = `${spec.name}: ${spec.blurb}${tally}`;
}

export function renderTourBanner(
  bannerEl: HTMLElement,
  nextBtn: HTMLButtonElement,
  venueId: VenueId,
  tour: TourProgress,
  unlockedNext: VenueId | null,
): void {
  const next = nextVenueOf(venueId);
  const canAdvance = Boolean(next && tour.unlocked[next]);
  nextBtn.hidden = !canAdvance;
  if (next && canAdvance) {
    nextBtn.textContent = `Next stop: ${VENUES[next].name}`;
    nextBtn.dataset.nextVenue = next;
  } else {
    delete nextBtn.dataset.nextVenue;
  }

  if (unlockedNext) {
    bannerEl.hidden = false;
    bannerEl.textContent = `Tour stop unlocked: ${VENUES[unlockedNext].name} \u2014 ${VENUES[unlockedNext].blurb}`;
  } else if (tourComplete(tour)) {
    bannerEl.hidden = false;
    bannerEl.textContent = `Tour complete! Rank: ${roadieRank(tour)} (${tourTotalStars(tour)}/15\u2605). Running tab: ${fmtEur(tour.netEur)}.`;
  } else if (next && !tour.unlocked[next]) {
    bannerEl.hidden = false;
    bannerEl.textContent = VENUES[next].unlockHint;
  } else {
    bannerEl.hidden = true;
    bannerEl.textContent = '';
  }
}

export function syncIntroCurtain(
  phase: 'wait' | 'play' | 'done',
  subtitle: string,
  ready: boolean,
  pending: boolean,
): void {
  const active = phase !== 'done';
  document.body.toggleAttribute('data-intro', active);
  const curtain = document.getElementById('introCurtain');
  if (!curtain) return;
  curtain.hidden = !active;
  if (!active) return;

  const sub = document.getElementById('introSub');
  if (sub && sub.textContent !== subtitle) sub.textContent = subtitle;

  const btn = document.getElementById('tapMicBtn') as HTMLButtonElement | null;
  if (btn) {
    btn.hidden = phase !== 'wait';
    const label = pending && !ready ? 'Warming up mic\u2026' : 'Tap the mic';
    if (btn.textContent !== label) btn.textContent = label;
  }

  const hint = document.getElementById('introHint');
  if (hint) {
    const text = phase === 'wait'
      ? 'Put headphones on. Click, tap or press any key.'
      : 'Click or press any key to skip';
    if (hint.textContent !== text) hint.textContent = text;
  }
}
