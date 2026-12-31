// Paints cloth: one sheet for each person, with the chest, the back, a sleeve and a trouser leg laid out flat.

import * as THREE from 'three';
import type { CharacterLook } from '../sim/roster.ts';
import { type G, hexCss, line, seam, speck, SQ, Y } from './brushes.ts';
import { ARMHOLE } from './pattern.ts';
import { makeTexture } from './materials.ts';
import type { Outfit } from './outfits.ts';
import { PRINTS } from './prints.ts';
import { FINE } from './surface.ts';

/** Thread and wear, so no cloth is one flat color up close. */
function grain(g: G, knit: boolean): void {
  if (knit) {
    for (let x = 0; x < SQ; x += 9) {
      line(g, 'rgba(0,0,0,0.16)', 2, x, 0, x, SQ);
      line(g, 'rgba(255,255,255,0.07)', 2, x + 4, 0, x + 4, SQ);
    }
    return;
  }
  for (let i = 0; i < 900; i++) {
    const [x, y, l] = [speck(i, 8) * SQ, speck(i, 9) * SQ, 5 + speck(i, 10) * 16];
    line(g, i % 2 ? 'rgba(0,0,0,0.07)' : 'rgba(255,255,255,0.05)', 1.2, x, y, i % 4 < 2 ? x + l : x, i % 4 < 2 ? y : y + l);
  }
}

/** The seam lies a stitch below the armhole. Two lengths of arm fill the sheet from top to bottom. */
const SEAM_AT = (ARMHOLE / 2) * SQ + 5;

export function tailor(look: CharacterLook, wear: Outfit): THREE.CanvasTexture {
  const size = FINE ? 1024 : 512;
  const print = PRINTS[look.wear](look);
  const shirt = hexCss(look.shirt);
  const legs = hexCss(look.parts.includes('gown') && look.legs === look.shirt ? look.shirt : look.legs);
  const tex = makeTexture(size, size, (g) => {
    const part = (col: number, rowAt: number, color: string, draw: ((g: G) => void) | undefined, hem: number | null) => {
      g.save();
      g.scale(size / (SQ * 2), size / (SQ * 2));
      g.translate(col * SQ, rowAt * SQ);
      g.beginPath();
      g.rect(0, 0, SQ, SQ);
      g.clip();
      g.fillStyle = color;
      g.fillRect(0, 0, SQ, SQ);
      print.all?.(g);
      draw?.(g);
      if (!wear.metal) grain(g, Boolean(wear.knit));
      if (hem !== null) {
        line(g, 'rgba(0,0,0,0.3)', 3, 0, hem, SQ, hem);
        line(g, 'rgba(255,255,255,0.12)', 2, 0, hem + 4, SQ, hem + 4);
      }
      g.restore();
    };
    const edge = Y((wear.hem ?? -0.045) + 0.022);
    part(0, 0, shirt, print.front, edge);
    part(1, 0, shirt, print.back, edge);
    part(0, 1, legs, print.leg, null);
    // A sleeve starts at the armhole, with the seam that holds it on.
    const sleeve = (q: G) => {
      print.sleeve?.(q);
      if (!wear.metal) seam(q, 0, SEAM_AT, SQ, SEAM_AT);
    };
    part(1, 1, shirt, sleeve, look.sleeves === false ? 142 : 436);
    g.fillStyle = '#ffffff';
    g.fillRect(size * 0.97, size * 0.96, size * 0.03, size * 0.04);
  });
  tex.anisotropy = FINE ? 8 : 4;
  return tex;
}
