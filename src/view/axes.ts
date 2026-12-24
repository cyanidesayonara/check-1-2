// Guitars and basses, cut from a drawn outline like the real thing.

import * as THREE from 'three';
import { box, cyl, M, std } from './materials.ts';

/** Half outlines in meters, tail to neck, top edge then bottom edge. The guitar is the pointy one. */
const OUTLINE = {
  guitar: [[-0.2, 0.1], [-0.13, 0.155], [-0.03, 0.115], [0.07, 0.12], [0.2, 0.2], [0.15, 0.05], [0.16, -0.05], [0.2, -0.17], [0.07, -0.115], [-0.03, -0.12], [-0.13, -0.17], [-0.24, -0.13], [-0.2, 0]],
  bass: [[-0.21, 0.08], [-0.13, 0.15], [-0.02, 0.105], [0.08, 0.115], [0.2, 0.165], [0.25, 0.13], [0.16, 0.045], [0.16, -0.045], [0.2, -0.12], [0.13, -0.14], [0.04, -0.1], [-0.05, -0.115], [-0.14, -0.155], [-0.22, -0.08]],
} as const;

function plate(points: readonly (readonly [number, number])[], tension: number, scale: number, depth: number, mat: THREE.Material): THREE.Mesh {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, y]) => new THREE.Vector3(x * scale, y * scale, 0)), true, 'catmullrom', tension);
  const shape = new THREE.Shape(curve.getPoints(52).map((p) => new THREE.Vector2(p.x, p.y)));
  const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 3 });
  geo.translate(0, 0, -depth / 2);
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = true;
  return m;
}

export function guitarMesh(color: number, isBass: boolean): THREE.Group {
  const g = new THREE.Group();
  const kind = isBass ? 'bass' : 'guitar';
  const neck = isBass ? 0.78 : 0.6;
  const start = 0.13;
  const head = start + neck;
  const pearl = std(0xf2ecdc, 0.35);
  g.add(
    plate(OUTLINE[kind], isBass ? 0.6 : 0.35, 1.12, 0.034, std(color, 0.2)),
    plate(OUTLINE[kind].map(([x, y]) => [x * 0.55 + 0.02, y * 0.55 - 0.02] as const), 0.6, 1, 0.004, pearl),
    box(neck, 0.044, 0.026, M.wood, start + neck / 2, 0, 0.026),
    box(neck, 0.04, 0.006, std(0x2a1712, 0.5), start + neck / 2, 0, 0.041, false),
    box(0.03, 0.1, 0.016, M.black, 0.075, 0, 0.034, false),
    box(0.03, 0.1, 0.016, M.black, 0.005, 0, 0.034, false),
    box(0.035, 0.1, 0.02, M.chrome, -0.075, 0, 0.034, false),
  );
  g.children[1]!.position.z = 0.03;
  const frets = isBass ? 11 : 10;
  for (let i = 1; i <= frets; i++) g.add(box(0.005, 0.042, 0.004, M.metal, head - neck * (1 - 0.5 ** (i / 9)), 0, 0.045, false));
  for (const i of [3, 5, 7]) g.add(cyl(0.006, 0.006, 0.003, pearl, head - neck * (1 - 0.5 ** ((i - 0.5) / 9)), 0, 0.046, 8));
  g.children.slice(-3).forEach((dot) => { dot.rotation.x = Math.PI / 2; });
  const strings = isBass ? 4 : 6;
  for (let i = 0; i < strings; i++) {
    g.add(box(neck + 0.24, 0.0022, 0.0022, M.chrome, (head - 0.105) / 2, (i / (strings - 1) - 0.5) * 0.031, 0.05, false));
  }
  const stock = plate([[0, 0.026], [0.05, 0.05], [0.17, 0.062], [0.2, 0.02], [0.15, -0.035], [0, -0.026]], 0.3, 1, 0.014, std(color, 0.25));
  stock.position.set(head, 0, 0.024);
  g.add(stock);
  for (let i = 0; i < strings; i++) {
    const s = isBass || i < 3 ? 1 : -1;
    const n = isBass ? i : i % 3;
    g.add(cyl(0.011, 0.011, 0.024, M.chrome, head + 0.035 + n * (isBass ? 0.035 : 0.045), s * (0.066 + n * 0.004), 0.026, 8));
  }
  for (const [x, y] of [[-0.12, -0.075], [-0.075, -0.09]] as const) {
    const knob = cyl(0.014, 0.016, 0.018, M.black, x, y, 0.045, 12);
    knob.rotation.x = Math.PI / 2;
    g.add(knob);
  }
  return g;
}
