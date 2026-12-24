// Gamepad first, with keyboard and touch feeding the same stick, action buttons and rumble.

import type { InputDevice } from '../ui/hud.ts';

type ActionName = 'use' | 'crouch' | 'start' | 'skip';

const PAD_MAP: Record<ActionName, readonly number[]> = {
  use: [0],
  crouch: [1, 5, 7],
  start: [9],
  skip: [3],
};

const KEY_MAP: Record<ActionName, readonly string[]> = {
  use: ['KeyE', 'Space'],
  crouch: ['ShiftLeft', 'ShiftRight', 'KeyC'],
  start: ['Enter', 'Escape', 'KeyP'],
  skip: ['KeyQ'],
};

/** Analog stick deadzone before movement registers. */
const STICK_DEADZONE = 0.2;
/** Minimum interval between gamepad rumble packets, in milliseconds. */
const RUMBLE_INTERVAL_MS = 70;

export class ControllerInput {
  x = 0;
  y = 0;
  down: Record<ActionName, boolean> = { use: false, crouch: false, start: false, skip: false };
  pressed: Record<ActionName, boolean> = { use: false, crouch: false, start: false, skip: false };
  device: InputDevice;
  pad: Gamepad | null = null;
  blocked = false;
  rumbleOn = true;
  onDeviceChange?: (device: InputDevice) => void;
  /** Gets every keydown first. A key it claims never becomes a game action. */
  claimKey?: (e: KeyboardEvent) => boolean;

  private keys = new Set<string>();
  private keyEdges = new Set<string>();
  private touchButtons: Partial<Record<ActionName, boolean>> = {};
  private touchStick: { id: number; ox: number; oy: number; x: number; y: number } | null = null;
  private kick = { strong: 0, weak: 0, until: 0 };
  private lastRumbleMs = 0;

  constructor() {
    this.device = window.matchMedia('(pointer:coarse)').matches ? 'touch' : 'keys';
    window.addEventListener('keydown', (e) => {
      if (this.claimKey?.(e)) return;
      const tag = document.activeElement?.tagName;
      if (/^(Space|Arrow)/.test(e.code) && tag !== 'BUTTON' && tag !== 'INPUT') e.preventDefault();
      if (e.repeat) return;
      this.setDevice('keys');
      this.keys.add(e.code);
      this.keyEdges.add(e.code);
    });
    window.addEventListener('keyup', (e) => { this.keys.delete(e.code); });
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.keyEdges.clear();
      this.touchButtons = {};
      this.touchStick = null;
    });
  }

  private setDevice(next: InputDevice): void {
    if (next !== this.device) {
      this.device = next;
      this.onDeviceChange?.(next);
    }
  }

  bindTouch(zone: HTMLElement, knob: HTMLElement, buttons: readonly HTMLButtonElement[]): void {
    const endStick = (e: PointerEvent) => {
      if (this.touchStick?.id === e.pointerId) {
        this.touchStick = null;
        knob.style.translate = '';
      }
    };
    zone.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse') return;
      this.setDevice('touch');
      zone.setPointerCapture(e.pointerId);
      this.touchStick = { id: e.pointerId, ox: e.clientX, oy: e.clientY, x: 0, y: 0 };
    });
    zone.addEventListener('pointermove', (e) => {
      const t = this.touchStick;
      if (!t || t.id !== e.pointerId) return;
      let x = (e.clientX - t.ox) / 46;
      let y = -(e.clientY - t.oy) / 46;
      const m = Math.hypot(x, y);
      if (m > 1) { x /= m; y /= m; }
      t.x = x;
      t.y = y;
      knob.style.translate = `${x * 34}px ${-y * 34}px`;
    });
    zone.addEventListener('pointerup', endStick);
    zone.addEventListener('pointercancel', endStick);

    for (const btn of buttons) {
      const act = btn.dataset.act as ActionName | undefined;
      if (!act) continue;
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this.setDevice('touch');
        btn.setPointerCapture(e.pointerId);
        this.touchButtons[act] = true;
      });
      const release = () => { this.touchButtons[act] = false; };
      btn.addEventListener('pointerup', release);
      btn.addEventListener('pointercancel', release);
    }
  }

  poll(): void {
    let gp: Gamepad | null = null;
    try {
      const pads = [...(navigator.getGamepads?.() ?? [])].filter((p): p is Gamepad => Boolean(p?.connected && p.axes.length >= 2));
      gp = pads.find((p) => p.mapping === 'standard') ?? pads[0] ?? null;
    } catch {
      this.blocked = true;
    }
    this.pad = gp;

    let x = 0;
    let y = 0;
    const actions: readonly ActionName[] = ['use', 'crouch', 'start', 'skip'];
    const now: Record<ActionName, boolean> = { use: false, crouch: false, start: false, skip: false };

    if (gp) {
      const ax = gp.axes[0] ?? 0;
      const ay = -(gp.axes[1] ?? 0);
      const m = Math.hypot(ax, ay);
      if (m > STICK_DEADZONE) {
        const gain = Math.min(1, (m - STICK_DEADZONE) / (1 - STICK_DEADZONE - 0.08)) / m;
        x = ax * gain;
        y = ay * gain;
        this.setDevice('pad');
      }
      const btn = (idx: number) => Boolean(gp!.buttons[idx]?.pressed);
      if (x === 0 && y === 0) {
        x = (btn(15) ? 1 : 0) - (btn(14) ? 1 : 0);
        y = (btn(12) ? 1 : 0) - (btn(13) ? 1 : 0);
      }
      for (const act of actions) {
        if (PAD_MAP[act].some(btn)) {
          now[act] = true;
          this.setDevice('pad');
        }
      }
    }

    const has = (...codes: string[]) => codes.some((c) => this.keys.has(c));
    const kx = (has('KeyD', 'ArrowRight') ? 1 : 0) - (has('KeyA', 'ArrowLeft') ? 1 : 0);
    const ky = (has('KeyW', 'ArrowUp') ? 1 : 0) - (has('KeyS', 'ArrowDown') ? 1 : 0);
    if (kx !== 0 || ky !== 0) {
      const m = Math.hypot(kx, ky);
      x = kx / m;
      y = ky / m;
    }
    const onButton = document.activeElement?.tagName === 'BUTTON';
    for (const act of actions) {
      const suppressUiKey = onButton && (act === 'use' || act === 'start') && !has('KeyE', 'KeyP', 'Escape');
      if (!suppressUiKey && KEY_MAP[act].some((c) => this.keys.has(c))) now[act] = true;
    }

    if (this.touchStick) { x = this.touchStick.x; y = this.touchStick.y; }
    for (const act of actions) {
      if (this.touchButtons[act]) now[act] = true;
    }

    this.x = x;
    this.y = y;
    for (const act of actions) {
      if (now[act] && !this.down[act]) this.pressed[act] = true;
      this.down[act] = now[act];
    }
  }

  take(act: ActionName): boolean {
    const val = this.pressed[act];
    this.pressed[act] = false;
    return val;
  }

  takeKey(code: string): boolean {
    if (!this.keyEdges.has(code)) return false;
    this.keyEdges.delete(code);
    return true;
  }

  clear(): void {
    this.pressed = { use: false, crouch: false, start: false, skip: false };
    this.keyEdges.clear();
  }

  bump(strong: number, weak: number, ms: number): void {
    const now = performance.now();
    if (now > this.kick.until || strong >= this.kick.strong) {
      this.kick = { strong, weak, until: now + ms };
    }
    if (this.device === 'touch' && this.rumbleOn) {
      try { navigator.vibrate?.(Math.min(180, ms * Math.max(strong, weak))); } catch { /* unsupported */ }
    }
  }

  rumble(strong: number, weak: number): void {
    const now = performance.now();
    if (now - this.lastRumbleMs < RUMBLE_INTERVAL_MS) return;
    this.lastRumbleMs = now;
    if (now < this.kick.until) {
      strong = Math.max(strong, this.kick.strong);
      weak = Math.max(weak, this.kick.weak);
    }
    if (!this.rumbleOn || !this.pad || this.device !== 'pad' || strong + weak < 0.02) return;
    const actuator = (this.pad as Gamepad & { vibrationActuator?: { playEffect?: (type: string, opts: object) => Promise<void> } }).vibrationActuator;
    try {
      void actuator?.playEffect?.('dual-rumble', {
        startDelay: 0,
        duration: 130,
        strongMagnitude: Math.min(1, strong),
        weakMagnitude: Math.min(1, weak),
      });
    } catch { /* unsupported */ }
  }

  get canRumble(): boolean {
    const pad = this.pad as (Gamepad & { vibrationActuator?: unknown }) | null;
    return Boolean(pad?.vibrationActuator);
  }
}
