// The things on each stage that have no business there. They stand where VENUES says, and they are good to stand behind.

import * as THREE from 'three';
import { FUSE_BOX, VENUES, type VenueId } from '../sim/show.ts';
import { contactShadow } from './body.ts';
import { box, cyl, glowSprite, labelMesh, M, SOFT_GLOW, std } from './materials.ts';
import { ball, cap, cone, ring } from './shapes.ts';

/** A boiler that came with the laundry upstairs. */
function boiler(): THREE.Group {
  const g = new THREE.Group(), copper = std(0xb26a3c, 0.4, { metalness: 0.7 }), rust = std(0x6b3b26, 0.85, { metalness: 0.2 }), brass = std(0xc9a14e, 0.3, { metalness: 0.8 });
  for (const [x, z] of [[-0.22, -0.18], [0.22, -0.18], [0, 0.26]] as const) g.add(cyl(0.035, 0.05, 0.24, M.black, x, 0.12, z, 10));
  g.add(cyl(0.4, 0.4, 1.22, copper, 0, 0.85, 0, 28), ball(0.4, copper, 0, 1.46, 0, 1, 0.42, 1), ball(0.4, rust, 0, 0.24, 0, 1, 0.24, 1));
  for (const y of [0.42, 1.36]) g.add(ring(0.405, 0.022, rust, 0, y, 0).rotateX(Math.PI / 2));
  for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; for (const y of [0.42, 1.36]) g.add(ball(0.018, brass, Math.sin(a) * 0.43, y, Math.cos(a) * 0.43)); }
  // A chimney that goes nowhere, a gauge in the red and a small iron door.
  const pipe = cyl(0.075, 0.075, 0.5, rust, 0.02, 1.78, -0.04, 14), bend = cyl(0.075, 0.075, 0.34, rust, 0.14, 2.06, -0.04, 14);
  bend.rotation.z = -1.0;
  g.add(pipe, bend, cyl(0.12, 0.12, 0.05, M.white, 0.02, 1.16, 0.41, 20).rotateX(Math.PI / 2), ring(0.12, 0.016, brass, 0.02, 1.16, 0.435));
  const needle = box(0.012, 0.09, 0.01, std(0xc92a24), 0.055, 1.18, 0.445, false);
  needle.rotation.z = -0.9;
  g.add(needle, box(0.34, 0.26, 0.05, M.black, 0, 0.7, 0.39), ring(0.05, 0.012, brass, 0.12, 0.7, 0.425));
  for (const x of [-0.08, 0, 0.08]) g.add(box(0.03, 0.13, 0.012, std(0xff7a2a, 0.6, { emissive: 0xff5a10, emissiveIntensity: 1.3 }), x - 0.03, 0.7, 0.418, false));
  return g;
}

/** Tomorrow's stock, stacked by somebody in a hurry. */
function crates(): THREE.Group {
  const g = new THREE.Group(), tints = [0xb4552b, 0x3f6f58, 0xb4552b, 0xc09a3a, 0x3f6f58];
  tints.forEach((tint, i) => {
    const c = new THREE.Group(), mat = std(tint, 0.6), y = 0.17 + i * 0.35;
    for (const s of [-1, 1]) {
      for (const h of [-0.12, 0, 0.12]) c.add(box(0.76, 0.075, 0.03, mat, 0, h, s * 0.27), box(0.03, 0.075, 0.54, mat, s * 0.365, h, 0));
      for (const t of [-1, 1]) c.add(box(0.05, 0.33, 0.05, mat, s * 0.36, 0, t * 0.265));
    }
    c.add(box(0.72, 0.02, 0.52, mat, 0, -0.15, 0));
    for (const x of [-0.24, -0.08, 0.08, 0.24]) for (const z of [-0.13, 0.13]) c.add(cyl(0.056, 0.056, 0.24, std(0x4a2f18, 0.25), x, -0.02, z, 10), cyl(0.02, 0.045, 0.1, std(0x4a2f18, 0.25), x, 0.14, z, 8));
    c.position.set([0, 0.03, -0.03, 0.05, 0.01][i]!, y, [0, 0.02, -0.02, 0, 0.03][i]!);
    c.rotation.y = [0.04, -0.09, 0.07, -0.05, 0.16][i]!;
    g.add(c);
  });
  return g;
}

/** Somebody important to the Ballroom, holding a very small harp. */
function statue(): THREE.Group {
  const g = new THREE.Group(), marble = std(0xe6e1d6, 0.5), shade = std(0xcfc8ba, 0.6), gold = std(0xd8ad4a, 0.32, { metalness: 0.65 });
  g.add(box(0.74, 0.12, 0.74, marble, 0, 0.06, 0), box(0.6, 0.56, 0.6, shade, 0, 0.4, 0), box(0.7, 0.08, 0.7, marble, 0, 0.71, 0), box(0.34, 0.13, 0.01, gold, 0, 0.42, 0.305, false));
  // Drapery: folds around a body that leans on one leg.
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2, fold = cap(0.062, 0.62, i % 2 ? marble : shade);
    fold.position.set(Math.sin(a) * 0.17, 1.1, Math.cos(a) * 0.13);
    fold.rotation.set(Math.cos(a) * 0.09, 0, -Math.sin(a) * 0.09);
    g.add(fold);
  }
  g.add(ball(0.21, marble, 0, 1.5, 0, 1, 1.15, 0.72), ball(0.125, marble, 0.02, 1.86, 0.01, 0.92, 1.12, 1), ball(0.03, marble, 0.02, 1.85, 0.13), cyl(0.055, 0.07, 0.12, marble, 0.01, 1.73, 0, 12));
  for (let i = 0; i < 9; i++) { const a = 0.6 + (i / 8) * 5.1; g.add(ball(0.045, shade, 0.02 + Math.sin(a) * 0.11, 1.95 + (i % 2) * 0.02, Math.cos(a) * 0.11)); }
  const sash = cap(0.05, 0.5, shade), arm = cap(0.05, 0.3, marble), fore = cap(0.045, 0.26, marble), other = cap(0.05, 0.42, marble);
  sash.position.set(0.02, 1.5, 0.12); sash.rotation.z = 0.85;
  arm.position.set(-0.25, 1.5, 0.02); arm.rotation.z = -0.35;
  fore.position.set(-0.24, 1.36, 0.17); fore.rotation.set(1.25, 0, 0.3);
  other.position.set(0.3, 1.76, 0.02); other.rotation.z = 2.65;
  g.add(sash, arm, fore, other, ring(0.085, 0.016, gold, -0.17, 1.47, 0.3), ball(0.05, marble, 0.4, 2.0, 0.02));
  for (const x of [-0.03, 0, 0.03]) g.add(cyl(0.004, 0.004, 0.15, gold, -0.17 + x, 1.47, 0.3, 5));
  return g;
}

/** A palm in a brass pot. It has seen every wedding since the war. */
function palm(): THREE.Group {
  const g = new THREE.Group(), brass = std(0xb98a36, 0.3, { metalness: 0.8 }), bark = std(0x6a4a2c, 0.95), leaf = [std(0x2f7a45, 0.6, { side: THREE.DoubleSide }), std(0x46944f, 0.6, { side: THREE.DoubleSide })];
  g.add(cyl(0.36, 0.26, 0.5, brass, 0, 0.27, 0, 24), ring(0.36, 0.03, brass, 0, 0.52, 0).rotateX(Math.PI / 2), cyl(0.33, 0.33, 0.03, std(0x2a1a10, 1), 0, 0.5, 0, 20));
  for (let i = 0; i < 6; i++) g.add(cyl(0.062 - i * 0.004, 0.075 - i * 0.004, 0.17, bark, Math.sin(i * 0.5) * 0.025, 0.6 + i * 0.15, 0, 10));
  // Bushy from the pot up, or it would hide nobody.
  for (let i = 0; i < 19; i++) {
    const a = i * 2.4, top = i > 7, blade = new THREE.Shape();
    blade.moveTo(0, 0); blade.quadraticCurveTo(0.11, 0.3, 0, 0.86); blade.quadraticCurveTo(-0.11, 0.3, 0, 0);
    const geo = new THREE.ShapeGeometry(blade, 6), pos = geo.attributes.position!;
    for (let v = 0; v < pos.count; v++) pos.setZ(v, 0.62 * pos.getY(v) ** 2 - 0.3 * Math.abs(pos.getX(v)));
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, leaf[i % 2]!);
    m.position.set(0, top ? 1.42 : 0.55 + i * 0.07, 0);
    m.rotation.set(top ? 0.35 + (i % 3) * 0.32 : 0.55, a, 0, 'YXZ');
    m.scale.setScalar(top ? 0.95 : 0.8);
    m.castShadow = true;
    g.add(m);
  }
  return g;
}

/** Delivered to the wrong field, and then to the wrong end of the right one. */
function toilet(): THREE.Group {
  const g = new THREE.Group(), blue = std(0x2c6fb0, 0.55), dark = std(0x1f4f82, 0.6), white = std(0xe9eef2, 0.5);
  g.add(box(0.9, 0.1, 0.9, M.black, 0, 0.05, 0), box(0.86, 1.86, 0.84, blue, 0, 1.03, 0), box(0.7, 1.62, 0.03, dark, 0, 0.96, 0.425), box(0.62, 1.5, 0.02, blue, 0, 0.96, 0.44));
  for (const s of [-1, 1]) { g.add(box(0.07, 1.9, 0.07, white, s * 0.42, 1.03, 0.41)); for (let i = 0; i < 5; i++) g.add(box(0.012, 0.025, 0.5, dark, s * 0.435, 1.6 + i * 0.055, 0, false)); }
  const roof = box(0.96, 0.08, 0.96, white, 0, 2.0, 0), hump = cyl(0.42, 0.42, 0.9, white, 0, 1.93, 0, 24);
  hump.rotation.x = Math.PI / 2;
  hump.scale.set(1, 1, 0.5);
  const sign = labelMesh('CREW ONLY', 0.46, 0.13), busy = box(0.1, 0.05, 0.02, std(0xd8321e, 0.5), 0.2, 1.02, 0.455, false);
  sign.position.set(0, 1.45, 0.455);
  g.add(roof, hump, cyl(0.045, 0.045, 0.35, dark, -0.28, 2.18, -0.28, 10), sign, busy, box(0.03, 0.12, 0.05, M.metal, 0.27, 0.95, 0.46));
  return g;
}

/** Loud, square and pointing the wrong way. */
function speakers(): THREE.Group {
  const g = new THREE.Group(), cab = std(0x1e2026, 0.75), grey = std(0x34363e, 0.6), paper = std(0x0c0c10, 0.9);
  for (const [i, y] of [0.42, 1.18, 1.8].entries()) {
    const h = i === 2 ? 0.46 : 0.74, w = 0.84;
    const c = new THREE.Group();
    c.add(box(w, h, 0.7, cab, 0, 0, 0), box(w - 0.07, h - 0.07, 0.02, grey, 0, 0, 0.352));
    if (i < 2) {
      const drum = cyl(0.29, 0.29, 0.03, paper, 0, 0, 0.36, 28), dome = ball(0.09, grey, 0, 0, 0.375, 1, 1, 0.5);
      drum.rotation.x = Math.PI / 2;
      c.add(drum, dome, ring(0.3, 0.018, M.metal, 0, 0, 0.368));
    } else for (const x of [-0.22, 0.22]) { const horn = cone(0.15, 0.1, paper, x, 0, 0.345); horn.rotation.x = -Math.PI / 2; c.add(horn, ring(0.15, 0.012, M.metal, x, 0, 0.366)); }
    for (const x of [-1, 1]) for (const v of [-1, 1]) c.add(ball(0.045, M.metal, x * w * 0.48, v * h * 0.47, 0.33));
    c.position.y = y;
    c.rotation.y = [0, 0.05, -0.08][i]!;
    g.add(c);
  }
  return g;
}

/** Two of the oldest fuses in town, in a box somebody has already apologized for. */
export class FuseBox {
  readonly group = new THREE.Group();
  private readonly lever: THREE.Group;
  private readonly lamp: THREE.Sprite;
  private down = 0;

  constructor() {
    const g = this.group, grey = std(0x59635f, 0.55, { metalness: 0.4 });
    g.position.set(FUSE_BOX.x, 0, FUSE_BOX.z - 0.5);
    const sign = labelMesh('DO NOT PULL', 0.62, 0.15);
    sign.position.set(0, 1.98, 0.1);
    g.add(box(0.09, 1.7, 0.09, M.metal, 0, 0.85, -0.06), box(0.62, 0.72, 0.2, grey, 0, 1.45, 0), box(0.5, 0.58, 0.02, std(0x2b302e, 0.7), 0, 1.45, 0.105), sign);
    for (const x of [-0.12, 0.02]) g.add(cyl(0.035, 0.035, 0.2, M.white, x, 1.55, 0.14, 12), cyl(0.038, 0.038, 0.04, M.metal, x, 1.65, 0.14, 12), cyl(0.038, 0.038, 0.04, M.metal, x, 1.45, 0.14, 12));
    this.lever = new THREE.Group();
    this.lever.position.set(0.2, 1.42, 0.13);
    this.lever.add(cyl(0.018, 0.018, 0.24, M.metal, 0, 0.12, 0, 8), ball(0.045, std(0xd8321e, 0.4), 0, 0.26, 0));
    this.lamp = glowSprite(0xffb928, 0.5, 0.8);
    this.lamp.position.set(-0.05, 1.24, 0.16);
    g.add(this.lever, this.lamp);
  }

  sync(dt: number, dark: boolean, left: number): void {
    this.down += ((dark ? 1 : 0) - this.down) * Math.min(1, dt * 14);
    this.lever.rotation.x = this.down * 2.3;
    this.lamp.material.opacity = left > 0 && !dark ? 0.8 : 0;
  }
}

const MAKE: Record<VenueId, readonly [() => THREE.Group, () => THREE.Group]> = {
  cellar: [boiler, crates], ballroom: [statue, palm], festival: [toilet, speakers],
};
const TURN = [0.35, -0.4] as const;

/** Both things of a venue, in their places, ready to be merged with its walls. */
export function buildProps(id: VenueId): THREE.Group {
  const g = new THREE.Group();
  MAKE[id].forEach((make, i) => {
    const at = VENUES[id].props[i]!, p = make(), shadow = contactShadow(SOFT_GLOW, 1.7, 1.5, 0.75);
    p.position.set(at.x, 0, at.z);
    p.rotation.y = TURN[i]!;
    shadow.position.x = at.x;
    shadow.position.z = at.z;
    g.add(p, shadow);
  });
  return g;
}
