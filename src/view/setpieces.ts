// Pieces that sets are built from: curtains that hang in folds, columns with grooves, towers you can see through, and two painted walls.

import * as THREE from 'three';
import { makeTexture, std } from './materials.ts';
import { FINE } from './surface.ts';

/** Folds in a meter of curtain, and how deep they are in meters. */
const [FOLDS, FOLD_DEEP] = [4.2, 0.075] as const;

/** A curtain that hangs along z, seen from both sides. It is gathered at the top, wider at the foot and drags on the floor a little. */
export function drape(wide: number, high: number, color: number, x: number, z: number): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(wide, high, Math.round(wide * 26), 6), p = geo.attributes.position!;
  for (let i = 0; i < p.count; i++) {
    const along = p.getX(i), down = 0.5 - p.getY(i) / high;
    // The folds nearest the hall come first in the list. They hide the rest, which then costs nothing: the other way round a frame took a tenth longer.
    // Two waves that never quite agree, or it looks like a tin roof.
    const fold = Math.sin(along * FOLDS * Math.PI * 2 + down * 0.7) + 0.45 * Math.sin(along * FOLDS * 3.7 + 1.3 + down);
    p.setXYZ(i, fold * FOLD_DEEP * (0.45 + 0.75 * down), p.getY(i), -along * (0.94 + 0.12 * down));
  }
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, std(color, 0.95, { side: THREE.DoubleSide }));
  m.position.set(x, high / 2, z);
  m.castShadow = m.receiveShadow = true;
  return m;
}

/** Grooves around a column, fewer where nobody can count them. */
const FLUTES = FINE ? 16 : 10;

/** A column with grooves, on a foot and under a heavy top of something better. A shaft of metal costs a frame about a twentieth, for the mirror in it. */
export function column(high: number, r: number, stone: THREE.Material, trim: THREE.Material, x: number, z: number): THREE.Group {
  const g = new THREE.Group(), shaft = new THREE.CylinderGeometry(r * 0.86, r, high, FLUTES * 4, 1, true), p = shaft.attributes.position!;
  for (let i = 0; i < p.count; i++) {
    const a = Math.atan2(p.getZ(i), p.getX(i)), groove = 1 - 0.09 * Math.max(0, Math.cos(a * FLUTES));
    p.setXYZ(i, p.getX(i) * groove, p.getY(i), p.getZ(i) * groove);
  }
  shaft.computeVertexNormals();
  const profile = (pts: readonly (readonly [number, number])[]) => new THREE.LatheGeometry(pts.map(([out, y]) => new THREE.Vector2(r * out, y)), FINE ? 24 : 14);
  const foot = profile([[1.5, 0], [1.5, 0.14], [1.42, 0.17], [1.3, 0.17], [1.36, 0.25], [1.18, 0.33], [1.0, 0.36]]);
  const head = profile([[0.86, 0], [1.02, 0.03], [0.92, 0.07], [0.95, 0.12], [1.25, 0.32], [1.5, 0.38], [1.5, 0.5], [0, 0.5]]);
  const parts = [[shaft, high / 2, stone], [foot, 0, trim], [head, high - 0.5, trim]] as const;
  for (const [geo, y, mat] of parts) {
    const m = new THREE.Mesh(geo, mat);
    m.position.y = y;
    m.castShadow = m.receiveShadow = true;
    g.add(m);
  }
  g.position.set(x, 0, z);
  return g;
}

/** Up, from one point to another, as a thin round bar. */
function bar(a: THREE.Vector3, b: THREE.Vector3, r: number, mat: THREE.Material): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, a.distanceTo(b), r > 0.02 ? 7 : 5, 1, true), mat);
  m.position.copy(a).add(b).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  m.castShadow = r > 0.02;
  return m;
}

/** Four tubes with a zigzag between them. It stands at the middle of its foot, or lies along x when flat. */
export function truss(long: number, wide: number, mat: THREE.Material, x: number, y: number, z: number, flat = false): THREE.Group {
  const g = new THREE.Group(), h = wide / 2, bays = Math.max(2, Math.round(long / (wide * 1.25)));
  const corners = [[-h, -h], [h, -h], [h, h], [-h, h]] as const;
  const at = (c: number, up: number) => new THREE.Vector3(corners[c % 4]![0], up, corners[c % 4]![1]);
  for (let c = 0; c < 4; c++) {
    g.add(bar(at(c, 0), at(c, long), 0.028, mat));
    for (let i = 0; i < bays; i++) g.add(bar(at(c + (i % 2), (i / bays) * long), at(c + 1 - (i % 2), ((i + 1) / bays) * long), 0.013, mat));
  }
  g.position.set(x, y, z);
  if (flat) g.rotation.z = -Math.PI / 2;
  return g;
}

/** Wallpaper with a pattern, gold frames that catch light on one edge, and wood up to the hip. Six panels to a picture. */
export function ballroomWall(): THREE.CanvasTexture {
  // A square picture, stretched on the wall: odd sizes took software drawing twice as long to look up.
  const size = FINE ? 1 : 0.5;
  return makeTexture(1024 * size, 1024 * size, (q) => {
    const [w, h] = [1024, 768];
    q.scale(size, (size * 1024) / h);
    q.fillStyle = '#35192a';
    q.fillRect(0, 0, w, h);
    // The pattern: a leaf shape, every second row shifted by half.
    q.fillStyle = 'rgba(214,150,110,0.13)';
    for (let r = 0; r * 32 < h; r++) {
      for (let c = 0; c * 32 < w + 32; c++) {
        const [x, y] = [c * 32 + (r % 2) * 16, r * 32];
        q.beginPath();
        q.moveTo(x, y);
        q.bezierCurveTo(x + 13, y + 9, x + 5, y + 20, x, y + 28);
        q.bezierCurveTo(x - 5, y + 20, x - 13, y + 9, x, y);
        q.fill();
      }
    }
    const wood = h * 0.84;
    const frame = (x: number, y: number, fw: number, fh: number, thick: number) => {
      for (const [color, off] of [['#5a3f18', 2], ['#c9a14e', 0], ['#f3d792', -1.5]] as const) {
        q.strokeStyle = color;
        q.lineWidth = off < 0 ? 1.5 : thick;
        q.strokeRect(x + off, y + off, fw, fh);
      }
    };
    q.fillStyle = '#23121c';
    q.fillRect(0, wood, w, h - wood);
    q.fillStyle = '#c9a14e';
    q.fillRect(0, wood - 5, w, 7);
    q.fillStyle = '#f3d792';
    q.fillRect(0, wood - 5, w, 2);
    for (let i = 0; i < 6; i++) {
      const x = (i * w) / 6 + 18, fw = w / 6 - 36;
      frame(x, h * 0.05, fw, wood - h * 0.1, 5);
      frame(x + 11, h * 0.05 + 11, fw - 22, wood - h * 0.1 - 22, 2);
      frame(x, wood + 18, fw, h - wood - 38, 3);
    }
  });
}

/** The sky behind a field at night: 46 by 18 meters, with hills, tents, a big wheel and strings of bulbs along the foot of it. */
export function festivalSky(): THREE.CanvasTexture {
  const dots = FINE ? 40 : 22;
  return makeTexture(46 * dots, 18 * dots, (q, w, h) => {
    // From here on in meters, with the ground at 0 and the middle of the stage at 0.
    q.translate(w / 2, h - 2.4 * dots);
    q.scale(dots, -dots);
    const grad = q.createLinearGradient(0, 15.6, 0, -2.4);
    for (const [at, color] of [[0, '#070d1e'], [0.5, '#132244'], [0.76, '#3a2a50'], [0.87, '#7a4350'], [1, '#583138']] as const) grad.addColorStop(at, color);
    q.fillStyle = grad;
    q.fillRect(-23, -2.4, 46, 18);
    for (let i = 0; i < 150; i++) {
      const luck = (salt: number) => { const v = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453; return v - Math.floor(v); };
      q.fillStyle = `rgba(255,244,218,${0.25 + 0.6 * luck(3)})`;
      q.beginPath();
      q.arc(luck(1) * 46 - 23, 5 + luck(2) * 10.6, 0.02 + 0.035 * luck(4) ** 3, 0, 7);
      q.fill();
    }
    const hill = (color: string, high: number, wave: number, shift: number) => {
      q.fillStyle = color;
      q.beginPath();
      q.moveTo(-23, -2.4);
      for (let x = -23; x <= 23; x += 0.5) q.lineTo(x, high + Math.sin(x * wave + shift) * 0.55 + Math.sin(x * wave * 2.7 + shift) * 0.2);
      q.lineTo(23, -2.4);
      q.fill();
    };
    hill('#2a2140', 1.9, 0.21, 1);
    const bulb = (x: number, y: number, r: number, color: string) => {
      const g = q.createRadialGradient(x, y, 0, x, y, r * 4);
      g.addColorStop(0, color);
      g.addColorStop(0.22, color);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      q.fillStyle = g;
      q.fillRect(x - r * 4, y - r * 4, r * 8, r * 8);
    };
    // The wheel. It closed at ten and nobody has turned it off.
    const [wx, wy, wr] = [8.1, 3.3, 2.1];
    q.strokeStyle = '#120e20';
    q.lineWidth = 0.07;
    for (const r of [wr, wr * 0.86]) { q.beginPath(); q.arc(wx, wy, r, 0, 7); q.stroke(); }
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      q.lineWidth = 0.035;
      q.beginPath(); q.moveTo(wx, wy); q.lineTo(wx + Math.cos(a) * wr, wy + Math.sin(a) * wr); q.stroke();
      bulb(wx + Math.cos(a) * wr, wy + Math.sin(a) * wr, 0.055, i % 2 ? '#ffd27a' : '#ff6f91');
    }
    q.lineWidth = 0.11;
    for (const s of [-1, 1]) { q.beginPath(); q.moveTo(wx, wy); q.lineTo(wx + s * 1.1, 0.4); q.stroke(); }
    hill('#171528', 0.95, 0.33, 4);
    // Tents, a few with somebody still up in them.
    for (let i = 0; i < 17; i++) {
      const x = -21 + i * 2.6 + Math.sin(i * 5.1) * 0.7, y = 0.55 + Math.sin(i * 3.3) * 0.25, r = 0.55 + 0.22 * Math.sin(i * 7.7), lit = i % 3 === 0;
      q.fillStyle = lit ? ['#d98a3e', '#c9605e', '#5fa39a'][i % 9 / 3]! : '#0f0e1c';
      q.beginPath(); q.moveTo(x - r, y - 0.3); q.quadraticCurveTo(x - r * 0.5, y + r * 0.7, x, y + r); q.quadraticCurveTo(x + r * 0.5, y + r * 0.7, x + r, y - 0.3); q.fill();
      if (lit) { q.fillStyle = 'rgba(20,12,16,0.75)'; q.beginPath(); q.moveTo(x - 0.1, y - 0.3); q.lineTo(x, y + r * 0.72); q.lineTo(x + 0.13, y - 0.3); q.fill(); }
    }
    for (let i = 0; i < 46; i++) {
      const x = -23 + i, sag = Math.abs(Math.sin((x * Math.PI) / 5.5));
      bulb(x, 2.05 - sag * 0.5, 0.04, '#ffdf9c');
    }
  });
}
