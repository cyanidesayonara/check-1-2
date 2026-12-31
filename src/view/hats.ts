// Everything worn on a head that is not hair. Felt and wool are sculpted onto the skull, metal is a mesh of its own.

import * as THREE from 'three';
import type { CharacterLook, PartName } from '../sim/roster.ts';
import { EYE } from './heads.ts';
import { live } from './bake.ts';
import { box, cyl, M, std } from './materials.ts';
import type { PersonRig } from './rig.ts';
import { ball, ring } from './shapes.ts';
import { Clay, egg, skinOf, smooth, toGeometry, tube, type Field, type V3 } from './sculpt.ts';
import { clayMaterial, FINE } from './surface.ts';

const CELL = FINE ? 0.0125 : 0.0175;
type HatBuilder = (p: PersonRig, look: CharacterLook) => void;

const felt = (p: PersonRig, field: Field, color: number, lo: V3, hi: V3, finish = 0.92, cell = CELL) => {
  const c = new THREE.Color(color);
  if (c.r + c.g + c.b > 1.9) c.multiplyScalar(0.65);
  p.locks.push(
    skinOf(field, lo, hi, cell, {
      color: (o) => {
        o.copy(c);
      },
      finish,
      depth: 0.8,
    }),
  );
};
const metal = (p: PersonRig, field: Field, color: number, lo: V3, hi: V3, finish: number, cell = CELL) => {
  const c = new THREE.Color(color);
  const m = live(
    new THREE.Mesh(
      toGeometry(
        skinOf(field, lo, hi, cell, {
          color: (o) => {
            o.copy(c);
          },
          finish,
          depth: 0.8,
        }),
      ),
      clayMaterial(null, 0.8),
    ),
  );
  m.castShadow = true;
  p.head.add(m);
};

/** A round slab with soft edges between two heights, wider at the top by lean. */
const drum =
  (r: number, lo: number, hi: number, lean = 0, soft = 0.012): Field =>
  (x, y, z) => {
    const [dr, dy] = [Math.hypot(x, z / 1.05) - r - (y - lo) * lean + soft, Math.abs(y - (lo + hi) / 2) - (hi - lo) / 2 + soft];
    return Math.hypot(Math.max(0, dr), Math.max(0, dy)) + Math.min(0, Math.max(dr, dy)) - soft;
  };
/** A brim: side lifts the edge over the ears and front drops it over the eyes. */
const brim =
  (y0: number, r: number, side: number, front: number): Field =>
  (x, y, z) => {
    const lift = y0 + x * x * side - z * Math.abs(z) * front;
    return (Math.hypot(Math.max(0, Math.hypot(x, z / 1.08) - r), y - lift) - 0.0125) * 0.8;
  };

const HATS: Partial<Record<PartName, HatBuilder>> = {
  tophat: (p) => {
    const crown = new Clay()
      .add(drum(0.156, 0.225, 0.62, 0.07))
      .add(brim(0.232, 0.265, 0.75, 0.35), 0.02)
      .rough((x, y, z) => Math.sin(y * 31 + Math.sin(x * 20 + z * 12) * 1.6) * 0.0035 * smooth(0.27, 0.4, y));
    felt(p, crown.at, 0x201e25, [-0.33, 0.17, -0.34], [0.33, 0.65, 0.34], 0.5);
    felt(p, drum(0.166, 0.247, 0.305, 0.07, 0.006), 0xa3182c, [-0.2, 0.23, -0.2], [0.2, 0.32, 0.2], 0.86);
    p.head.add(box(0.05, 0.07, 0.006, std(0xe9dfc4, 0.9), 0.135, 0.3, 0.13, false));
  },
  bowler: (p) => {
    const c = new Clay()
      .blob([0, 0.265, -0.01], [0.152, 0.135, 0.158], 0.02)
      .slice([0, 0.258, 0], [0, -1, 0])
      .add(brim(0.262, 0.2, 0.9, -0.5), 0.02);
    felt(p, c.at, 0x232026, [-0.26, 0.21, -0.27], [0.26, 0.43, 0.27], 0.86);
    felt(p, drum(0.158, 0.272, 0.302, -0.05, 0.005), 0x5a1722, [-0.19, 0.25, -0.19], [0.19, 0.32, 0.19], 0.86);
  },
  fedora: (p, o) => {
    const c = new Clay().add(drum(0.166, 0.225, 0.405, -0.16, 0.03)).carve(tube([0, 0.425, -0.14], [0, 0.405, 0.12], 0.035, 0.03), 0.04);
    for (const s of [-1, 1]) c.carve(egg([s * 0.118, 0.385, 0.13], [0.04, 0.055, 0.045]), 0.035);
    c.add(brim(0.232, 0.275, 0.5, 0.62), 0.025);
    felt(p, c.at, o.hat ?? 0x6a5232, [-0.32, 0.15, -0.33], [0.32, 0.43, 0.33]);
    felt(p, drum(0.169, 0.245, 0.283, -0.16, 0.005), 0x2a1c14, [-0.2, 0.23, -0.2], [0.2, 0.3, 0.2], 0.86);
  },
  chef: (p) => {
    felt(p, drum(0.17, 0.21, 0.36, 0.02), 0xf0ebde, [-0.2, 0.19, -0.2], [0.2, 0.38, 0.2]);
    const puff = new Clay().blob([0.01, 0.465, -0.015], [0.225, 0.115, 0.215], 0.03).tube([0, 0.35, 0], [0, 0.42, 0], 0.15, 0.17, 0.03);
    puff.rough((x, y, z) => Math.abs(Math.sin(Math.atan2(x, z) * 9 + Math.sin(y * 21) * 0.5)) * 0.022 * smooth(0.6, 0.46, y));
    felt(p, puff.at, 0xf0ebde, [-0.27, 0.33, -0.27], [0.28, 0.62, 0.26]);
  },
  wizard: (p, o) => {
    const c = new Clay()
      .tube([0, 0.24, -0.01], [0.02, 0.5, -0.04], 0.16, 0.085, 0.03)
      .tube([0.02, 0.5, -0.04], [0.1, 0.63, -0.06], 0.085, 0.04, 0.03)
      .tube([0.1, 0.63, -0.06], [0.2, 0.63, -0.02], 0.04, 0.008, 0.03)
      .slice([0, 0.232, 0], [0, -1, 0])
      .add(brim(0.235, 0.3, 0.12, 0.3), 0.03)
      .rough((x, y, z) => Math.sin(y * 47 + Math.sin(x * 17 + z * 21) * 1.8) * 0.0065 * smooth(0.27, 0.36, y));
    const main = new THREE.Color(o.hat ?? 0x2b2f86);
    const gold = new THREE.Color(0xe9b838);
    const spots: V3[] = [
      [0.07, 0.35, 0.125],
      [-0.07, 0.42, 0.075],
      [0.03, 0.52, 0.045],
      [-0.1, 0.31, 0.105],
      [0.12, 0.42, 0.02],
      [0.0, 0.3, 0.155],
    ];
    p.locks.push(
      skinOf(c.at, [-0.35, 0.18, -0.36], [0.35, 0.7, 0.36], CELL, {
        color: (q, x, y, z) => {
          q.copy(spots.some(([a, b, d], i) => Math.hypot(x - a, y - b, z - d) < 0.017 + (i % 3) * 0.006) ? gold : main);
        },
        finish: 0.86,
        depth: 0.8,
      }),
    );
  },
  viking: (p) => {
    const shell = new Clay().blob([0, 0.185, -0.012], [0.178, 0.185, 0.186], 0.02).slice([0, 0.2, 0], [0, -1, 0]);
    metal(p, shell.at, 0x8f939e, [-0.2, 0.18, -0.21], [0.2, 0.39, 0.2], 0.36);
    const trim = new Clay()
      .add(drum(0.186, 0.192, 0.228, 0, 0.006))
      .tube([0, 0.21, 0.186], [0, 0.375, 0.02], 0.014, 0.014, 0.01)
      .tube([0, 0.21, 0.192], [0, 0.13, 0.195], 0.015, 0.011, 0.008);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + 0.3;
      trim.blob([Math.sin(a) * 0.186, 0.21, Math.cos(a) * 0.195], 0.013, 0.002);
    }
    metal(p, trim.at, 0xc9993a, [-0.21, 0.11, -0.23], [0.21, 0.41, 0.23], 0.34, CELL * 0.55);
    const horns = new Clay();
    for (const s of [-1, 1]) {
      const pts: V3[] = [
        [s * 0.155, 0.27, -0.01],
        [s * 0.245, 0.285, -0.005],
        [s * 0.305, 0.345, 0.0],
        [s * 0.315, 0.44, 0.01],
      ];
      [0.05, 0.043, 0.028].forEach((r, i) => horns.tube(pts[i]!, pts[i + 1]!, r, [0.043, 0.028, 0.003][i]!, 0.012));
    }
    felt(p, horns.rough((x, y) => Math.sin(Math.hypot(Math.abs(x) - 0.1, y - 0.45) * 190) * 0.0018).at, 0xcfc2a2, [-0.36, 0.2, -0.08], [0.36, 0.47, 0.08], 0.5);
  },
  crown: (p) => {
    const f: Field = (x, y, z) => {
      const a = Math.atan2(x, z + 0.02);
      const top = 0.36 + 0.055 * Math.abs((((a / Math.PI) * 4.5 + 9) % 1) - 0.5) * 2;
      return Math.max(Math.abs(Math.hypot(x, z + 0.02) - 0.132 - (y - 0.3) * 0.2) - 0.007, y - top, 0.295 - y) * 0.8;
    };
    metal(p, f, 0xe0ab38, [-0.19, 0.28, -0.2], [0.19, 0.44, 0.16], 0.24, CELL * 0.7);
    for (let i = 0; i < 9; i++) {
      const a = ((i + 0.5) / 9) * Math.PI * 2;
      p.head.add(ball(0.011, i % 2 ? M.red : std(0x2a6fd0, 0.15), Math.sin(a) * 0.143, 0.325, Math.cos(a) * 0.143 - 0.02));
    }
  },
  knight: (p, o) => {
    const c = new Clay()
      .blob([0, 0.17, -0.005], [0.178, 0.2, 0.19], 0.03)
      .tube([0, 0.13, 0.0], [0, -0.04, 0.0], 0.176, 0.15, 0.03)
      .slice([0, -0.075, 0], [0, -1, 0])
      .tube([0, 0.3, 0.13], [0, -0.02, 0.185], 0.012, 0.02, 0.03);
    c.add(drum(0.19, -0.09, -0.06, 0, 0.006), 0.01);
    c.carve((x, y, z) => Math.max(Math.abs(y - 0.165 - Math.abs(x) * 0.12) - 0.011, Math.abs(Math.abs(x) - 0.066) - 0.052, 0.05 - z), 0.006);
    for (const s of [-1, 1])
      for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) c.carve(egg([s * (0.045 + i * 0.026), 0.055 - j * 0.03, 0.17 - i * 0.012], [0.007, 0.007, 0.04]), 0.003);
    metal(p, c.at, 0x9298a4, [-0.21, -0.11, -0.22], [0.21, 0.39, 0.23], 0.34, CELL * 0.85);
    felt(p, egg([0, 0.12, 0.0], [0.15, 0.18, 0.155]), 0x0a090c, [-0.17, -0.08, -0.17], [0.17, 0.31, 0.17]);
    for (const s of [-1, 1]) p.head.add(cyl(0.024, 0.024, 0.02, M.brass, s * 0.18, 0.16, 0.01, 14).rotateZ(Math.PI / 2));
    const plume = new Clay();
    let at: V3 = [0, 0.35, 0.02];
    for (let i = 1; i <= 7; i++) {
      const a = i * 0.36;
      const next: V3 = [0, 0.37 + Math.sin(a) * 0.15, 0.02 - i * 0.052];
      plume.tube(at, next, 0.024 + i * 0.006, 0.03 + i * 0.006, 0.03);
      at = next;
    }
    felt(p, plume.rough((x, y, z) => Math.abs(Math.sin(z * 90 + y * 60 + Math.abs(x) * 60)) * 0.016).at, o.hair, [-0.12, 0.26, -0.45], [0.12, 0.62, 0.1], 0.9);
    p.hideFace();
  },
  pigeon: (p) => {
    const gray = new THREE.Color(0x8f95a6);
    const neck = new THREE.Color(0x2f9a74);
    const plum = new THREE.Color(0x8a4f96);
    const c = new Clay()
      .blob([0, 0.2, -0.01], [0.215, 0.235, 0.235], 0.05)
      .tube([0, 0.1, -0.01], [0, -0.1, -0.02], 0.2, 0.17, 0.08)
      .blob([0, 0.17, 0.19], [0.085, 0.07, 0.07], 0.06);
    c.rough((x, y, z) => Math.max(0, Math.sin(y * 105 + Math.sin(Math.atan2(x, z) * 17) * 1.7)) * 0.0055 * smooth(0.18, 0.0, y));
    p.locks.push(
      skinOf(c.at, [-0.26, -0.29, -0.28], [0.26, 0.47, 0.3], CELL * 1.1, {
        color: (o, x, y) => {
          o.copy(gray)
            .lerp(neck, smooth(0.07, -0.03, y) * 0.8)
            .lerp(plum, smooth(-0.02, -0.1, y + Math.sin(x * 21) * 0.02) * 0.8);
        },
        finish: 0.62,
        depth: 0.8,
      }),
    );
    const beak = new Clay()
      .tube([0, 0.165, 0.22], [0, 0.125, 0.375], 0.045, 0.02, 0.02)
      .tube([0, 0.125, 0.375], [0, 0.085, 0.395], 0.02, 0.006, 0.015)
      .carve((_x, y, z) => Math.max(Math.abs(y - 0.128 + (z - 0.24) * 0.2) - 0.003, 0.22 - z), 0.004);
    felt(p, beak.at, 0xd98a28, [-0.07, 0.06, 0.18], [0.07, 0.23, 0.42], 0.4, CELL * 0.8);
    const cere = new Clay();
    for (const s of [-1, 1]) cere.blob([s * 0.02, 0.208, 0.262], [0.027, 0.019, 0.032], 0.012);
    felt(p, cere.at, 0xe2dcd2, [-0.07, 0.17, 0.2], [0.07, 0.24, 0.31], 0.7, CELL * 0.8);
    for (const s of [-1, 1]) {
      const eye = [
        ball(0.05, std(0xc9b8b4, 0.6), s * 0.17, 0.25, 0.115, 0.6, 1, 1),
        ball(0.041, std(0xe8641a, 0.2), s * 0.182, 0.25, 0.122, 0.6, 1, 1),
        ball(0.021, std(0x0d0a0c, 0.1), s * 0.2, 0.251, 0.131),
        ball(0.006, std(0xffffff, 0.1, { emissive: 0x999999 }), s * 0.214, 0.26, 0.143),
      ];
      p.head.add(...eye);
    }
    p.hideFace();
  },
  snorkel: (p) => {
    const hood = new Clay()
      .blob([0, 0.158, -0.018], [0.171, 0.178, 0.178], 0.03)
      .tube([0, 0.05, -0.03], [0, -0.09, -0.03], 0.135, 0.09, 0.06)
      .carve(egg([0, 0.085, 0.17], [0.112, 0.155, 0.12]), 0.02);
    felt(p, hood.at, 0xd9ae18, [-0.2, -0.17, -0.22], [0.2, 0.36, 0.18], 0.36);
    // The mask is pushed up on the forehead, so there is a face to read under it.
    const frame: Field = (x, y, z) => {
      const [u, v] = [Math.abs(x) / 0.135, (y - 0.275) / 0.056];
      const q = (u ** 4 + v ** 4) ** 0.25;
      const bow = 0.155 - x * x * 3.4 - (y - 0.275) * 0.75;
      return Math.max(Math.abs(q - 0.92) * 0.056 - 0.009, Math.abs(z - bow) - 0.02) * 0.8;
    };
    felt(p, frame, 0x1d1b20, [-0.15, 0.21, 0.04], [0.15, 0.345, 0.24], 0.5, CELL * 0.75);
    const pane: Field = (x, y, z) => {
      const [u, v] = [Math.abs(x) / 0.135, (y - 0.275) / 0.056];
      return Math.max(((u ** 4 + v ** 4) ** 0.25 - 0.95) * 0.056, Math.abs(z - (0.155 - x * x * 3.4 - (y - 0.275) * 0.75)) - 0.017) * 0.8;
    };
    felt(p, pane, 0x3f8a96, [-0.15, 0.21, 0.04], [0.15, 0.345, 0.22], 0.06);
    const pipe = new Clay()
      .tube([0.045, 0.03, 0.175], [0.15, 0.03, 0.115], 0.013, 0.014, 0.01)
      .tube([0.15, 0.03, 0.115], [0.205, 0.1, 0.045], 0.015, 0.015, 0.01)
      .tube([0.205, 0.1, 0.045], [0.215, 0.44, -0.03], 0.016, 0.016, 0.01);
    felt(p, pipe.at, 0x20b6c0, [0.02, 0, -0.06], [0.25, 0.47, 0.2], 0.4, CELL * 0.8);
    p.head.add(cyl(0.022, 0.022, 0.05, M.red, 0.215, 0.45, -0.032, 12));
  },
  headband: (p, o) => {
    const f: Field = (x, y, z) =>
      (Math.hypot(Math.max(0, Math.abs(Math.hypot(x / 0.97, z + 0.018) - 0.187) - 0.002), Math.max(0, Math.abs(y - 0.232 - z * 0.05) - 0.017)) - 0.007) * 0.9;
    felt(p, f, o.band ?? 0xf2ecdc, [-0.21, 0.18, -0.23], [0.21, 0.28, 0.2], 0.95);
  },
  shades: (p) => {
    const f: Field = (x, y, z) => {
      const u = Math.abs(x);
      const bow = 0.182 - x * x * 3.4;
      const lens = Math.max(Math.abs(u - 0.066) - 0.05 - (y - EYE.y) * 0.16, Math.abs(y - EYE.y + 0.002) - 0.031, Math.abs(z - bow) - 0.005);
      const bridge = Math.max(u - 0.03, Math.abs(y - EYE.y - 0.017) - 0.006, Math.abs(z - bow) - 0.005);
      const arm = Math.max(Math.abs(u - 0.151) - 0.005, Math.abs(y - EYE.y - 0.016) - 0.007, Math.abs(z - 0.045) - 0.062);
      return (Math.min(lens, bridge, arm) - 0.003) * 0.85;
    };
    felt(p, f, 0x141218, [-0.18, 0.1, -0.03], [0.18, 0.22, 0.19], 0.08, CELL * 0.6);
  },
  glasses: (p) => {
    for (const s of [-1, 1]) {
      const rim = ring(0.047, 0.0055, std(0x1a1614, 0.3), s * 0.061, EYE.y - 0.003, 0.165);
      rim.rotation.y = s * 0.2;
      const pane = new THREE.Mesh(new THREE.CircleGeometry(0.045, 24), std(0xdff0ff, 0.05, { transparent: true, opacity: 0.16 }));
      pane.position.copy(rim.position);
      pane.rotation.copy(rim.rotation);
      const arm = box(0.005, 0.007, 0.15, std(0x1a1614, 0.3), s * 0.138, EYE.y + 0.006, 0.082, false);
      arm.rotation.y = s * -0.38;
      p.head.add(rim, pane, arm);
    }
    p.head.add(box(0.03, 0.006, 0.006, std(0x1a1614, 0.3), 0, EYE.y + 0.004, 0.17, false));
  },
  monocle: (p) => {
    p.head.add(ring(0.045, 0.006, M.brass, EYE.x + 0.002, EYE.y - 0.002, 0.162));
    const pane = new THREE.Mesh(new THREE.CircleGeometry(0.044, 24), std(0xdff0ff, 0.05, { transparent: true, opacity: 0.18 }));
    pane.position.set(EYE.x + 0.002, EYE.y - 0.002, 0.161);
    p.head.add(pane);
    for (let i = 0; i < 9; i++) {
      const q = i / 8;
      p.head.add(ball(0.0042, M.brass, 0.105 + Math.sin(q * 2.4) * 0.024, 0.145 - q * 0.23, 0.155 - q * 0.09));
    }
  },
  patch: (p) => {
    const c = new Clay().blob([EYE.x, EYE.y, 0.143], [0.047, 0.042, 0.022], 0.01);
    const skull = egg([0, 0.158, -0.018], [0.152, 0.17, 0.164]);
    c.add((x, y, z) => Math.max(Math.abs(skull(x, y, z) - 0.004) - 0.0065, Math.abs(y - 0.186 + x * 0.55) * 0.87 - 0.009) * 0.9, 0.004);
    felt(p, c.at, 0x1a171b, [-0.2, 0.06, -0.22], [0.2, 0.34, 0.19], 0.6, CELL * 0.75);
    p.face.eyes[1].visible = false;
  },
};

export function buildHat(part: PartName, p: PersonRig, look: CharacterLook): void {
  HATS[part]?.(p, look);
}
/** Heads with no face to put brows on. */
export const covers = (look: CharacterLook): boolean => look.parts.some((q) => q === 'knight' || q === 'pigeon' || q === 'curtain');
export const hatted = (look: CharacterLook): boolean => look.parts.some((q) => ['tophat', 'bowler', 'fedora', 'chef', 'wizard', 'viking'].includes(q));
