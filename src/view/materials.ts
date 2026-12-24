// Shared materials, procedural cellar textures and band logo painters for the 3D club.

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { BandIdentity, MarkName } from '../sim/roster.ts';

export const DISPLAY_FONT = '"New Rocker", Impact, serif';
export const HAND_FONT = '"Permanent Marker", "Comic Sans MS", cursive';

export const std = (color: number, roughness = 0.8, extra: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness, ...extra });

export const M = {
  black: std(0x17161a, 0.75),
  tolex: std(0x24222a, 0.92),
  metal: std(0x9a9aa2, 0.35, { metalness: 0.8 }),
  chrome: std(0xd8d8e0, 0.2, { metalness: 0.95 }),
  brass: std(0xd9a93b, 0.24, { metalness: 0.9 }),
  wood: std(0x6b3a22, 0.6),
  white: std(0xf0ebde, 0.7),
  red: std(0xc92a24, 0.45),
  cloth: std(0x2e2836, 1),
  tape: std(0xf2ecdc, 0.9),
} as const;

/** Boxes thinner than this keep square edges: nobody can see the difference and it is 25 times the triangles. */
const ROUND_FROM = 0.05;

export function box(w: number, h: number, d: number, mat: THREE.Material, x = 0, y = 0, z = 0, cast = true): THREE.Mesh {
  const thin = Math.min(w, h, d);
  const geo = thin >= ROUND_FROM && Math.max(w, h, d) < 4
    ? new RoundedBoxGeometry(w, h, d, Math.max(w, h, d) > 0.6 ? 2 : 1, Math.min(0.035, thin * 0.2))
    : new THREE.BoxGeometry(w, h, d);
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = cast;
  m.receiveShadow = true;
  return m;
}

export function cyl(r1: number, r2: number, h: number, mat: THREE.Material, x = 0, y = 0, z = 0, segs = Math.max(r1, r2) < 0.03 ? 8 : 18): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, segs), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

export function makeTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  draw(ctx, w, h);
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export function labelMesh(
  text: string,
  w: number,
  h: number,
  opts: { bg?: string; fg?: string; font?: string; basic?: boolean; px?: number } = {},
): THREE.Mesh {
  const { bg = '#f2ecdc', fg = '#1a181d', font = HAND_FONT, basic = false, px = 200 } = opts;
  const map = makeTexture(Math.max(16, Math.round(w * px)), Math.max(16, Math.round(h * px)), (g, W, H) => {
    if (bg) { g.fillStyle = bg; g.fillRect(0, 0, W, H); }
    g.fillStyle = fg;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    let size = H * 0.72;
    g.font = `${size}px ${font}`;
    const measured = g.measureText(text).width || 1;
    size *= Math.min(1, (W * 0.9) / measured);
    g.font = `${size}px ${font}`;
    g.fillText(text, W / 2, H * 0.54);
  });
  const mat = basic
    ? new THREE.MeshBasicMaterial({ map, transparent: !bg })
    : new THREE.MeshStandardMaterial({ map, roughness: 0.9, transparent: !bg });
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
}

export const SOFT_GLOW = makeTexture(128, 128, (g) => {
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,255,255,1)');
  r.addColorStop(0.32, 'rgba(255,255,255,0.42)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
});

export const HAZE_TEX = makeTexture(256, 128, (g) => {
  const r = g.createRadialGradient(128, 64, 6, 128, 64, 120);
  r.addColorStop(0, 'rgba(255,255,255,0.85)');
  r.addColorStop(0.48, 'rgba(255,255,255,0.32)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 256, 128);
});

export const BEAM_TEX = makeTexture(64, 256, (g, w, h) => {
  const im = g.createImageData(w, h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const k = y / h;
      const streak = 0.8 + 0.2 * Math.sin(x * 0.55 + Math.sin(y * 0.05) * 2);
      const alpha = (1 - k) ** 1.35 * 255 * streak;
      const i = (y * w + x) * 4;
      im.data[i] = 255;
      im.data[i + 1] = 255;
      im.data[i + 2] = 255;
      im.data[i + 3] = alpha;
    }
  }
  g.putImageData(im, 0, 0);
});

export function glowSprite(color: number, size: number, opacity = 1, tex = SOFT_GLOW): THREE.Sprite {
  const mat = new THREE.SpriteMaterial({
    map: tex,
    color,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    transparent: true,
    opacity,
  });
  const s = new THREE.Sprite(mat);
  s.scale.setScalar(size);
  return s;
}

// ---------- Vector logo marks for all 17 band names ----------
type CutFn = (fn: () => void) => void;
const O = (g: CanvasRenderingContext2D, x: number, y: number, r: number) => { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); };
const E = (g: CanvasRenderingContext2D, x: number, y: number, a: number, b: number, rot = 0) => { g.beginPath(); g.ellipse(x, y, a, b, rot, 0, Math.PI * 2); g.fill(); };
const P = (g: CanvasRenderingContext2D, ...pts: number[]) => {
  g.beginPath();
  for (let i = 0; i < pts.length; i += 2) g.lineTo(pts[i] ?? 0, pts[i + 1] ?? 0);
  g.closePath();
  g.fill();
};
const L = (g: CanvasRenderingContext2D, width: number, ...pts: number[]) => {
  g.lineWidth = width;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.beginPath();
  for (let i = 0; i < pts.length; i += 2) g.lineTo(pts[i] ?? 0, pts[i + 1] ?? 0);
  g.stroke();
};

const MARKS: Record<MarkName, (g: CanvasRenderingContext2D, cut: CutFn) => void> = {
  forklift: (g, cut) => { g.fillRect(42, 42, 44, 32); g.fillRect(46, 14, 5, 30); g.fillRect(78, 14, 5, 30); g.fillRect(43, 12, 43, 5); g.fillRect(32, 8, 6, 70); g.fillRect(2, 70, 32, 6); O(g, 52, 78, 11); O(g, 78, 78, 11); cut(() => { O(g, 52, 78, 4); O(g, 78, 78, 4); }); },
  goose: (g, cut) => { E(g, 58, 70, 34, 18, -0.15); L(g, 13, 32, 64, 28, 40, 34, 22); O(g, 35, 20, 10); P(g, 28, 14, 6, 22, 28, 26); L(g, 4, 52, 84, 50, 98); L(g, 4, 66, 84, 66, 98); g.fillRect(20, 4, 30, 7); g.fillRect(27, -8, 16, 14); cut(() => O(g, 33, 18, 2.5)); },
  crumpet: (g, cut) => { E(g, 50, 60, 42, 26); P(g, 18, 34, 10, 6, 34, 28); P(g, 82, 34, 90, 6, 66, 28); cut(() => { for (const [x, y] of [[30, 54], [46, 48], [62, 52], [74, 60], [38, 66], [54, 64], [66, 72], [24, 64]] as const) O(g, x, y, 3.6); }); },
  goblin: (g, cut) => { E(g, 50, 52, 26, 30); P(g, 28, 44, -4, 26, 28, 62); P(g, 72, 44, 104, 26, 72, 62); cut(() => { P(g, 32, 42, 48, 50, 34, 54); P(g, 68, 42, 52, 50, 66, 54); g.font = '700 30px Archivo, sans-serif'; g.textAlign = 'center'; g.fillText('%', 50, 80); }); },
  thermometer: (g, cut) => { L(g, 24, 50, 16, 50, 68); O(g, 50, 80, 18); cut(() => { L(g, 12, 50, 16, 50, 68); O(g, 50, 80, 11); }); L(g, 6, 50, 52, 50, 74); O(g, 50, 80, 7); for (const y of [20, 34, 48]) L(g, 4, 70, y, 82, y); },
  fish: (g, cut) => { E(g, 44, 50, 38, 20); P(g, 72, 50, 100, 26, 92, 50, 100, 74); P(g, 36, 34, 54, 16, 62, 36); cut(() => { O(g, 20, 45, 4); L(g, 3, 34, 38, 38, 50, 34, 62); for (const x of [50, 62]) L(g, 2.5, x, 42, x + 4, 50, x, 58); }); },
  invoice: (g, cut) => { P(g, 20, 4, 66, 4, 82, 20, 82, 98, 20, 98); cut(() => { for (const y of [58, 70]) L(g, 4, 32, y, 70, y); L(g, 6, 52, 86, 70, 86); E(g, 48, 34, 14, 12); }); g.fillRect(45, 22, 6, 24); },
  moth: (g, cut) => { E(g, 26, 40, 28, 20, 0.5); E(g, 74, 40, 28, 20, -0.5); E(g, 32, 70, 18, 13, -0.5); E(g, 68, 70, 18, 13, 0.5); E(g, 50, 54, 7, 28); L(g, 3, 48, 28, 36, 8); L(g, 3, 52, 28, 64, 8); cut(() => { O(g, 24, 38, 6); O(g, 76, 38, 6); P(g, 46, 44, 54, 44, 52, 50, 55, 66, 50, 72, 45, 66, 48, 50); }); },
  colander: (g, cut) => { g.beginPath(); g.arc(50, 44, 40, 0, Math.PI); g.fill(); g.fillRect(2, 38, 96, 8); g.fillRect(36, 82, 28, 8); cut(() => { for (const [x, y] of [[26, 54], [38, 54], [50, 54], [62, 54], [74, 54], [32, 65], [44, 65], [56, 65], [68, 65], [44, 75], [56, 75]] as const) O(g, x, y, 3); }); O(g, 50, 18, 12); cut(() => O(g, 56, 14, 11)); },
  eclipse: (g, cut) => { for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; L(g, 5, 50 + Math.cos(a) * 38, 50 + Math.sin(a) * 38, 50 + Math.cos(a) * 49, 50 + Math.sin(a) * 49); } O(g, 50, 50, 33); cut(() => L(g, 25, 28, 62, 72, 38)); L(g, 15, 30, 61, 70, 39); },
  tooth: (g, cut) => { P(g, 18, 16, 34, 8, 50, 16, 66, 8, 82, 16, 86, 40, 74, 62, 70, 96, 60, 94, 54, 66, 46, 66, 40, 94, 30, 96, 26, 62, 14, 40); cut(() => { for (const [x, y] of [[28, 28], [72, 28], [28, 46], [72, 46], [50, 34]] as const) O(g, x, y, 4); }); },
  parking: (g, cut) => { g.fillRect(14, 36, 72, 62); P(g, 50, -14, 22, 34, 78, 34); g.fillRect(6, 30, 88, 7); cut(() => { g.font = '700 58px Archivo, sans-serif'; g.textAlign = 'center'; g.fillText('P', 50, 88); O(g, 48, 12, 3); O(g, 56, 24, 2.5); }); },
  cardigan: (g, cut) => { P(g, 26, 10, 74, 10, 100, 34, 92, 78, 78, 74, 78, 96, 22, 96, 22, 74, 8, 78, 0, 34); P(g, 32, 12, 26, -12, 44, 8); P(g, 68, 12, 74, -12, 56, 8); cut(() => { P(g, 38, 8, 62, 8, 50, 44); L(g, 3, 50, 44, 50, 96); for (const y of [54, 68, 82]) O(g, 58, y, 3); }); },
  turnip: (g, cut) => { E(g, 50, 56, 32, 27); P(g, 38, 78, 62, 78, 50, 104); L(g, 7, 50, 32, 50, 4); L(g, 7, 46, 32, 28, 8); L(g, 7, 54, 32, 72, 8); cut(() => P(g, 56, 36, 38, 60, 49, 60, 44, 78, 63, 53, 52, 53)); },
  bolt: (g, cut) => { O(g, 50, 40, 26); O(g, 50, 10, 13); g.fillRect(28, 58, 44, 10); P(g, 58, 60, 36, 84, 48, 84, 40, 108, 68, 78, 55, 78); cut(() => { g.lineWidth = 4; for (const x of [39, 61]) { g.beginPath(); g.arc(x, 42, 8, 0, Math.PI * 2); g.stroke(); } L(g, 4, 47, 42, 53, 42); }); },
  doorknob: (g, cut) => { g.fillRect(26, -6, 48, 112); cut(() => { O(g, 50, 84, 6); g.fillRect(47, 84, 6, 15); }); cut(() => O(g, 50, 40, 36)); O(g, 50, 40, 32); cut(() => { for (const [x, y, r] of [[40, 26, 5], [58, 22, 3.5], [66, 38, 5], [48, 42, 4], [34, 46, 4], [56, 58, 5], [42, 60, 3], [28, 34, 3]] as const) O(g, x, y, r); }); },
  cathedral: (g, cut) => { g.fillRect(12, 40, 76, 50); P(g, 6, 42, 24, -4, 42, 42); P(g, 58, 42, 76, -4, 94, 42); cut(() => { g.beginPath(); g.arc(50, 70, 12, Math.PI, 0); g.fill(); g.fillRect(38, 70, 24, 22); O(g, 50, 50, 5); }); for (const [x, y] of [[20, 100], [50, 98], [80, 102]] as const) O(g, x, y, 4); },
};

function drawMark(g: CanvasRenderingContext2D, name: MarkName, x: number, y: number, size: number, fg: string, bg: string): void {
  g.save();
  g.translate(x, y);
  g.scale(size / 100, size / 100);
  const set = (c: string) => { g.fillStyle = c; g.strokeStyle = c; };
  set(fg);
  MARKS[name](g, (fn) => { set(bg); fn(); set(fg); });
  g.restore();
}

function fitWord(g: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, maxW: number, font: string): number {
  g.font = `${size}px ${font}`;
  const w = g.measureText(text).width || 1;
  g.font = `${size * Math.min(1, maxW / w)}px ${font}`;
  g.fillText(text, x, y);
  return Math.min(w, maxW);
}

export function paintBanner(g: CanvasRenderingContext2D, w: number, h: number, band: BandIdentity): void {
  const bg = '#0e0b12';
  const font = band.hand ? HAND_FONT : DISPLAY_FONT;
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#ffffff';
  g.textAlign = 'left';
  const firstW = fitWord(g, band.words[0], 86, 178, 156, 640, font);
  g.textAlign = 'right';
  fitWord(g, band.words[1], w - 68, 336, 156, 720, font);
  drawMark(g, band.mark, Math.max(86 + firstW + 58, 620), 40, 134, '#ffffff', bg);
}

export function paintDrumhead(g: CanvasRenderingContext2D, w: number, h: number, band: BandIdentity): void {
  const bg = '#efe8d8';
  const fg = '#1a181d';
  const font = band.hand ? HAND_FONT : DISPLAY_FONT;
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);
  drawMark(g, band.mark, w / 2 - 34, 24, 68, fg, bg);
  g.fillStyle = fg;
  g.textAlign = 'center';
  fitWord(g, band.words[0], w / 2, 152, 58, 200, font);
  fitWord(g, band.words[1], w / 2, 206, 58, 176, font);
}
