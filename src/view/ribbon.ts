// Thin things a lump of clay is too coarse for: straps, braces, ties, aprons and ruffs.

import * as THREE from 'three';
import type { Hide, V3 } from './sculpt.ts';

const THICK = 0.006;
/** How much of the width is stitched edge. */
const EDGE = 0.16;

/** Lies flat against an upright body: its face looks away from the line through the neck. */
export function ribbon(points: V3[], width: number, color: number, edge = color, lift: (x: number, y: number, z: number) => number = (_x, _y, z) => z, steps = 64): Hide {
  const curve = new THREE.CatmullRomCurve3(
    points.map((p) => new THREE.Vector3(...p)),
    false,
    'centripetal',
  );
  const out: Hide = { pos: [], normal: [], color: [], finish: [], index: [] };
  const [main, trim] = [new THREE.Color(color), new THREE.Color(edge)];
  const [at, ahead, face, side] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  // Across the strap: the back edge, the front with its two seams, and the other edge.
  const across = [
    [-0.5, 0],
    [-0.5, 1],
    [-0.5 + EDGE, 1],
    [0.5 - EDGE, 1],
    [0.5, 1],
    [0.5, 0],
  ] as const;
  for (let i = 0; i <= steps; i++) {
    curve.getPointAt(i / steps, at);
    curve.getTangentAt(i / steps, ahead);
    face.set(at.x * 0.6, Math.max(0, at.y - 0.42) * 2.2, at.z).normalize();
    side.crossVectors(ahead, face).normalize();
    face.crossVectors(side, ahead).normalize();
    across.forEach(([u, up], k) => {
      const [x, y, z] = [at.x + side.x * u * width, at.y + side.y * u * width, at.z + side.z * u * width];
      out.pos.push(x + face.x * up * THICK, y + face.y * up * THICK, lift(x, y, z) + face.z * up * THICK);
      const tip = k === 0 || k === 5 ? Math.sign(u) : u * 0.5;
      const n = side
        .clone()
        .multiplyScalar(tip)
        .addScaledVector(face, k === 0 || k === 5 ? 0.2 : 1)
        .normalize();
      out.normal.push(n.x, n.y, n.z);
      const c = k === 1 || k === 4 ? trim : main;
      const shade = k === 0 || k === 5 ? 0.5 : 1;
      out.color.push(c.r * shade, c.g * shade, c.b * shade);
      out.finish.push(0.6);
    });
    if (i === steps) continue;
    for (let k = 0; k < across.length - 1; k++) {
      const [a, b] = [i * across.length + k, (i + 1) * across.length + k];
      out.index.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  return out;
}

/** A piece of cloth given by where each spot of it is, seen from both sides. shade darkens it by hand, 1 is not at all. */
export function sheet(
  across: number,
  down: number,
  at: (u: number, v: number) => V3,
  color: (u: number, v: number) => number,
  finish: number,
  shade: (u: number, v: number) => number = () => 1,
): Hide {
  const out: Hide = { pos: [], normal: [], color: [], finish: [], index: [] };
  const c = new THREE.Color();
  for (const face of [1, -1]) {
    const base = out.pos.length / 3;
    for (let j = 0; j <= down; j++)
      for (let i = 0; i <= across; i++) {
        const [u, v] = [i / across, j / down];
        const p = at(u, v);
        const [a, b] = [at(Math.min(1, u + 0.004), v), at(Math.max(0, u - 0.004), v)];
        const [d, e] = [at(u, Math.min(1, v + 0.01)), at(u, Math.max(0, v - 0.01))];
        const n = new THREE.Vector3(a[0] - b[0], a[1] - b[1], a[2] - b[2])
          .cross(new THREE.Vector3(e[0] - d[0], e[1] - d[1], e[2] - d[2]))
          .normalize()
          .multiplyScalar(face);
        out.pos.push(p[0] - (face < 0 ? n.x * -0.002 : 0), p[1], p[2] - (face < 0 ? 0.002 : 0));
        out.normal.push(n.x, n.y, n.z);
        c.setHex(color(u, v)).multiplyScalar(shade(u, v) * (face < 0 ? 0.7 : 1));
        out.color.push(c.r, c.g, c.b);
        out.finish.push(finish);
        if (i === across || j === down) continue;
        const k = base + i + j * (across + 1);
        const [q, r, s] = [k + 1, k + across + 1, k + across + 2];
        if (face > 0) out.index.push(k, r, q, q, r, s);
        else out.index.push(k, q, r, q, s, r);
      }
  }
  return out;
}

/** How thick starched lace is, and how much darker it is deep between two loops. */
const [LACE, DEEP] = [0.0045, 0.5];
/** Points for each loop, and from the neck out to the edge. */
const [ROUND, OUTWARD] = [10, 7];

/** A ring of starched cloth in loops: one closed skin, over the top from the neck to the edge and back underneath. */
export function pleats(loops: number, height: number, inner: number, outer: number, tall: number, turn: number, color: number, finish: number): Hide {
  const [n, m] = [loops * ROUND, OUTWARD * 2];
  const [pos, shade, index]: [number[], number[], number[]] = [[], [], []];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    // Fuller than a sine, so the loops are round and stand close together.
    const wave = Math.sin(a * loops + turn);
    const loop = wave * (1.35 - 0.35 * wave * wave);
    const lean = Math.cos(a * loops + turn) * 0.35 * (Math.PI / loops);
    for (let j = 0; j < m; j++) {
      const over = j < OUTWARD;
      const out = (over ? j : m - 1 - j) / (OUTWARD - 1);
      const r = inner + (outer - inner) * out;
      const open = Math.sin((out * Math.PI) / 2);
      const b = a - lean * open;
      pos.push(Math.sin(b) * r, height - out * out * 0.018 + loop * tall * open + (over ? LACE : -LACE) * (1 - 0.5 * out), Math.cos(b) * r * 0.95);
      shade.push((DEEP + (1 - DEEP) * out) * (over ? 0.8 + 0.2 * loop : 0.62));
      const [i2, j2] = [(i + 1) % n, (j + 1) % m];
      const [p, q, s, t] = [i * m + j, i2 * m + j, i * m + j2, i2 * m + j2];
      index.push(p, s, q, q, s, t);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  const c = new THREE.Color(color);
  return { pos, normal: Array.from(g.attributes.normal!.array), color: shade.flatMap((k) => [c.r * k, c.g * k, c.b * k]), finish: shade.map(() => finish), index };
}
