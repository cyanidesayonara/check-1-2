// Lets the stick, the D-pad and the A button work every menu, so a controller never needs a mouse.

/** How much a miss in height counts against a button when looking sideways for the next one. */
const OFF_AXIS = 2.5;
/** Buttons whose middles are this close in height, in pixels, stand in one row. */
const ROW_PX = 14;

export type Dir = readonly [number, number];

export interface Spot { x: number; y: number }

/**
 * The nearest spot in that direction, or -1. Pure, so a test can hold it.
 * Sideways stays in its row. Up and down goes to the very next row, whatever stands in it, so no row is ever jumped over.
 */
export function nextSpot(from: Spot, spots: readonly Spot[], [dx, dy]: Dir): number {
  const ahead = spots.map((s, i) => ({
    i,
    along: (s.x - from.x) * dx + (s.y - from.y) * dy,
    across: Math.abs((s.x - from.x) * dy) + Math.abs((s.y - from.y) * dx),
  })).filter((s) => s.along > 4 && (dx === 0 || s.across <= s.along));
  if (dx !== 0) return ahead.sort((a, b) => a.along + a.across * OFF_AXIS - (b.along + b.across * OFF_AXIS))[0]?.i ?? -1;
  const row = Math.min(...ahead.map((s) => s.along)) + ROW_PX;
  return ahead.filter((s) => s.along <= row).sort((a, b) => a.across - b.across)[0]?.i ?? -1;
}

const middle = (b: Element): Spot => {
  const r = b.getBoundingClientRect();
  return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
};

function buttonsIn(sheet: HTMLElement): HTMLButtonElement[] {
  return [...sheet.querySelectorAll('button')].filter((b) => !b.disabled && b.getClientRects().length > 0);
}

/** Moves the focus one button that way. The first push lands on the sheet's main button. */
export function moveFocus(sheet: HTMLElement, dir: Dir): void {
  const buttons = buttonsIn(sheet);
  const now = buttons.indexOf(document.activeElement as HTMLButtonElement);
  const next = now < 0
    ? buttons.find((b) => b.classList.contains('main')) ?? buttons[0]
    : buttons[nextSpot(middle(buttons[now]!), buttons.map(middle), dir)];
  next?.focus();
  next?.scrollIntoView({ block: 'nearest' });
}

/** Presses whatever has the focus in this sheet. False means nothing had it. */
export function pressFocused(sheet: HTMLElement): boolean {
  const b = document.activeElement;
  if (!(b instanceof HTMLButtonElement) || !sheet.contains(b)) return false;
  b.click();
  return true;
}
