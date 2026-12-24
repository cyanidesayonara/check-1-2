// The front rows: 156 people seen from behind, cut out against the stage light.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { taper, torsoGeometry } from './body.ts';
import { withRim } from './surface.ts';

const ROWS = 6;
const COLS = 26;
const COUNT = ROWS * COLS;
// Dark on purpose: the front rows frame the stage and must not compete with it.
const JACKETS = [0x1b1624, 0x261820, 0x141c28, 0x291a15, 0x181f1b, 0x2e1824, 0x121117, 0x1e1e27] as const;
const HAIR = [0x100d12, 0x1f1410, 0x2f1d14, 0x151219, 0x3b2616, 0x0e0c11, 0x3a1720, 0x18262f] as const;

interface Fan { x: number; z: number; baseY: number; phase: number; armChance: number; scale: number; turn: number; style: number; slot: number }

const at = (g: THREE.BufferGeometry, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1): THREE.BufferGeometry =>
  g.scale(sx, sy, sz).translate(x, y, z);

/** Backs of heads: short hair, long hair, a bun, a beanie and a mohawk. */
function headShapes(): THREE.BufferGeometry[] {
  const skull = () => at(new THREE.SphereGeometry(0.17, 9, 6), 0, 0, 0, 0.94, 1.12, 1);
  const cap = (r: number, down: number) => new THREE.SphereGeometry(r, 10, 5, 0, Math.PI * 2, 0, down);
  const ear = (s: number) => at(new THREE.SphereGeometry(0.036, 5, 4), s * 0.162, -0.01, 0, 0.5, 1, 0.8);
  const spikes = Array.from({ length: 6 }, (_, i) => {
    const a = -0.9 + i * 0.42;
    return new THREE.ConeGeometry(0.045, 0.17, 5).translate(0, 0.25, 0).rotateX(a);
  });
  return [
    [skull(), at(cap(0.186, 1.75), 0, 0.012, 0.006, 0.97, 1.08, 1.02), ear(-1), ear(1)],
    [skull(), at(cap(0.195, 1.7), 0, 0.012, 0.01, 1, 1.08, 1.02), at(new THREE.SphereGeometry(0.17, 9, 6), 0, -0.14, 0.05, 1.02, 1.35, 0.7)],
    [skull(), at(cap(0.186, 1.9), 0, 0.01, 0.006), at(new THREE.SphereGeometry(0.085, 8, 6), 0, 0.2, 0.09), ear(-1), ear(1)],
    [skull(), at(cap(0.192, 1.5), 0, 0.03, 0, 1, 1.12, 1), at(new THREE.TorusGeometry(0.186, 0.024, 4, 12).rotateX(Math.PI / 2), 0, 0.035, 0), at(new THREE.SphereGeometry(0.045, 6, 5), 0, 0.26, 0), ear(-1), ear(1)],
    [skull(), ...spikes, ear(-1), ear(1)],
  ].map((parts) => mergeGeometries(parts.map((p) => p.toNonIndexed())));
}

function bodyShape(): THREE.BufferGeometry {
  const torso = torsoGeometry(1.32, false, 8).translate(0, -0.18, 0);
  const shoulders = [-1, 1].map((s) => taper(0.1, 0.08, 0.36, 6, 2).rotateZ(s * 0.13).translate(s * 0.3, 0.14, 0));
  return mergeGeometries([torso, ...shoulders].map((p) => p.toNonIndexed()));
}

/** Upper arm, forearm and fist in the air. The elbow is what stops it being a sausage. */
function armShape(): THREE.BufferGeometry {
  return mergeGeometries([
    taper(0.075, 0.058, 0.26, 7, 2).rotateZ(0.28).translate(0.02, -0.16, 0),
    taper(0.056, 0.042, 0.26, 7, 1).rotateZ(-0.12).translate(-0.035, 0.12, 0),
    at(new THREE.SphereGeometry(0.06, 7, 5), -0.02, 0.3, 0, 0.9, 1.1, 0.8),
    taper(0.018, 0.015, 0.07, 4, 1).translate(-0.055, 0.37, 0),
    taper(0.018, 0.015, 0.07, 4, 1).translate(0.02, 0.37, 0),
  ].map((p) => p.toNonIndexed()));
}

export class Crowd {
  private readonly fans: Fan[] = [];
  private readonly body: THREE.InstancedMesh;
  private readonly arm: THREE.InstancedMesh;
  private readonly heads: THREE.InstancedMesh[];
  private readonly mat = new THREE.Matrix4();
  private readonly pos = new THREE.Vector3();
  private readonly scale = new THREE.Vector3();
  private readonly quat = new THREE.Quaternion();
  private readonly euler = new THREE.Euler();

  constructor(scene: THREE.Scene) {
    const shapes = headShapes();
    const used = shapes.map(() => 0);
    for (let i = 0; i < COUNT; i++) {
      // Nearest row first, so the graphics card skips what stands behind it.
      const r = ROWS - 1 - Math.floor(i / COLS);
      const z = 3.55 + r * 0.68 + Math.sin(i * 3.1) * 0.11;
      const style = (i * 7 + r * 3) % 11;
      const shape = style < 4 ? 0 : style < 7 ? 1 : style < 8 ? 2 : style < 10 ? 3 : 4;
      this.fans.push({
        x: -10.2 + (i % COLS) * 0.81 + (r % 2) * 0.4 + Math.sin(i * 7.3) * 0.15,
        z,
        baseY: -0.58 + ((z - 3.55) / 3.8) * 0.92 + Math.sin(i * 5.7) * 0.08,
        phase: (i * 0.618) % 1,
        armChance: (i * 0.377) % 1,
        scale: 0.94 + ((i * 13) % 7) * 0.025,
        turn: Math.sin(i * 2.7) * 0.3,
        style: shape,
        slot: used[shape]!++,
      });
    }
    const cloth = withRim(new THREE.MeshLambertMaterial(), 0.4);
    this.body = new THREE.InstancedMesh(bodyShape(), cloth, COUNT);
    this.arm = new THREE.InstancedMesh(armShape(), cloth, COUNT);
    this.heads = shapes.map((g, i) => new THREE.InstancedMesh(g, cloth, Math.max(1, used[i]!)));
    const color = new THREE.Color();
    this.fans.forEach((f, i) => {
      this.body.setColorAt(i, color.setHex(JACKETS[(i * 5) % JACKETS.length]!));
      this.arm.setColorAt(i, color.setHex(JACKETS[(i * 5) % JACKETS.length]!));
      this.heads[f.style]!.setColorAt(f.slot, color.setHex(f.style === 3 ? JACKETS[(i * 3 + 1) % JACKETS.length]! : HAIR[(i * 3) % HAIR.length]!));
    });
    for (const inst of this.all) { inst.frustumCulled = false; inst.renderOrder = -1; scene.add(inst); }
  }

  private get all(): THREE.InstancedMesh[] { return [this.body, this.arm, ...this.heads]; }

  private put(inst: THREE.InstancedMesh, slot: number, x: number, y: number, z: number, scale: number): void {
    this.pos.set(x, y, z);
    this.scale.setScalar(scale);
    inst.setMatrixAt(slot, this.mat.compose(this.pos, this.quat, this.scale));
  }

  sync(visible: boolean, t: number, beat: number, energy: number, boo: number): void {
    for (const inst of this.all) inst.visible = visible;
    if (!visible) return;
    this.fans.forEach((f, i) => {
      const y = f.baseY + Math.abs(Math.sin((beat + f.phase * 0.22) * Math.PI)) * (0.06 + 0.16 * energy);
      const sway = Math.sin(beat * 0.5 + i) * 0.05;
      this.quat.setFromEuler(this.euler.set(0, f.turn, sway));
      this.put(this.body, i, f.x, y, f.z, f.scale);

      const shake = boo > 0 ? Math.sin(t * 9 + i) * 0.05 * boo : Math.sin(beat * 0.5 + i) * 0.025;
      const nod = Math.sin((beat + f.phase * 0.22) * Math.PI * 2) * 0.09 * energy;
      this.quat.setFromEuler(this.euler.set(nod, f.turn + (boo > 0 ? shake * 6 : 0), sway));
      this.put(this.heads[f.style]!, f.slot, f.x + shake, y + 0.7 * f.scale, f.z, f.scale);

      const up = f.armChance < (boo > 0 ? boo * 0.55 : Math.max(0.14, (energy - 0.3) * 0.85));
      const side = i % 2 ? 1 : -1;
      const wave = up ? Math.sin(t * (boo > 0 ? 13 : 7) + i * 1.7) : 0;
      // The left arm is the right arm turned round: a mirrored instance would show its inside.
      this.quat.setFromEuler(this.euler.set(0, f.turn + (side < 0 ? Math.PI : 0), wave * 0.16));
      this.put(this.arm, i, f.x + side * 0.29, up ? y + 0.72 * f.scale + wave * 0.05 : y - 0.5, f.z, f.scale);
    });
    for (const inst of this.all) inst.instanceMatrix.needsUpdate = true;
  }
}
