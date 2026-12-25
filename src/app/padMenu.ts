// Lets the stick, the D-pad and the A button work every menu, so a controller never needs a mouse.

/** How much a sideways miss counts against a button when looking for the next one along. */
const OFF_AXIS = 2.5;

export type Dir = readonly [number, number];

export interface Spot { x: number; y: number }

/** The nearest spot in that direction, or -1. Pure, so a test can hold it. */
export function nextSpot(from: Spot, spots: readonly Spot[], [dx, dy]: Dir): number {
  let best = -1;
  let bestCost = Infinity;
  spots.forEach((s, i) => {
    const along = (s.x - from.x) * dx + (s.y - from.y) * dy;
    if (along <= 4) return;
    const across = Math.abs((s.x - from.x) * dy) + Math.abs((s.y - from.y) * dx);
    // Sideways stays in its row. Up and down may reach over, or the ends of a short row would be dead ends.
    if (dx !== 0 && across > along) return;
    const cost = along + across * OFF_AXIS;
    if (cost < bestCost) { bestCost = cost; best = i; }
  });
  return best;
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
