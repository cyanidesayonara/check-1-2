// Gamepad first; keyboard and touch drive the same stick and three buttons.
const PAD = { use: [0], crouch: [1, 5, 7], start: [9], skip: [3] };
const KEY = { use: ['KeyE', 'Space'], crouch: ['ShiftLeft', 'ShiftRight', 'KeyC'], start: ['Enter', 'Escape', 'KeyP'], skip: ['KeyK'] };
export class Input {
  constructor() {
    this.x = this.y = 0; this.down = {}; this.pressed = {}; this.keys = new Set(); this.touchBtn = {}; this.touch = null; this.pad = null; this.blocked = false; this.rumbleOn = true; this.kick = { s: 0, w: 0, until: 0 }; this.sent = 0;
    this.device = matchMedia('(pointer:coarse)').matches ? 'touch' : 'keys';
    addEventListener('keydown', e => { if (/^(Space|Arrow)/.test(e.code) && document.activeElement?.tagName !== 'BUTTON' && document.activeElement?.tagName !== 'INPUT') e.preventDefault(); if (e.repeat) return; this.set('keys'); this.keys.add(e.code); });
    addEventListener('keyup', e => this.keys.delete(e.code)); addEventListener('blur', () => { this.keys.clear(); this.touchBtn = {}; this.touch = null; });
  }
  set(d) { if (d !== this.device) { this.device = d; this.onDevice?.(d); } }
  bindTouch(zone, knob, buttons) {
    const end = e => { if (this.touch?.id === e.pointerId) { this.touch = null; knob.style.translate = ''; } };
    zone.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') return; this.set('touch'); zone.setPointerCapture(e.pointerId); this.touch = { id: e.pointerId, ox: e.clientX, oy: e.clientY, x: 0, y: 0 }; });
    zone.addEventListener('pointermove', e => { const t = this.touch; if (t?.id !== e.pointerId) return; let x = (e.clientX - t.ox) / 46, y = -(e.clientY - t.oy) / 46; const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; } t.x = x; t.y = y; knob.style.translate = `${x * 34}px ${-y * 34}px`; });
    zone.addEventListener('pointerup', end); zone.addEventListener('pointercancel', end);
    for (const b of buttons) { const a = b.dataset.act; b.addEventListener('pointerdown', e => { e.preventDefault(); this.set('touch'); b.setPointerCapture(e.pointerId); this.touchBtn[a] = true; }); for (const t of ['pointerup', 'pointercancel']) b.addEventListener(t, () => { this.touchBtn[a] = false; }); }
  }
  update() {
    let gp = null; try { const all = [...(navigator.getGamepads?.() || [])].filter(p => p?.connected && p.axes.length >= 2); gp = all.find(p => p.mapping === 'standard') || all[0] || null; } catch { this.blocked = true; }
    this.pad = gp; let x = 0, y = 0; const now = {};
    if (gp) { const ax = gp.axes[0], ay = -gp.axes[1], m = Math.hypot(ax, ay); if (m > 0.2) { const k = Math.min(1, (m - 0.2) / 0.72) / m; x = ax * k; y = ay * k; this.set('pad'); } const d = i => gp.buttons[i]?.pressed; if (!x && !y) { x = (d(15) ? 1 : 0) - (d(14) ? 1 : 0); y = (d(12) ? 1 : 0) - (d(13) ? 1 : 0); } for (const a in PAD) if (PAD[a].some(d)) { now[a] = true; this.set('pad'); } }
    const k = (...c) => c.some(q => this.keys.has(q)) ? 1 : 0; const kx = k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft'), ky = k('KeyW', 'ArrowUp') - k('KeyS', 'ArrowDown'); if (kx || ky) { const m = Math.hypot(kx, ky); x = kx / m; y = ky / m; }
    for (const a in KEY) if (KEY[a].some(c => this.keys.has(c)) && !(document.activeElement?.tagName === 'BUTTON' && /use|start/.test(a) && !k('KeyE', 'KeyP', 'Escape'))) now[a] = true;
    if (this.touch) { x = this.touch.x; y = this.touch.y; } for (const a in this.touchBtn) if (this.touchBtn[a]) now[a] = true;
    this.x = x; this.y = y; for (const a in PAD) { if (now[a] && !this.down[a]) this.pressed[a] = true; this.down[a] = !!now[a]; }
  }
  take(a) { const p = this.pressed[a]; this.pressed[a] = false; return !!p; }
  clear() { this.pressed = {}; }
  bump(s, w, ms) { const n = performance.now(); if (n > this.kick.until || s >= this.kick.s) this.kick = { s, w, until: n + ms }; if (this.device === 'touch' && this.rumbleOn) try { navigator.vibrate?.(Math.min(180, ms * Math.max(s, w))); } catch {} }
  rumble(s, w) {
    const n = performance.now(); if (n - this.sent < 70) return; this.sent = n; if (n < this.kick.until) { s = Math.max(s, this.kick.s); w = Math.max(w, this.kick.w); }
    if (!this.rumbleOn || !this.pad || this.device !== 'pad' || s + w < 0.02) return; s = Math.min(1, s); w = Math.min(1, w); const a = this.pad.vibrationActuator;
    try { if (a?.playEffect) a.playEffect('dual-rumble', { startDelay: 0, duration: 130, strongMagnitude: s, weakMagnitude: w })?.catch?.(() => {}); else this.pad.hapticActuators?.[0]?.pulse?.(Math.max(s, w), 130); } catch {}
  }
  get canRumble() { return !!(this.pad?.vibrationActuator || this.pad?.hapticActuators?.length); }
}
