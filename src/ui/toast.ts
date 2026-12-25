// Short messages that pop up over the stage and fade. Each finds a spot where it can be read.

export interface ToastLook { bad?: boolean; boo?: boolean }

/** How long a message stays, a little longer than its animation in styles.css. */
const STAY_MS = 1650;
/** Clear of the meters at the top and of the desk and the tip at the bottom, in pixels. */
const TOP_PX = 76;
const BOTTOM_PX = 120;
const EDGE_PX = 8;

const clamp = (v: number, low: number, high: number) => Math.max(low, Math.min(high, v));

/** `at` is the middle of its bottom edge. */
export function showToast(floats: HTMLElement, prompt: HTMLElement, text: string, at: { x: number; y: number }, look: ToastLook): void {
  for (const old of [...floats.children]) if (old.textContent === text) old.remove();
  const chip = document.createElement('div');
  chip.className = `toast${look.bad ? ' bad' : ''}${look.boo ? ' boo' : ''}`;
  chip.textContent = text;
  floats.append(chip);
  const half = chip.offsetWidth / 2;
  const height = chip.offsetHeight;
  const left = clamp(at.x, half + EDGE_PX, Math.max(half + EDGE_PX, window.innerWidth - half - EDGE_PX));
  let top = clamp(at.y, TOP_PX, window.innerHeight - BOTTOM_PX);

  // The answer to a check comes up right where the question is. It goes under it, and stacks downward from there.
  const box = prompt.getBoundingClientRect();
  const underPrompt = box.width > 0 && left + half > box.left && left - half < box.right && top > box.top && top - height < box.bottom;
  if (underPrompt) top = box.bottom + EDGE_PX + height;
  const away = underPrompt ? height : -height;
  // Newest first: each one still showing where this would go moves it a line along.
  for (const o of ([...floats.children] as HTMLElement[]).reverse()) {
    if (o !== chip && Math.abs(o.offsetLeft - left) < half + o.offsetWidth / 2 && Math.abs(o.offsetTop - top) < height) top = o.offsetTop + away;
  }
  chip.style.left = `${left}px`;
  chip.style.top = `${top}px`;
  window.setTimeout(() => chip.remove(), STAY_MS);
}
