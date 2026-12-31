// The wardrobe: turns every profile in roster.ts into a dressed bandmate on stage.

import * as THREE from 'three';
import { GEAR, type Cast, type CharacterLook, type PartName, type PlayerKind } from '../sim/roster.ts';
import { guitarMesh, strapFor } from './axes.ts';
import { live } from './bake.ts';
import { buildBrows, buildHair, buildHatHair, lockHide } from './hair.ts';
import { buildHat, covers, hatted } from './hats.ts';
import { cyl, M } from './materials.ts';
import { buildOtherInstruments } from './others.ts';
import { pleats, ribbon, sheet } from './ribbon.ts';
import { PersonRig } from './rig.ts';
import { bristle, COMB, hairy } from './strands.ts';
import { Clay, egg, skinOf, smooth, toGeometry, type Field, type V3 } from './sculpt.ts';
import { FINE, hairMaterial, velvetMaterial } from './surface.ts';

type Dresser = (p: PersonRig, look: CharacterLook) => void;
const CELL = FINE ? 0.014 : 0.019;

/** Sews something onto the chest, where it moves with the body. */
const wear = (p: PersonRig, field: Field, color: number | ((x: number, y: number, z: number) => number), lo: V3, hi: V3, finish = 0.85, cell = CELL) => {
  const [c, one] = [new THREE.Color(), typeof color === 'number'];
  if (one) c.setHex(color as number);
  p.worn.push(
    skinOf(field, lo, hi, cell, {
      color: (o, x, y, z) => {
        if (one) o.copy(c);
        else o.setHex((color as (x: number, y: number, z: number) => number)(x, y, z));
        if (o.r + o.g + o.b > 1.9) o.multiplyScalar(0.65);
      },
      finish,
      depth: 0.8,
    }),
  );
};
/** A row of points down the front of the shirt, lifted off it a little. */
const down = (p: PersonRig, x: (t: number) => number, from: number, to: number, lift: number, steps = 8, facing = 1): V3[] =>
  Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps;
    const y = from + (to - from) * t;
    return [x(t), y, p.front(x(t), y, facing) + lift * facing] as V3;
  });
const chain = (c: Clay, pts: V3[], r: number, k = 0.01): Clay => {
  for (let i = 1; i < pts.length; i++) c.tube(pts[i - 1]!, pts[i]!, r, r, k);
  return c;
};

/** Gathered at the shoulders and wide at the hem, with folds that deepen on the way down. */
function capeGeometry(color: number): THREE.PlaneGeometry {
  const g = new THREE.PlaneGeometry(0.8, 1.12, 34, 14);
  const p = g.attributes.position!;
  const c = new THREE.Color(color);
  const [colors, finish]: [number[], number[]] = [[], []];
  for (let i = 0; i < p.count; i++) {
    const across = p.getX(i) / 0.4;
    // Deep in a fold it is darker, and nothing but the points can say so.
    const k = 0.72 + 0.28 * Math.sin(across * 11);
    colors.push(c.r * k, c.g * k, c.b * k);
    finish.push(0.6);
    const low = 0.5 - p.getY(i) / 1.12;
    p.setXYZ(i, p.getX(i) * (0.56 + low * 0.72), p.getY(i), Math.sin(across * 11) * 0.034 * smooth(0, 0.5, low) + across * across * 0.09 * (1 - low));
  }
  g.computeVertexNormals();
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  g.setAttribute('finish', new THREE.Float32BufferAttribute(finish, 1));
  return g;
}

/** Loops in a starched ruff. */
const RUFF_LOOPS = 19;

const PARTS: Partial<Record<PartName, Dresser>> = {
  mane: (p, o) => {
    for (let i = 0; i < 7; i++) {
      const a = ((i / 6) * 2 - 1) * 2.05;
      const g = live(new THREE.Group());
      g.position.set(Math.sin(a) * 0.125, 0.235, -Math.cos(a) * 0.11 - 0.015);
      const lock = hairy(new THREE.Mesh(toGeometry(lockHide(o.hair, i * 1.7)), hairMaterial()));
      lock.rotation.y = Math.PI - a;
      lock.castShadow = true;
      g.add(live(lock));
      p.head.add(g);
      p.hairs.push({ group: g, a });
    }
  },
  cape: (p, o) => {
    const c = new THREE.Mesh(capeGeometry(o.cape ?? 0x5a1fa0), velvetMaterial());
    c.position.set(0, 0.02, -0.175);
    c.castShadow = true;
    p.body.add(live(c));
    p.cape = c;
    p.capeRest = new Float32Array(c.geometry.attributes.position!.array);
    // Rolled over the shoulders and drawn together under the clasp.
    for (const s of [-1, 1]) {
      const knot = new Clay();
      chain(
        knot,
        [
          [s * 0.17, 0.545, -0.12],
          [s * 0.135, 0.6, -0.04],
          [s * 0.105, 0.6, 0.035],
          [s * 0.06, 0.578, p.front(s * 0.06, 0.55) + 0.012],
          [s * 0.008, 0.55, p.front(0, 0.55) + 0.016],
        ],
        0.019,
        0.02,
      );
      wear(p, knot.at, o.cape ?? 0x5a1fa0, [-0.22, 0.5, -0.16], [0.22, 0.66, 0.18], 0.9);
    }
    const clasp = p.front(0, 0.55) + 0.036;
    wear(p, egg([0, 0.55, clasp], [0.02, 0.02, 0.012]), 0xe0ab38, [-0.04, 0.51, clasp - 0.03], [0.04, 0.59, clasp + 0.03], 0.3, 0.006);
  },
  belt: (p, o) => {
    const w = o.wide ?? 1;
    const at = o.parts.includes('gown') ? 0.055 : -0.005;
    const f: Field = (x, y, z) => {
      const r = Math.hypot(x / (0.166 * w), (z - 0.004) / 0.135);
      return Math.max(Math.abs((r - 1) * 0.14) - 0.012, Math.abs(y - at) - 0.022) * 0.85 - 0.003;
    };
    wear(p, f, 0x2a1c18, [-0.24 * w, at - 0.05, -0.19], [0.24 * w, at + 0.05, 0.19], 0.5);
    const buckle: Field = (x, y, z) => {
      const q = Math.max(Math.abs(x) - 0.052, Math.abs(y - at) - 0.036);
      return Math.max(q, Math.abs(z - 0.158) - 0.01, -(q + 0.013)) * 0.9 - 0.002;
    };
    wear(p, buckle, 0xe0ab38, [-0.08, at - 0.06, 0.13], [0.08, at + 0.06, 0.19], 0.28, 0.0085);
  },
  boa: (p, o) => {
    const c = new Clay();
    const pts: V3[] = [];
    for (let i = 0; i <= 12; i++) {
      const a = -2.75 + (i / 12) * 5.5;
      pts.push([Math.sin(a) * 0.185, 0.6 - Math.max(0, Math.cos(a)) * 0.03, Math.cos(a) * 0.13 + 0.01]);
    }
    chain(c, pts, 0.04, 0.03);
    chain(c, [[-0.075, 0.55, 0.14], ...down(p, (t) => -0.075 - t * 0.075, 0.47, 0.02, 0.035, 4)], 0.036, 0.03);
    chain(c, [[0.075, 0.55, 0.14], ...down(p, (t) => 0.08 + t * 0.06, 0.47, 0.2, 0.035, 3)], 0.036, 0.03);
    // Down over a soft core, every feather its own way.
    const color = new THREE.Color(o.boa ?? 0xff5fa8).multiplyScalar(0.7);
    const core = skinOf(c.at, [-0.28, -0.06, -0.2], [0.28, 0.7, 0.27], CELL, { color: (q) => q.copy(color), finish: 0.97, depth: 0.8 });
    p.worn.push(bristle(core, { way: COMB.swirl, thick: 6, long: 0.036, wide: 0.006, lift: 0.7, wild: 0.6, curl: 0.3, middle: [0, 0.35, 0] }));
  },
  collar: (p, o) => {
    // Two long wings lying on the shoulders, and a stand at the neck.
    const c = new Clay().add((x, y, z) => Math.max(Math.abs(Math.hypot(x, z + 0.004) - 0.088) - 0.006, Math.abs(y - 0.615) - 0.024 + z * 0.05, z - 0.075) * 0.85 - 0.003);
    for (const s of [-1, 1]) {
      const tip: V3 = [s * 0.165, 0.47, p.front(s * 0.165, 0.47) + 0.014];
      for (let i = 0; i <= 5; i++) {
        const q = i / 5;
        const from: V3 = [s * (0.05 + q * 0.045), 0.575 + q * 0.05, 0.088 - q * 0.075];
        c.tube(from, tip, 0.012, 0.0055, 0.012);
      }
    }
    wear(p, c.at, o.collar ?? 0xd8321e, [-0.21, 0.43, -0.12], [0.21, 0.67, 0.2], 0.55, CELL * 0.8);
  },
  ruff: (p) => {
    // In three layers that never line up. Dull enough to take felt and not twill.
    for (const [i, up, wide] of [
      [0, 0.602, 0.196],
      [1, 0.632, 0.186],
      [2, 0.66, 0.168],
    ] as const)
      p.worn.push(pleats(RUFF_LOOPS, up, 0.062, wide, 0.017, i * 1.9, 0xb9b09f, 0.9));
  },
  beads: (p) => {
    const c = new Clay();
    const at: V3[] = [];
    for (let i = 0; i <= 18; i++) {
      const a = (i / 18 - 0.5) * 2.7;
      const [x, y] = [Math.sin(a) * 0.115, 0.545 - Math.cos(a) * 0.13];
      const q: V3 = [x, y, p.front(x, y) + 0.012];
      at.push(q);
      c.blob(q, 0.0165, 0.001);
    }
    const colors = [0xc92a24, 0xe0ab38, 0x20a6b0];
    wear(
      p,
      c.at,
      (x, y) => colors[at.reduce((best, q, i) => (Math.hypot(q[0] - x, q[1] - y) < Math.hypot(at[best]![0] - x, at[best]![1] - y) ? i : best), 0) % 3]!,
      [-0.15, 0.37, 0],
      [0.15, 0.62, 0.3],
      0.28,
      CELL * 0.65,
    );
  },
  tie: (p, o) => {
    const main = o.tie ?? 0xa3182c;
    wear(p, new Clay().blob([0, 0.553, p.front(0, 0.545) + 0.012], [0.021, 0.021, 0.015], 0.006).at, main, [-0.05, 0.51, 0.05], [0.05, 0.6, 0.2], 0.55, CELL * 0.6);
    p.worn.push(
      sheet(
        8,
        40,
        (u, v) => {
          const half = (0.013 + v * 0.026) * (v > 0.92 ? (1 - v) / 0.08 : 1);
          const [x, y] = [(u * 2 - 1) * half + Math.sin(v * 3) * 0.006, 0.55 - v * 0.38];
          return [x, y, p.front(x, y) + 0.012 - (u * 2 - 1) ** 2 * 0.006];
        },
        (u, v) => (Math.sin(v * 95 + u * 5) > 0.5 ? 0xd9b45a : main),
        0.55,
      ),
    );
  },
  braces: (p) => {
    for (const s of [-1, 1]) {
      p.worn.push(
        ribbon(
          [
            ...down(p, (t) => s * (0.115 - t * 0.003), -0.03, 0.52, 0.004, 9),
            [s * 0.112, p.top(s * 0.112) + 0.002, -0.01],
            ...down(p, (t) => s * (0.105 - t * 0.09), 0.5, 0.02, 0.004, 6, -1),
          ],
          0.034,
          0xa81f1a,
          0xa81f1a,
          p.lift,
        ),
      );
    }
  },
  apron: (p) => {
    const spots: V3[] = [
      [0.06, 0.02, 0.026],
      [-0.08, -0.12, 0.018],
      [0.1, -0.2, 0.013],
      [-0.03, 0.2, 0.011],
    ];
    const belly = p.front(0, 0.12) + 0.012;
    const at = (u: number, v: number): V3 => {
      const y = 0.45 - v * 0.86;
      const half = y > 0.12 ? 0.105 + smooth(0.3, 0.12, y) * 0.1 : 0.205;
      const x = (u * 2 - 1) * half;
      const z = y > 0.1 ? p.front(x, y) + 0.012 : belly - x * x * 2.4 + Math.sin(x * 46) * 0.011 * smooth(0.1, -0.3, y);
      return [x, y, z];
    };
    p.worn.push(
      sheet(
        22,
        30,
        at,
        (u, v) => {
          const [x, y] = at(u, v);
          return spots.some(([a, b, r]) => Math.hypot(x - a, y - b) < r) ? 0x9a3420 : u < 0.03 || u > 0.97 || v > 0.98 || v < 0.02 ? 0x8f887a : 0xc4bdab;
        },
        0.95,
      ),
    );
    for (const s of [-1, 1])
      p.worn.push(
        ribbon(
          [
            [s * 0.1, 0.44, p.front(s * 0.1, 0.44) + 0.012],
            [s * 0.1, 0.52, p.front(s * 0.1, 0.52) + 0.01],
            [s * 0.085, p.top(s * 0.085) + 0.004, -0.01],
            [s * 0.04, 0.575, -0.1],
          ],
          0.022,
          0xb8b1a0,
        ),
      );
  },
  secondkid: (p) => {
    // Somebody else lives in this coat, and they can see you.
    const z = p.front(0, 0.13);
    wear(p, egg([0, 0.13, z - 0.004], [0.075, 0.032, 0.02]), 0x0c090b, [-0.09, 0.08, z - 0.04], [0.09, 0.18, z + 0.03], 0.95, 0.009);
    const eyes = new Clay().blob([-0.029, 0.13, z + 0.004], 0.0215, 0.001).blob([0.029, 0.13, z + 0.004], 0.0215, 0.001);
    wear(
      p,
      eyes.at,
      (x, y) => (Math.hypot(Math.abs(x) - 0.026, y - 0.128) < 0.0095 ? 0x120d0f : 0xe2dccf),
      [-0.06, 0.1, z - 0.02],
      [0.06, 0.16, z + 0.035],
      0.25,
      0.0055,
    );
  },
};

function dressPerson(scene: THREE.Scene, look: CharacterLook): PersonRig {
  const rig = new PersonRig(scene, look);
  if (!covers(look)) rig.locks.push(buildBrows(look, rig.traits));
  if (hatted(look)) rig.locks.push(buildHatHair(look));
  for (const part of look.parts) {
    rig.locks.push(...buildHair(part, look));
    buildHat(part, rig, look);
    PARTS[part]?.(rig, look);
    if (part === 'curtain') rig.hideFace();
  }
  return rig;
}

/** Builds one bandmate and puts them at their gear. OTHER is always the same person, whoever else is in the band. */
export function mountPlayer(scene: THREE.Scene, k: PlayerKind, cast: Cast): PersonRig {
  const { look } = cast[k];
  const rig = k === 'other' ? dressPerson(scene, { ...look, parts: ['bowler', 'handlebar'] }) : dressPerson(scene, look);
  const [sx, sz] = GEAR[k].stand;
  rig.root.position.set(sx, k === 'drums' ? 0.4 : 0, sz);
  if (k === 'guitar' || k === 'bass') {
    const axe = live(guitarMesh(look.axe ?? 0xf0c21a, k === 'bass'));
    const y = k === 'bass' ? 0.03 : 0.08;
    axe.position.set(-0.07, y, Math.max(rig.front(-0.1, y + 0.05), rig.front(0.06, y + 0.06)) + 0.045);
    axe.rotation.set(-0.06, 0.12, k === 'bass' ? 0.34 : 0.3);
    rig.body.add(axe);
    rig.axe = axe;
    strapFor(rig, axe);
  } else if (k === 'drums') {
    for (const arm of rig.arms) {
      const stick = cyl(0.0055, 0.0085, 0.41, M.wood, 0, 0.19, 0.03, 8);
      stick.rotation.z = arm.s * 0.12;
      const bead = new THREE.Mesh(new THREE.SphereGeometry(0.0095, 8, 6), M.wood);
      bead.position.set(-arm.s * 0.025, 0.4, 0.03);
      arm.end.add(stick, bead);
    }
  } else if (k === 'other') {
    // A bow tie. OTHER came prepared.
    const z = rig.front(0, 0.55) + 0.012;
    const bow = new Clay().blob([0, 0.557, z], [0.013, 0.014, 0.012], 0.006);
    for (const s of [-1, 1]) bow.tube([s * 0.01, 0.557, z], [s * 0.05, 0.557, z - 0.012], 0.009, 0.024, 0.006);
    wear(rig, bow.at, 0x1c1a20, [-0.09, 0.52, z - 0.05], [0.09, 0.6, z + 0.03], 0.5, 0.008);
    rig.otherAxes = buildOtherInstruments(rig);
    for (const grp of Object.values(rig.otherAxes)) {
      grp.visible = false;
      rig.body.add(live(grp));
    }
  }
  rig.finish();
  return rig;
}
