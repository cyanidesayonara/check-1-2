// Brushes for cloth: seams, buttons, pockets, lapels and scales, on a sheet laid out by meters.

import * as THREE from 'three';
import { HAND_FONT } from './materials.ts';

export type G = CanvasRenderingContext2D;

/** The torso part of the sheet runs from TOP to BOTTOM, in meters from the hips. */
const TOP = 0.7;
const TALL = 0.83;

/** Sleeves are sewn on this far down the upper arm. 0 is the shoulder and 1 the elbow. */
export const ARMHOLE = 0.18;
/** Where things are on the sheet, from 0 to 1. */
export const SHEET = {
  /** A white corner, for everything that is not cloth. */
  bare: [0.985, 0.015] as [number, number],
  torso: (front: boolean, across: number, y: number): [number, number] => [
    (front ? 0.25 : 0.75) + across * 0.47,
    0.5 + 0.5 * Math.max(0.005, Math.min(0.995, (y - TOP + TALL) / TALL)),
  ],
  leg: (round: number, down: number): [number, number] => [0.015 + round * 0.46, 0.5 * Math.max(0.01, Math.min(0.99, 1 - down))],
  sleeve: (round: number, down: number): [number, number] => [0.515 + round * 0.44, 0.5 * Math.max(0.01, Math.min(0.99, 1 - down))],
};

/** Each part is painted as if it were this many points square. */
export const SQ = 512;
/** On the chest: meters from the middle, and meters up from the hips. */
export const X = (m: number) => SQ / 2 + m * 930;
export const Y = (m: number) => ((TOP - m) / TALL) * SQ;
/** A round thing on the chest is painted wide, because the sheet is squeezed sideways. */
export const WIDE = 930 / (SQ / TALL);
/** Down a leg: 0 the waist, 1 below the ankle. Round it: 0 the outside, 1 the inside. */
export const LX = (round: number) => 15 + round * 471;

export const css = (c: THREE.Color, a = 1) => {
  const s = c.clone().convertLinearToSRGB();
  return `rgba(${Math.round(s.r * 255)},${Math.round(s.g * 255)},${Math.round(s.b * 255)},${a})`;
};
/** Nothing is as white as paper: under a spotlight it would lose every fold. */
const LIGHTEST = 0.5;
const dye = (hex: number) => {
  const c = new THREE.Color(hex);
  return c.multiplyScalar(Math.min(1, LIGHTEST / Math.max(c.r, c.g, c.b, 0.001)));
};
export const hexCss = (hex: number, k = 1) => css(dye(hex).multiplyScalar(k));
export const speck = (i: number, salt: number) => {
  const v = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

export const line = (g: G, color: string, width: number, ...pts: number[]) => {
  g.strokeStyle = color;
  g.lineWidth = width;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.beginPath();
  for (let i = 0; i < pts.length; i += 2) g.lineTo(pts[i]!, pts[i + 1]!);
  g.stroke();
};
export const fill = (g: G, color: string, ...pts: number[]) => {
  g.fillStyle = color;
  g.beginPath();
  for (let i = 0; i < pts.length; i += 2) g.lineTo(pts[i]!, pts[i + 1]!);
  g.closePath();
  g.fill();
};
export const dot = (g: G, color: string, x: number, y: number, r: number, wide = WIDE) => {
  g.fillStyle = color;
  g.beginPath();
  g.ellipse(x, y, r * wide, r, 0, 0, Math.PI * 2);
  g.fill();
};
/** A seam: a shadow, and the row of stitches beside it. */
export const seam = (g: G, ...pts: number[]) => {
  line(g, 'rgba(0,0,0,0.42)', 2.4, ...pts);
  g.save();
  g.translate(5, 0);
  g.setLineDash([5, 4]);
  line(g, 'rgba(255,255,255,0.2)', 1.3, ...pts);
  g.restore();
};
export const button = (g: G, x: number, y: number, color = '#e9e2d0', r = 6) => {
  dot(g, 'rgba(0,0,0,0.45)', x + 1.5, y + 2, r + 1.5);
  dot(g, color, x, y, r);
  dot(g, 'rgba(0,0,0,0.5)', x - 2.5, y, 1.1);
  dot(g, 'rgba(0,0,0,0.5)', x + 2.5, y, 1.1);
};
export const word = (g: G, text: string, x: number, y: number, size: number, color: string, font = HAND_FONT) => {
  g.save();
  g.translate(x, y);
  g.scale(WIDE, 1);
  g.font = `${size}px ${font}`;
  g.textAlign = 'center';
  g.fillStyle = color;
  g.fillText(text, 0, 0);
  g.restore();
};
export const pocket = (g: G, m: number, up: number, wide = 0.07) => {
  const [x, y, w, h] = [X(m), Y(up), wide * 930, 0.075 * (SQ / TALL)];
  fill(g, 'rgba(0,0,0,0.1)', x, y, x + w, y, x + w, y + h * 0.8, x + w / 2, y + h, x, y + h * 0.8);
  seam(g, x, y, x, y + h * 0.8, x + w / 2, y + h, x + w, y + h * 0.8, x + w, y);
  line(g, 'rgba(0,0,0,0.5)', 3, x, y, x + w, y);
};
/** Jacket fronts: the opening in the middle, with folded lapels on each side of it. */
export const lapels = (g: G, cloth: string, inner: string, bottom = 0.2, wide = 0.075) => {
  fill(g, inner, X(-0.085), 0, X(0.085), 0, X(0.012), Y(bottom), X(-0.012), Y(bottom));
  for (const s of [-1, 1]) {
    fill(
      g,
      'rgba(0,0,0,0.35)',
      X(s * 0.07),
      0,
      X(s * (0.075 + wide)),
      Y(0.51),
      X(s * (0.05 + wide)),
      Y(0.465),
      X(s * (0.066 + wide)),
      Y(0.435),
      X(s * 0.008),
      Y(bottom - 0.012),
    );
    fill(g, cloth, X(s * 0.075), 0, X(s * (0.068 + wide)), Y(0.52), X(s * (0.045 + wide)), Y(0.472), X(s * (0.06 + wide)), Y(0.445), X(s * 0.008), Y(bottom));
    line(g, 'rgba(255,255,255,0.14)', 1.5, X(s * (0.068 + wide)), Y(0.52), X(s * (0.045 + wide)), Y(0.472), X(s * (0.06 + wide)), Y(0.445), X(s * 0.008), Y(bottom));
  }
  line(g, 'rgba(0,0,0,0.55)', 3, X(0.004), Y(bottom), X(0.004), SQ);
};
export const scatter = (n: number, draw: (x: number, y: number, i: number) => void) => {
  for (let i = 0; i < n; i++) draw(speck(i, 1) * SQ, speck(i, 2) * SQ, i);
};
/** Rows of overlapping discs: sequins, feathers and scales. */
export const scales = (g: G, r: number, color: (i: number) => string, edge: string) => {
  for (let row = 0; row * r * 1.1 < SQ + r; row++)
    for (let col = -1; col * r * 2 < SQ + r * 2; col++) {
      const [x, y] = [col * r * 2 + (row % 2) * r, SQ - row * r * 1.1];
      g.beginPath();
      g.ellipse(x, y, r, r * 1.25, 0, 0, Math.PI * 2);
      g.fillStyle = color(row * 53 + col);
      g.fill();
      g.strokeStyle = edge;
      g.lineWidth = 1;
      g.stroke();
    }
};
export const bands = (g: G, colors: string[], step: number, from = 0) => {
  for (let i = 0, y = from; y < SQ; i++, y += step) {
    g.fillStyle = colors[i % colors.length]!;
    if (colors[i % colors.length]) g.fillRect(0, y, SQ, step);
  }
};
