// Painted surfaces for the rooms: planks, bricks, cloth and posters, with matching bump maps.

import * as THREE from 'three';
import { DISPLAY_FONT, HAND_FONT, makeTexture } from './materials.ts';

type Ctx = CanvasRenderingContext2D;

/** Fixed scatter in 0..1, so every wall looks the same on every visit. */
const speck = (i: number, salt: number): number => {
  const v = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

/** A phone screen is too small to show mortar catching the light, and it costs a tenth of the frame. */
const RELIEF = window.innerWidth >= 820;

export interface Surface { map: THREE.CanvasTexture; bumpMap?: THREE.CanvasTexture }

function tile(map: THREE.CanvasTexture, bumpMap: THREE.CanvasTexture, rx: number, ry: number): Surface {
  bumpMap.colorSpace = THREE.NoColorSpace;
  for (const t of [map, bumpMap]) {
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(rx, ry);
    t.anisotropy = 8;
  }
  return RELIEF ? { map, bumpMap } : { map };
}

function grime(g: Ctx, w: number, h: number, count: number, salt: number, alpha: number): void {
  for (let i = 0; i < count; i++) {
    const [x, y, r] = [speck(i, salt) * w, speck(i, salt + 1) * h, 14 + speck(i, salt + 2) * 70];
    const spot = g.createRadialGradient(x, y, 0, x, y, r);
    spot.addColorStop(0, `rgba(0,0,0,${alpha * speck(i, salt + 3)})`);
    spot.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = spot;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
}

const PLANKS = 10;

export function plankSurface(): Surface {
  const [W, H] = [1024, 1024];
  const step = H / PLANKS;
  const map = makeTexture(W, H, (g) => {
    for (let i = 0; i < PLANKS; i++) {
      const joint = speck(i, 1) * W;
      for (const [x, w, salt] of [[0, joint, 2], [joint, W - joint, 3]] as const) {
        const v = 58 + speck(i, salt) * 34;
        g.fillStyle = `rgb(${v * 1.18},${v * 0.86},${v * 0.66})`;
        g.fillRect(x, i * step, w, step);
      }
      // Grain follows the board.
      for (let k = 0; k < 26; k++) {
        const y = i * step + speck(k + i * 40, 4) * step;
        g.strokeStyle = speck(k, i + 5) > 0.5 ? 'rgba(0,0,0,0.2)' : 'rgba(255,214,170,0.07)';
        g.lineWidth = 1 + speck(k, 6) * 1.6;
        g.beginPath();
        g.moveTo(0, y);
        g.bezierCurveTo(W * 0.3, y + (speck(k, 7) - 0.5) * 12, W * 0.6, y - (speck(k, 8) - 0.5) * 12, W, y);
        g.stroke();
      }
      g.fillStyle = 'rgba(0,0,0,0.75)';
      g.fillRect(0, i * step - 1.5, W, 3);
      g.fillRect(joint - 1.5, i * step, 3, step);
      g.fillStyle = 'rgba(0,0,0,0.6)';
      for (const dx of [-14, 14]) for (const dy of [0.25, 0.75]) { g.beginPath(); g.arc(joint + dx, (i + dy) * step, 2.6, 0, 7); g.fill(); }
    }
    // Scuffs from years of flight cases.
    for (let i = 0; i < 46; i++) {
      g.strokeStyle = `rgba(230,205,180,${0.04 + speck(i, 12) * 0.09})`;
      g.lineWidth = 1 + speck(i, 13) * 2.5;
      const [x, y, a] = [speck(i, 14) * W, speck(i, 15) * H, speck(i, 16) * 6.3];
      const len = 20 + speck(i, 17) * 110;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len * 0.5); g.stroke();
    }
    grime(g, W, H, 40, 20, 0.45);
  });
  const bump = makeTexture(512, 512, (g) => {
    g.fillStyle = '#b0b0b0';
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < PLANKS; i++) {
      g.fillStyle = '#1c1c1c';
      g.fillRect(0, (i * 512) / PLANKS - 1.5, 512, 3);
      g.fillRect(speck(i, 1) * 512 - 1, (i * 512) / PLANKS, 2, 512 / PLANKS);
    }
  });
  return tile(map, bump, 3, 1.4);
}

export function brickSurface(): Surface {
  const [W, H, ROWS, COLS] = [1024, 1024, 24, 9];
  const [bw, bh] = [W / COLS, H / ROWS];
  const lay = (g: Ctx, paint: (i: number) => string, gap: number) => {
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c <= COLS; c++) {
        g.fillStyle = paint(r * 31 + (c % COLS) * 7);
        g.beginPath();
        g.roundRect((c - (r % 2) * 0.5) * bw + gap, r * bh + gap, bw - gap * 2, bh - gap * 2, 4);
        g.fill();
      }
    }
  };
  const map = makeTexture(W, H, (g) => {
    g.fillStyle = '#2a2325';
    g.fillRect(0, 0, W, H);
    lay(g, (i) => {
      const [v, soot] = [speck(i, 1), speck(i, 2) > 0.86 ? 0.5 : 1];
      return `rgb(${(104 + v * 44) * soot},${(54 + v * 24) * soot},${(44 + v * 20) * soot})`;
    }, 2.5);
    for (let i = 0; i < 2600; i++) {
      g.fillStyle = speck(i, 5) > 0.5 ? 'rgba(0,0,0,0.22)' : 'rgba(255,220,200,0.07)';
      g.fillRect(speck(i, 6) * W, speck(i, 7) * H, 1 + speck(i, 8) * 3, 1 + speck(i, 9) * 2);
    }
    grime(g, W, H, 34, 30, 0.6);
    // The cellar is called damp for a reason.
    for (let i = 0; i < 9; i++) {
      const x = speck(i, 40) * W;
      const run = g.createLinearGradient(0, 0, 0, H * (0.4 + speck(i, 41) * 0.5));
      run.addColorStop(0, 'rgba(8,14,12,0.42)');
      run.addColorStop(1, 'rgba(8,14,12,0)');
      g.fillStyle = run;
      g.fillRect(x, 0, 10 + speck(i, 42) * 36, H);
    }
  });
  const bump = makeTexture(W, H, (g) => {
    g.fillStyle = '#202020';
    g.fillRect(0, 0, W, H);
    lay(g, (i) => { const v = 150 + speck(i, 3) * 90; return `rgb(${v},${v},${v})`; }, 3.5);
  });
  return tile(map, bump, 3.4, 1.25);
}

/** Folds for a hanging cloth, drawn over whatever is printed on it. */
export function drawFolds(g: Ctx, w: number, h: number, folds: number, depth: number): void {
  const step = w / 256;
  for (let i = 0; i < 256; i++) {
    const u = (i / 256) * folds * Math.PI * 2;
    const v = Math.sin(u + Math.sin(u * 0.37) * 1.4) * 0.5 + Math.sin(u * 2.3) * 0.18;
    g.fillStyle = v > 0 ? `rgba(255,255,255,${v * depth * 0.45})` : `rgba(0,0,0,${-v * depth})`;
    g.fillRect(i * step, 0, step + 0.6, h);
  }
  const fall = g.createLinearGradient(0, 0, 0, h);
  fall.addColorStop(0, `rgba(0,0,0,${depth * 0.5})`);
  fall.addColorStop(0.22, 'rgba(0,0,0,0)');
  fall.addColorStop(0.85, 'rgba(0,0,0,0)');
  fall.addColorStop(1, `rgba(0,0,0,${depth * 0.6})`);
  g.fillStyle = fall;
  g.fillRect(0, 0, w, h);
}

/** Last month's gigs, half torn off the wall. Bands and venues are made up. */
const GIGS = [
  ['Lukewarm Fury', 'one night only', '#e3a02a', '#1a151b'],
  ['Badger Invoice', 'payable in 30 days', '#c8442c', '#f4ecd8'],
  ['Goose Tribunal', 'all rise', '#e9e0cb', '#241d26'],
  ['Unholy Crumpet', 'with butter', '#3f6f78', '#f4ecd8'],
] as const;

export function posterTexture(idx: number): THREE.CanvasTexture {
  const [name, sub, paper, ink] = GIGS[idx % GIGS.length]!;
  return makeTexture(256, 360, (g, w, h) => {
    g.fillStyle = paper;
    g.fillRect(0, 0, w, h);
    g.fillStyle = ink;
    g.textAlign = 'center';
    name.split(' ').forEach((word, i) => {
      let size = 84;
      g.font = `${size}px ${DISPLAY_FONT}`;
      size *= Math.min(1, (w * 0.86) / g.measureText(word).width);
      g.font = `${size}px ${DISPLAY_FONT}`;
      g.fillText(word, w / 2, 96 + i * 78);
    });
    g.fillRect(24, 210, w - 48, 5);
    g.font = `26px ${HAND_FONT}`;
    g.fillText(sub, w / 2, 252, w - 40);
    g.beginPath(); g.arc(w / 2, 304, 26, 0, 7); g.fill();
    grime(g, w, h, 12, 50 + idx, 0.35);
    g.fillStyle = 'rgba(255,255,255,0.08)';
    g.fillRect(0, h * 0.5, w, 2);
  });
}
