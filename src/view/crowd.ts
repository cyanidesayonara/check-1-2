// The front rows: 156 people seen from behind, cut out against the stage light.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { taper } from './body.ts';
import { Clay, egg, skinOf, smooth, toGeometry, type V3 } from './sculpt.ts';
import { FINE, withRim } from './surface.ts';

const ROWS = 6;
const COLS = 26;
const COUNT = ROWS * COLS;
// Dark on purpose: the front rows frame the stage and must not compete with it.
const JACKETS = [0x1b1624, 0x261820, 0x141c28, 0x291a15, 0x181f1b, 0x2e1824, 0x121117, 0x1e1e27] as const;
const HAIR = [0x100d12, 0x1f1410, 0x2f1d14, 0x151219, 0x3b2616, 0x0e0c11, 0x3a1720, 0x18262f] as const;
const SKIN = [0x5a3a30, 0x3a231b, 0x6a463a, 0x2a1914, 0x4c3027] as const;

/** Grid for a crowd, in meters. They are many, dark and far below the stage, so they are cut much coarser than the band. */
const CELL = FINE ? 0.07 : 0.1;
/** From the feet of a body to the middle of its head, and from there to a shoulder. */
const [HEAD, SHOULDER] = [0.7, 0.4];
/** How fast an arm goes up, in shares of the way for each second. */
const ARM_SPEED = 7;
/** A hanging arm is a raised one turned nearly upside down, a little in front of the body. */
const HANGING = 2.8;

interface Fan {
  x: number;
  z: number;
  baseY: number;
  phase: number;
  armChance: number;
  scale: number;
  turn: number;
  style: number;
  slot: number;
  body: number;
  bodySlot: number;
  /** The arm that goes up: on the left or on the right, a fist or horns, and how far up it is. */
  side: number;
  hand: number;
  handSlot: number;
  lift: number;
}

const shape = (c: Clay, lo: V3, hi: V3, cell = CELL, color: (o: THREE.Color, x: number, y: number, z: number) => void = (o) => o.setRGB(1, 1, 1)) =>
  toGeometry(skinOf(c.at, lo, hi, cell, { color, shade: c.at, depth: 0.8 }));

/** For what is too thin for the grid: plain shapes, stuck together and left white for the crowd's own colors. */
function simple(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const all = mergeGeometries(parts.map((p) => p.toNonIndexed()));
  return all.setAttribute('color', new THREE.BufferAttribute(new Float32Array(all.attributes.position!.count * 3).fill(1), 3));
}

/** What is not hair: a head that looks at the stage, two ears and a neck. */
function headShape(): THREE.BufferGeometry {
  const c = new Clay().blob([0, 0, -0.01], [0.155, 0.185, 0.165], 0.03).tube([0, -0.1, 0.02], [0, -0.3, 0.03], 0.075, 0.085, 0.05);
  c.blob([0, -0.02, -0.17], [0.03, 0.035, 0.035], 0.03);
  for (const s of [-1, 1]) c.blob([s * 0.172, -0.03, 0.005], [0.036, 0.05, 0.042], 0.015);
  return shape(c, [-0.22, -0.32, -0.23], [0.22, 0.22, 0.2], CELL * 0.76);
}

/** Backs of heads: short hair, long hair, a bun, a beanie and a mohawk. */
function hairShapes(): THREE.BufferGeometry[] {
  const scalp = (r = 1) =>
    new Clay()
      .blob([0, 0.025, 0.012], [0.178 * r, 0.196 * r, 0.186 * r], 0.03)
      .carve(egg([0, -0.06, -0.17], [0.16, 0.17, 0.13]), 0.03)
      .carve(egg([0, -0.2, 0.03], [0.24, 0.13, 0.22]), 0.03);
  const strands = (deep: number) => (x: number, _y: number, z: number) => Math.sin(Math.atan2(x, z) * 9) * deep;
  const long = new Clay()
    .blob([0, 0.025, 0.014], [0.184, 0.198, 0.19], 0.03)
    .tube([0, -0.02, 0.06], [0, -0.33, 0.1], 0.165, 0.11, 0.05, 0.62)
    .carve(egg([0, -0.09, -0.17], [0.15, 0.2, 0.15]), 0.03)
    .rough(strands(0.007));
  const bun = scalp().blob([0, 0.2, 0.1], [0.085, 0.08, 0.085], 0.02);
  // The brim sits above the ears.
  const beanie = new Clay()
    .blob([0, 0.06, 0.008], [0.192, 0.2, 0.196], 0.03)
    .slice([0, 0.045, 0], [0, -1, 0.12], 0.01)
    .add((x, y, z) => Math.hypot(Math.hypot(x, z - 0.008) - 0.172, Math.max(0, Math.abs(y - 0.065) - 0.015)) - 0.034, 0.01)
    .blob([0, 0.285, 0.01], 0.062, 0.008);
  // Shaved at the sides, so nothing but the fin.
  const spikes = Array.from({ length: 7 }, (_, i) => new THREE.ConeGeometry(0.05, 0.22, 6).translate(0, 0.25, 0).rotateX(-0.85 + i * 0.4));
  const box: [V3, V3] = [
    [-0.24, -0.46, -0.26],
    [0.24, 0.42, 0.38],
  ];
  const short = FINE ? scalp().rough(strands(0.006)) : scalp();
  return [...[short, long, bun, beanie].map((c) => shape(c, ...box, CELL * 0.7)), simple(spikes)];
}

/** A denim vest with a patch on the back, and a hoodie with the hood down, each with an arm hanging on the left and then on the right. */
function bodyShapes(): THREE.BufferGeometry[] {
  const torso = (side: number) => {
    const c = new Clay().blob([0, 0.14, 0], [0.235, 0.3, 0.15], 0.06).tube([0, 0.1, 0], [0, -0.24, 0], 0.2, 0.21, 0.06, 0.72);
    for (const s of [-1, 1]) c.tube([s * 0.05, 0.41, 0.015], [s * 0.25, 0.345, 0], 0.07, 0.085, 0.06);
    c.tube([side * 0.28, 0.33, 0], [side * 0.33, 0.06, 0.01], 0.078, 0.062, 0.04).tube([side * 0.33, 0.06, 0.01], [side * 0.3, -0.16, -0.08], 0.062, 0.052, 0.03);
    return c.slice([0, -0.24, 0], [0, -1, 0]);
  };
  const collar = (x: number, y: number, z: number) => Math.hypot(Math.hypot(x, z - 0.02) - 0.1, Math.max(0, Math.abs(y - 0.44) - 0.02)) - 0.036;
  const box: [V3, V3] = [
    [-0.44, -0.29, -0.26],
    [0.44, 0.56, 0.3],
  ];
  // Paler than the cloth, but never so pale that it pulls the eye off the stage.
  const patch = (o: THREE.Color, x: number, y: number, z: number) =>
    o.setScalar(z > 0 ? 1 + 1.6 * smooth(0.02, -0.01, Math.max(Math.abs(x) - 0.12, Math.abs(y - 0.18) - 0.1)) : 1);
  return [
    ...[-1, 1].map((s) => shape(torso(s).add(collar, 0.02), ...box, CELL, patch)),
    ...[-1, 1].map((s) => shape(torso(s).blob([0, 0.41, 0.13], [0.135, 0.09, 0.075], 0.04), ...box)),
  ];
}

/** Upper arm, forearm and hand, straight up from the shoulder: a fist, or horns. The elbow is what stops it being a sausage. */
function armShapes(): THREE.BufferGeometry[] {
  const round = FINE ? 9 : 6;
  const knob = (r: number) => new THREE.SphereGeometry(r, round, 5);
  return [false, true].map((horns) => {
    const parts = [
      knob(0.082),
      taper(0.076, 0.056, 0.28, round, 1).rotateZ(-0.16).translate(0.022, 0.14, 0),
      taper(0.056, 0.041, 0.27, round, 1).rotateZ(0.16).translate(0.022, 0.41, 0),
      knob(0.06).scale(0.9, 1.05, 0.78).translate(0, 0.585, 0),
    ];
    if (horns)
      for (const x of [-0.037, 0.037])
        parts.push(
          taper(0.019, 0.015, 0.1, 5, 1)
            .rotateZ(-x * 4)
            .translate(x * 1.15, 0.665, 0),
        );
    return simple(parts);
  });
}

export class Crowd {
  private readonly fans: Fan[] = [];
  private readonly bodies: THREE.InstancedMesh[];
  private readonly arms: THREE.InstancedMesh[];
  private readonly heads: THREE.InstancedMesh;
  private readonly hair: THREE.InstancedMesh[];
  private readonly mat = new THREE.Matrix4();
  private readonly pos = new THREE.Vector3();
  private readonly scale = new THREE.Vector3();
  private readonly quat = new THREE.Quaternion();
  private readonly euler = new THREE.Euler(0, 0, 0, 'YXZ');
  private lastT = 0;

  constructor(scene: THREE.Scene) {
    const [hair, bodies, arms] = [hairShapes(), bodyShapes(), armShapes()];
    const used = hair.map(() => 0);
    const worn = bodies.map(() => 0);
    const hands = arms.map(() => 0);
    for (let i = 0; i < COUNT; i++) {
      // Nearest row first, so the graphics card skips what stands behind it.
      const r = ROWS - 1 - Math.floor(i / COLS);
      const z = 3.55 + r * 0.68 + Math.sin(i * 3.1) * 0.11;
      const roll = (i * 7 + r * 3) % 11;
      const style = roll < 4 ? 0 : roll < 7 ? 1 : roll < 8 ? 2 : roll < 10 ? 3 : 4;
      const side = i % 2 ? 1 : -1;
      // The body has the other arm.
      const body = ((i * 5 + r) % 3 === 0 ? 2 : 0) + (side < 0 ? 1 : 0);
      const hand = (i * 11 + r) % 5 < 2 ? 1 : 0;
      this.fans.push({
        x: -10.2 + (i % COLS) * 0.81 + (r % 2) * 0.4 + Math.sin(i * 7.3) * 0.15,
        z,
        baseY: -0.58 + ((z - 3.55) / 3.8) * 0.92 + Math.sin(i * 5.7) * 0.08,
        phase: (i * 0.618) % 1,
        armChance: (i * 0.377) % 1,
        scale: 0.94 + ((i * 13) % 7) * 0.025,
        turn: Math.sin(i * 2.7) * 0.3,
        style,
        slot: used[style]!++,
        body,
        bodySlot: worn[body]!++,
        side,
        hand,
        handSlot: hands[hand]!++,
        lift: 0,
      });
    }
    const cloth = withRim(new THREE.MeshLambertMaterial({ vertexColors: true }), 0.4);
    this.bodies = bodies.map((g, i) => new THREE.InstancedMesh(g, cloth, worn[i]!));
    this.arms = arms.map((g, i) => new THREE.InstancedMesh(g, cloth, hands[i]!));
    this.heads = new THREE.InstancedMesh(headShape(), cloth, COUNT);
    this.hair = hair.map((g, i) => new THREE.InstancedMesh(g, cloth, Math.max(1, used[i]!)));
    const color = new THREE.Color();
    this.fans.forEach((f, i) => {
      const jacket = JACKETS[(i * 5) % JACKETS.length]!;
      this.bodies[f.body]!.setColorAt(f.bodySlot, color.setHex(jacket));
      this.arms[f.hand]!.setColorAt(f.handSlot, color.setHex(jacket));
      this.heads.setColorAt(i, color.setHex(SKIN[(i * 3) % SKIN.length]!));
      this.hair[f.style]!.setColorAt(f.slot, color.setHex(f.style === 3 ? JACKETS[(i * 3 + 1) % JACKETS.length]! : HAIR[(i * 3) % HAIR.length]!));
    });
    for (const inst of this.all) {
      inst.frustumCulled = false;
      inst.renderOrder = -1;
      scene.add(inst);
    }
  }

  private get all(): THREE.InstancedMesh[] {
    return [...this.bodies, ...this.arms, this.heads, ...this.hair];
  }

  private put(inst: THREE.InstancedMesh, slot: number, x: number, y: number, z: number, scale: number): void {
    this.pos.set(x, y, z);
    this.scale.setScalar(scale);
    inst.setMatrixAt(slot, this.mat.compose(this.pos, this.quat, this.scale));
  }

  sync(visible: boolean, t: number, beat: number, energy: number, boo: number): void {
    const step = Math.min(1, Math.abs(t - this.lastT) * ARM_SPEED);
    this.lastT = t;
    for (const inst of this.all) inst.visible = visible;
    if (!visible) return;
    const eager = boo > 0 ? boo * 0.55 : Math.max(0.14, (energy - 0.3) * 0.85);
    this.fans.forEach((f, i) => {
      const y = f.baseY + Math.abs(Math.sin((beat + f.phase * 0.22) * Math.PI)) * (0.06 + 0.16 * energy);
      const sway = Math.sin(beat * 0.5 + i) * 0.05;
      this.quat.setFromEuler(this.euler.set(0, f.turn, sway));
      this.put(this.bodies[f.body]!, f.bodySlot, f.x, y, f.z, f.scale);

      const shake = boo > 0 ? Math.sin(t * 9 + i) * 0.05 * boo : Math.sin(beat * 0.5 + i) * 0.025;
      const nod = Math.sin((beat + f.phase * 0.22) * Math.PI * 2) * 0.09 * energy;
      this.quat.setFromEuler(this.euler.set(nod, f.turn + (boo > 0 ? shake * 6 : 0), sway));
      this.put(this.heads, i, f.x + shake, y + HEAD * f.scale, f.z, f.scale);
      this.put(this.hair[f.style]!, f.slot, f.x + shake, y + HEAD * f.scale, f.z, f.scale);

      f.lift += ((f.armChance < eager ? 1 : 0) - f.lift) * step;
      const up = smooth(0, 1, f.lift);
      const wave = Math.sin(t * (boo > 0 ? 13 : 7) + i * 1.7) * up;
      this.quat.setFromEuler(this.euler.set(-HANGING * (1 - up) - 0.12 * up, f.turn, wave * 0.16 - f.side * 0.12 * up));
      const out = f.side * 0.285 * f.scale;
      const arm = this.arms[f.hand]!;
      this.put(arm, f.handSlot, f.x + out * Math.cos(f.turn), y + (SHOULDER - 0.06 + wave * 0.04) * f.scale, f.z - out * Math.sin(f.turn), f.scale);
    });
    for (const inst of this.all) inst.instanceMatrix.needsUpdate = true;
  }
}
