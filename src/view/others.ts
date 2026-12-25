// What comes out of the mystery case: accordion, harmonica, theremin or keytar.

import * as THREE from 'three';
import type { OtherInstrument } from '../sim/roster.ts';
import { live } from './bake.ts';
import { box, cyl, M, std } from './materials.ts';
import type { PersonRig } from './rig.ts';
import { ring } from './shapes.ts';

export function buildOtherInstruments(p: PersonRig): Record<OtherInstrument, THREE.Group> {
  const pearl = std(0xc4242c, 0.22);
  const ivory = std(0xe9e2d0, 0.35);
  const acc = new THREE.Group();
  const a = new THREE.Group();
  const b = new THREE.Group();
  for (const [side, s] of [
    [a, -1],
    [b, 1],
  ] as const) {
    side.position.x = s * 0.2;
    side.add(box(0.13, 0.42, 0.22, pearl, 0, 0, 0), box(0.012, 0.43, 0.23, M.chrome, -s * 0.062, 0, 0, false));
    for (let i = 0; i < 4; i++) side.add(box(0.07, 0.008, 0.004, M.chrome, 0, -0.12 + i * 0.03, 0.112, false));
  }
  // Keys under the right hand, buttons under the left.
  a.add(box(0.035, 0.38, 0.09, ivory, -0.075, 0, 0.07));
  for (let i = 0; i < 13; i++)
    a.add(
      box(0.037, 0.002, 0.092, M.black, -0.075, -0.18 + i * 0.03, 0.07, false),
      ...(i % 7 === 2 || i % 7 === 6 ? [] : [box(0.02, 0.014, 0.05, M.black, -0.09, -0.165 + i * 0.03, 0.09, false)]),
    );
  for (let i = 0; i < 24; i++) {
    const k = cyl(0.008, 0.008, 0.012, ivory, 0.07, -0.13 + Math.floor(i / 3) * 0.036, 0.02 + (i % 3) * 0.032, 8);
    k.rotation.z = Math.PI / 2;
    b.add(k);
  }
  const bel = new THREE.Group();
  for (let i = 0; i < 9; i++) bel.add(box(0.026, i % 2 ? 0.36 : 0.405, i % 2 ? 0.17 : 0.212, i % 2 ? M.black : std(0x7a1a22, 0.6), -0.13 + i * 0.0325, 0, 0));
  acc.add(live(a), live(b), live(bel));
  acc.position.set(0, 0.2, 0.28);
  p.accordionParts = { a, b, bel };

  const har = new THREE.Group();
  har.add(box(0.15, 0.012, 0.04, M.chrome, 0, 0.012, 0), box(0.155, 0.013, 0.042, std(0x5a2a18, 0.4), 0, 0, 0), box(0.15, 0.012, 0.04, M.chrome, 0, -0.012, 0));
  har.position.set(0, 0.728, 0.235);

  const th = new THREE.Group();
  const loop = ring(0.09, 0.009, M.chrome, -0.36, 0.09, 0);
  loop.rotation.x = Math.PI / 2;
  th.add(
    box(0.5, 0.11, 0.24, M.wood, 0, 0.08, 0),
    box(0.46, 0.012, 0.2, std(0x2a1712, 0.5), 0, 0.141, 0, false),
    cyl(0.008, 0.008, 0.56, M.chrome, 0.21, 0.42, 0, 10),
    cyl(0.014, 0.014, 0.02, M.chrome, 0.21, 0.7, 0, 10),
    cyl(0.018, 0.022, 0.92, M.metal, 0, -0.42, 0, 12),
    cyl(0.17, 0.19, 0.025, M.black, 0, -0.87, 0, 24),
    loop,
  );
  for (let i = 0; i < 4; i++) {
    const k = cyl(0.016, 0.019, 0.02, M.black, -0.15 + i * 0.1, 0.075, 0.128, 14);
    k.rotation.x = Math.PI / 2;
    th.add(k);
  }
  th.position.set(0, 0.04, 0.46);

  const kt = new THREE.Group();
  const shell = std(0xe9e6ef, 0.24);
  kt.add(
    box(0.72, 0.17, 0.05, shell, 0.02, 0, 0),
    box(0.62, 0.105, 0.012, M.black, 0.02, -0.022, 0.027, false),
    box(0.42, 0.055, 0.045, std(0xe0408c, 0.25), 0.57, 0.02, 0),
    box(0.06, 0.09, 0.05, M.black, 0.79, 0.02, 0),
  );
  for (let i = 0; i < 15; i++)
    kt.add(
      box(0.0365, 0.09, 0.012, ivory, -0.265 + i * 0.0395, -0.024, 0.036, false),
      ...(i % 7 === 2 || i % 7 === 6 ? [] : [box(0.02, 0.05, 0.012, M.black, -0.245 + i * 0.0395, -0.002, 0.044, false)]),
    );
  for (let i = 0; i < 5; i++) kt.add(cyl(0.009, 0.009, 0.012, i % 2 ? M.red : M.brass, -0.2 + i * 0.04, 0.06, 0.03, 10).rotateX(Math.PI / 2));
  kt.position.set(-0.05, 0.12, 0.24);
  kt.rotation.z = 0.28;

  return { accordion: acc, harmonica: har, theremin: th, keytar: kt };
}
