// Amps with speakers behind the cloth, and the keys of a keyboard.

import * as THREE from 'three';
import { contactShadow } from './body.ts';
import { box, cyl, DISPLAY_FONT, labelMesh, M, makeTexture, SOFT_GLOW, std } from './materials.ts';
import { FINE } from './surface.ts';

const KNOBS = ['MUD', 'HONK', 'HISS', 'MORE', 'SHAME', 'WHY'] as const;
/** Dots down the front of a cabinet, and to one thread of its cloth. */
const [CLOTH_DOTS, THREAD] = FINE ? [512, 4] : [256, 2];

/** Woven cloth with four speakers behind it: seen through it as rounds that are a little darker, with a lighter cap. wide is the width for a height of 1. */
function frontCloth(hex: string, wide: number): THREE.CanvasTexture {
  return makeTexture(Math.round(CLOTH_DOTS * wide), CLOTH_DOTS, (q, w, h) => {
    q.fillStyle = hex;
    q.fillRect(0, 0, w, h);
    const r = Math.min(w, h) * 0.225;
    for (const x of [0.26, 0.74]) {
      for (const y of [0.26, 0.74]) {
        const g = q.createRadialGradient(w * x, h * y, 0, w * x, h * y, r);
        for (const [at, dark] of [[0, 0.12], [0.24, 0.2], [0.27, 0.5], [0.8, 0.34], [0.86, 0.14], [0.93, 0.42], [1, 0]] as const) g.addColorStop(at, `rgba(0,0,0,${dark})`);
        q.fillStyle = g;
        q.fillRect(0, 0, w, h);
      }
    }
    for (let y = 0; y * THREAD < h; y++) {
      for (let x = 0; x * THREAD < w; x++) {
        q.fillStyle = (x + y) % 2 ? 'rgba(255,240,215,0.15)' : 'rgba(0,0,0,0.3)';
        q.fillRect(x * THREAD, y * THREAD, THREAD * 0.75, THREAD * 0.75);
      }
    }
    // The frame stands in front of the cloth and shades its top edge.
    const lid = q.createLinearGradient(0, 0, 0, h * 0.1);
    lid.addColorStop(0, 'rgba(0,0,0,0.6)');
    lid.addColorStop(1, 'rgba(0,0,0,0)');
    q.fillStyle = lid;
    q.fillRect(0, 0, w, h * 0.1);
  });
}

/** A head on a cabinet: chrome corners, piping round the grille, a handle and a proper control plate. */
export function buildAmpBox(w: number, h: number, d: number, title: string, clothHex: string): { group: THREE.Group; ledPos: [number, number, number]; top: number } {
  const g = new THREE.Group();
  const headH = h * 0.26;
  const cabH = h - headH - 0.015;
  const cabY = 0.05 + cabH / 2;
  const headY = 0.05 + h - headH / 2;
  const front = d / 2;
  g.add(box(w, cabH, d, M.tolex, 0, cabY, 0), box(w * 0.96, headH, d * 0.82, M.tolex, 0, headY, d * 0.06));
  const [gw, gh] = [w * 0.87, cabH * 0.84];
  const grille = new THREE.Mesh(new THREE.PlaneGeometry(gw, gh), new THREE.MeshStandardMaterial({ map: frontCloth(clothHex, gw / gh), roughness: 1 }));
  grille.position.set(0, cabY, front + 0.004);
  g.add(grille);
  const piping = std(0xd8c9a0, 0.5);
  for (const s of [-1, 1]) {
    g.add(box(gw + 0.03, 0.016, 0.018, piping, 0, cabY + (s * gh) / 2, front + 0.006, false), box(0.016, gh, 0.018, piping, (s * gw) / 2, cabY, front + 0.006, false));
    for (const v of [-1, 1]) g.add(box(0.085, 0.085, 0.085, M.chrome, s * (w / 2 - 0.034), cabY + v * (cabH / 2 - 0.034), front - 0.034));
    g.add(cyl(0.035, 0.035, 0.05, M.black, s * w * 0.38, 0.025, d * 0.3, 12), box(0.05, 0.03, 0.05, M.chrome, s * 0.13, headY + headH / 2 + 0.01, d * 0.06));
  }
  g.add(box(0.26, 0.025, 0.045, M.black, 0, headY + headH / 2 + 0.03, d * 0.06));
  const face = d * 0.06 + d * 0.41;
  g.add(box(w * 0.9, headH * 0.42, 0.02, std(0xc9a14e, 0.3, { metalness: 0.75 }), 0, headY - headH * 0.17, face + 0.006, false));
  for (let i = 0; i < 6; i++) {
    const knob = cyl(0.03, 0.036, 0.045, M.black, -w * 0.36 + i * w * 0.108, headY - headH * 0.17, face + 0.034, 16);
    knob.rotation.x = Math.PI / 2;
    g.add(knob, box(0.006, 0.026, 0.004, M.white, -w * 0.36 + i * w * 0.108, headY - headH * 0.17 + 0.012, face + 0.058, false));
  }
  // What each knob is for, and the socket everybody trips over.
  const words = labelMesh(KNOBS.join('     '), w * 0.64, headH * 0.1, { bg: '', fg: '#2a1c0c' });
  words.position.set(-w * 0.09, headY - headH * 0.325, face + 0.018);
  const jack = cyl(0.022, 0.022, 0.012, M.chrome, w * 0.27, headY - headH * 0.17, face + 0.02, 12);
  jack.rotation.x = Math.PI / 2;
  g.add(words, jack);
  // Straps on the sides, for whoever has to carry it. That is the player.
  for (const s of [-1, 1]) g.add(box(0.022, 0.05, 0.24, M.black, s * (w / 2 + 0.012), cabY + cabH * 0.2, 0), box(0.03, 0.06, 0.03, M.chrome, s * (w / 2 + 0.012), cabY + cabH * 0.2, 0.11), box(0.03, 0.06, 0.03, M.chrome, s * (w / 2 + 0.012), cabY + cabH * 0.2, -0.11));
  const badge = labelMesh(title, w * 0.62, headH * 0.42, { bg: '', fg: '#f2ecdc', font: DISPLAY_FONT });
  badge.position.set(0, headY + headH * 0.24, face + 0.008);
  g.add(badge, contactShadow(SOFT_GLOW, w * 1.7, d * 2.4, 0.85));
  return { group: g, ledPos: [w * 0.36, headY - headH * 0.17, face + 0.04], top: h + 0.05 };
}

/** White keys, and black ones after the first, second, fourth, fifth and sixth of every seven. */
const [WHITES, BLACK_AFTER] = [36, [0, 1, 3, 4, 5]] as const;

/** The keys of a keyboard, their near edge towards the player, who stands behind it. */
export function buildManual(w: number, d: number, y: number, z: number): THREE.Group {
  const g = new THREE.Group(), step = w / WHITES;
  // One slab of ivory with dark gaps on it, then the gaps between whites as thin lines.
  const ivory = std(0xe6dfce, 0.4), gap = std(0x2a2830, 0.9);
  g.add(box(w, 0.018, d, ivory, 0, y, z, false));
  for (let i = 1; i < WHITES; i++) g.add(box(0.0024, 0.002, d, gap, -w / 2 + i * step, y + 0.0095, z, false));
  for (let i = 0; i < WHITES - 1; i++) {
    if (!(BLACK_AFTER as readonly number[]).includes(i % 7)) continue;
    // Seen from the player, low notes are on the left, which is to the right from the hall.
    g.add(box(step * 0.56, 0.02, d * 0.6, M.black, w / 2 - (i + 1) * step, y + 0.018, z + d * 0.2, false));
  }
  return g;
}
