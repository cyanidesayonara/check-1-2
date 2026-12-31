// Guitars and basses: carved and lacquered bodies, bound necks, wound strings and hardware that catches the light.

import * as THREE from 'three';
import { box, cyl, M, std } from './materials.ts';
import { ribbon } from './ribbon.ts';
import type { PersonRig } from './rig.ts';
import { clamp01, mix, skinOf, smooth, toGeometry, type Field, type V3 } from './sculpt.ts';
import { clayMaterial, FINE } from './surface.ts';

type Outline = readonly (readonly [number, number])[];
/** Outlines in meters, seen from the front with the neck to the right. The guitar has two horns, the bass a long one. */
const OUTLINE: Record<'guitar' | 'bass', Outline> = {
  guitar: [
    [-0.235, 0.035],
    [-0.2, 0.125],
    [-0.125, 0.16],
    [-0.04, 0.128],
    [0.03, 0.118],
    [0.105, 0.148],
    [0.175, 0.168],
    [0.195, 0.14],
    [0.155, 0.075],
    [0.145, 0.0],
    [0.15, -0.07],
    [0.178, -0.125],
    [0.165, -0.152],
    [0.1, -0.14],
    [0.02, -0.112],
    [-0.05, -0.13],
    [-0.135, -0.172],
    [-0.21, -0.14],
    [-0.238, -0.055],
  ],
  bass: [
    [-0.25, 0.02],
    [-0.22, 0.115],
    [-0.14, 0.15],
    [-0.05, 0.112],
    [0.04, 0.108],
    [0.14, 0.152],
    [0.235, 0.165],
    [0.262, 0.135],
    [0.205, 0.075],
    [0.17, 0.02],
    [0.165, -0.055],
    [0.185, -0.11],
    [0.16, -0.138],
    [0.09, -0.118],
    [0.0, -0.1],
    [-0.08, -0.128],
    [-0.165, -0.158],
    [-0.232, -0.115],
  ],
};
const GUARD: Outline = [
  [0.155, 0.062],
  [0.09, 0.075],
  [0.05, 0.045],
  [-0.02, 0.05],
  [-0.085, 0.045],
  [-0.115, -0.005],
  [-0.14, -0.07],
  [-0.125, -0.118],
  [-0.06, -0.095],
  [0.02, -0.088],
  [0.09, -0.108],
  [0.15, -0.108],
  [0.145, -0.04],
];

const outlines = new Map<string, (x: number, y: number) => number>();
/** Distance to a smooth closed line, negative inside it. Looked up from a small grid, because it is asked thousands of times. */
function outlineField(points: Outline, scale = 1): (x: number, y: number) => number {
  const key = `${scale}|${points.join()}`;
  const known = outlines.get(key);
  if (known) return known;
  const ring = new THREE.CatmullRomCurve3(
    points.map(([x, y]) => new THREE.Vector3(x * scale, y * scale, 0)),
    true,
    'catmullrom',
    0.5,
  ).getPoints(110);
  const raw = (x: number, y: number) => {
    let [best, inside] = [9, false];
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [a, b] = [ring[j]!, ring[i]!];
      const [ex, ey] = [b.x - a.x, b.y - a.y];
      const t = clamp01(((x - a.x) * ex + (y - a.y) * ey) / (ex * ex + ey * ey || 1));
      best = Math.min(best, Math.hypot(x - a.x - ex * t, y - a.y - ey * t));
      if (a.y > y !== b.y > y && x < (ex * (y - a.y)) / ey + a.x) inside = !inside;
    }
    return inside ? -best : best;
  };
  const [x0, y0, step, nx, ny] = [-0.32, -0.24, 0.01, 66, 49];
  const grid = Float32Array.from({ length: nx * ny }, (_, i) => raw(x0 + (i % nx) * step, y0 + Math.floor(i / nx) * step));
  const field = (x: number, y: number): number => {
    const [u, v] = [Math.max(0, Math.min(nx - 1.001, (x - x0) / step)), Math.max(0, Math.min(ny - 1.001, (y - y0) / step))];
    const [i, j] = [Math.floor(u), Math.floor(v)];
    const at = (a: number, b: number) => grid[a + b * nx]!;
    return mix(mix(at(i, j), at(i + 1, j), u - i), mix(at(i, j + 1), at(i + 1, j + 1), u - i), v - j);
  };
  outlines.set(key, field);
  return field;
}

/** A slab cut to an outline with every edge rounded over. */
const slab =
  (edge: (x: number, y: number) => number, front: number, back: number, round: number): Field =>
  (x, y, z) => {
    const [a, b] = [edge(x, y) + round, Math.abs(z - (front + back) / 2) - (front - back) / 2 + round];
    return Math.hypot(Math.max(0, a), Math.max(0, b)) + Math.min(0, Math.max(a, b)) - round;
  };

const shaped = (geo: THREE.BufferGeometry, cast = true): THREE.Mesh => {
  const m = new THREE.Mesh(geo, clayMaterial());
  m.castShadow = cast;
  return m;
};

const made = new Map<string, THREE.BufferGeometry>();
/** Carved once for each color, then handed to whoever plays it next. */
function carved(key: string, carve: () => THREE.BufferGeometry): THREE.BufferGeometry {
  let geo = made.get(key);
  if (!geo) {
    geo = carve();
    geo.userData.shared = true;
    made.set(key, geo);
  }
  return geo;
}

function buildBody(kind: 'guitar' | 'bass', color: number): THREE.Object3D[] {
  const edge = outlineField(OUTLINE[kind], 1.1);
  const wood = slab(edge, 0.022, -0.024, 0.013);
  const main = new THREE.Color(color).multiplyScalar(0.78);
  const burnt = main.clone().multiplyScalar(0.3);
  const finish = shaped(
    carved(`${kind}|${color}`, () =>
      toGeometry(
        skinOf(
          // The belly cut at the back and the arm cut at the front, where a real one is shaved for comfort.
          (x, y, z) => Math.max(wood(x, y, z), z - 0.024 + smooth(0.02, 0.17, y - x * 0.35) * 0.016),
          [-0.3, -0.22, -0.04],
          [0.32, 0.22, 0.04],
          FINE ? 0.0068 : 0.012,
          {
            color: (o, x, y) => {
              const d = edge(x, y);
              // Lacquer burnt toward the rim.
              o.copy(main).lerp(burnt, smooth(-0.05, -0.012, d) * 0.72);
            },
            finish: 0.13,
            depth: 0.5,
          },
        ),
      ),
    ),
  );
  const inner = outlineField(GUARD, 1.05);
  const guard = shaped(
    carved('guard', () =>
      toGeometry(
        skinOf(
          slab((x, y) => inner(x, y), 0.0295, 0.016, 0.003),
          [-0.18, -0.15, 0.008],
          [0.2, 0.11, 0.036],
          FINE ? 0.0052 : 0.0085,
          {
            color: (o, x, y) => {
              o.setHex(inner(x, y) > -0.006 ? 0x3a3530 : 0xc9c2b0);
            },
            finish: 0.3,
            depth: 0.4,
          },
        ),
      ),
    ),
    false,
  );
  // A cream line round the edge, where a belt buckle would do its damage.
  const rim = new THREE.CatmullRomCurve3(
    OUTLINE[kind].map(([x, y]) => new THREE.Vector3(x * 1.1, y * 1.1, 0)),
    true,
    'catmullrom',
    0.5,
  ).getPoints(120);
  const inset = rim.map((p, i) => {
    const [a, b] = [rim[(i + 119) % 120]!, rim[(i + 1) % 120]!];
    const l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const s = edge(p.x + ((b.y - a.y) / l) * 0.01, p.y - ((b.x - a.x) / l) * 0.01) < 0 ? 0.004 : -0.004;
    const [x, y] = [p.x + ((b.y - a.y) / l) * s, p.y - ((b.x - a.x) / l) * s];
    return new THREE.Vector3(x, y, 0.0145 - smooth(0.02, 0.17, y - x * 0.35) * 0.007);
  });
  const line = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(inset.slice(0, 120), true), FINE ? 150 : 90, 0.0042, FINE ? 6 : 4, true), std(0xc9bd98, 0.35));
  return [finish, guard, line];
}

const STOCK: Outline = [
  [-0.012, 0.022],
  [0.03, 0.036],
  [0.08, 0.052],
  [0.15, 0.06],
  [0.195, 0.052],
  [0.208, 0.03],
  [0.185, 0.008],
  [0.14, -0.006],
  [0.07, -0.026],
  [0.02, -0.027],
  [-0.012, -0.022],
];
/** The headstock is the same for everybody but its color, which it shares with the body. */
const headstock = (color: number): THREE.Mesh =>
  shaped(
    carved(`stock|${color}`, () => {
      const c = new THREE.Color(color).multiplyScalar(0.7);
      return toGeometry(
        skinOf(slab(outlineField(STOCK), 0.009, -0.009, 0.005), [-0.03, -0.05, -0.02], [0.23, 0.08, 0.02], FINE ? 0.0075 : 0.011, {
          color: (o) => {
            o.copy(c);
          },
          finish: 0.15,
          depth: 0.4,
        }),
      );
    }),
  );

export function guitarMesh(color: number, isBass: boolean): THREE.Group {
  const g = new THREE.Group();
  const kind = isBass ? 'bass' : 'guitar';
  const neck = isBass ? 0.8 : 0.62;
  const start = 0.12;
  const head = start + neck;
  const pearl = std(0xd9d2c0, 0.25);
  const maple = std(0x9a6a3c, 0.35);
  const rosewood = std(0x2e1a14, 0.55);
  // The back of the neck is round, the board on it is flat.
  const shaft = cyl(0.02, 0.0225, neck + 0.02, maple, start + neck / 2, 0, 0.026, 14);
  shaft.rotation.z = -Math.PI / 2;
  shaft.scale.z = 0.8;
  g.add(...buildBody(kind, color), shaft, box(neck + 0.03, 0.044, 0.009, rosewood, start + neck / 2 - 0.015, 0, 0.0405, false));
  for (const s of [-1, 1]) g.add(box(neck + 0.03, 0.0022, 0.0095, std(0xc4b894, 0.5), start + neck / 2 - 0.015, s * 0.0225, 0.0405, false));
  const fret = (i: number) => head - neck * (1 - 0.5 ** (i / 9));
  for (let i = 1; i <= (isBass ? 12 : 14); i++) g.add(box(0.0034, 0.0435, 0.0025, M.chrome, fret(i), 0, 0.0455, false));
  for (const i of [3, 5, 7, 9]) g.add(box(0.011, 0.02, 0.0012, pearl, fret(i - 0.5), 0, 0.0454, false));
  g.add(box(0.007, 0.045, 0.006, pearl, head + 0.001, 0, 0.0465, false));
  const strings = isBass ? 4 : 6;
  for (let i = 0; i < strings; i++) {
    const y = (i / (strings - 1) - 0.5) * 0.033;
    const thick = (isBass ? 0.0026 : 0.0014) + (i / strings) * 0.001;
    g.add(box(head + 0.115, thick, thick, M.chrome, (head - 0.115) / 2, y, 0.0505, false));
  }
  // Pickups with a pole for each string, then the bridge with its saddles.
  for (const x of isBass ? [0.06, -0.03] : [0.092, 0.035, -0.028]) {
    g.add(box(0.026, isBass ? 0.072 : 0.078, 0.012, x === 0.035 ? pearl : M.black, x, 0, 0.033, false));
    for (let i = 0; i < strings; i++) {
      const pole = cyl(0.0032, 0.0032, 0.003, M.chrome, x, (i / (strings - 1) - 0.5) * 0.05, 0.0402, 8);
      pole.rotation.x = Math.PI / 2;
      g.add(pole);
    }
  }
  g.add(box(0.045, 0.09, 0.008, M.chrome, -0.115, 0, 0.03, false));
  for (let i = 0; i < strings; i++) g.add(box(0.026, 0.0095, 0.011, M.metal, -0.108, (i / (strings - 1) - 0.5) * 0.06, 0.038, false));
  if (!isBass) {
    const arm = cyl(0.003, 0.003, 0.13, M.chrome, -0.07, -0.05, 0.055, 6);
    arm.rotation.z = 0.9;
    g.add(arm);
  }
  for (const [x, y] of [
    [-0.095, -0.075],
    [-0.055, -0.083],
    [-0.128, -0.045],
  ] as const) {
    const knob = cyl(0.0115, 0.0135, 0.015, pearl, x, y, 0.04, 16);
    knob.rotation.x = Math.PI / 2;
    const skirt = cyl(0.015, 0.0155, 0.004, M.black, x, y, 0.0325, 16);
    skirt.rotation.x = Math.PI / 2;
    g.add(knob, skirt);
  }
  const stock = headstock(color);
  stock.position.set(head, 0, 0.026);
  g.add(stock);
  for (let i = 0; i < strings; i++) {
    const x = head + 0.03 + i * (isBass ? 0.042 : 0.028);
    const y = 0.026 + i * (isBass ? 0.0065 : 0.0045);
    const post = cyl(0.005, 0.005, 0.014, M.chrome, x, y - 0.014, 0.038, 8);
    post.rotation.x = Math.PI / 2;
    const peg = box(0.013, 0.02, 0.008, M.chrome, x, y + (isBass ? 0.04 : 0.036), 0.024, false);
    g.add(post, peg, cyl(0.003, 0.003, 0.02, M.chrome, x, y + 0.023, 0.024, 6));
  }
  return g;
}

/** A strap from the lower end of the body over the left shoulder to the upper horn, lying on the shirt. */
export function strapFor(rig: PersonRig, axe: THREE.Object3D): void {
  axe.updateMatrix();
  const on = (x: number, y: number, z: number): V3 => {
    const v = new THREE.Vector3(x, y, z).applyMatrix4(axe.matrix);
    return [v.x, v.y, v.z];
  };
  const [horn, tail] = [on(0.19, 0.16, 0.0), on(-0.26, 0.0, 0.0)];
  const w = rig.look.wide ?? 1;
  const hug = (x: number, y: number, facing = 1): V3 => [x, y, rig.front(x, y, facing) + 0.005 * facing];
  const over = 0.11 * w;
  const points: V3[] = [
    horn,
    hug(0.128 * w, 0.42),
    hug(0.122 * w, 0.5),
    [over, rig.top(over) + 0.01, -0.012],
    hug(0.1 * w, 0.48, -1),
    hug(0.03, 0.36, -1),
    hug(-0.07 * w, 0.22, -1),
    [-0.2 * w, 0.1, -0.02],
    tail,
  ];
  rig.worn.push(ribbon(points, 0.044, 0x33201a, 0x8a6a42, rig.lift));
}
