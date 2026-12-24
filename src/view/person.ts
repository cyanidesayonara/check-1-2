// Articulated character rig, flight-case roadie and instrument prop meshes.

import * as THREE from 'three';
import type { CharacterLook, OtherInstrument } from '../sim/roster.ts';
import type { RoadieState } from '../sim/show.ts';
import { box, cyl, glowSprite, labelMesh, M, std } from './materials.ts';

const UP = new THREE.Vector3(0, 1, 0);

export const cap = (r: number, len: number, mat: THREE.Material) => {
  const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 5, 10), mat);
  m.castShadow = true;
  return m;
};
export const ball = (r: number, mat: THREE.Material, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1) => {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), mat);
  m.position.set(x, y, z);
  m.scale.set(sx, sy, sz);
  m.castShadow = true;
  return m;
};
export const ring = (r: number, tube: number, mat: THREE.Material, x: number, y: number, z: number) => {
  const m = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 8, 18), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
};
export const cone = (r: number, h: number, mat: THREE.Material, x: number, y: number, z: number, rz = 0, rx = 0) => {
  const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 10), mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, 0, rz);
  m.castShadow = true;
  return m;
};
export const dome = (r: number, mat: THREE.Material, y: number, depth = 1.45) => {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 10, 0, 6.3, 0, depth), mat);
  m.position.y = y;
  m.castShadow = true;
  return m;
};

export function flightCaseMesh(scale = 0.8): THREE.Group {
  const g = new THREE.Group();
  const y = scale * 0.45;
  g.add(box(scale * 1.15, scale * 0.8, scale * 0.85, M.tolex, 0, y, 0));
  for (const x of [-1, 1]) {
    for (const z of [-1, 1]) {
      g.add(box(0.05, scale * 0.82, 0.05, M.metal, x * scale * 0.565, y, z * scale * 0.415));
      g.add(cyl(0.05, 0.05, 0.06, M.black, x * scale * 0.42, 0.04, z * scale * 0.3, 8));
    }
  }
  const tag = labelMesh('FRAGILE-ISH', scale * 0.8, scale * 0.2);
  tag.position.set(0, y, scale * 0.432);
  g.add(tag);
  return g;
}

export interface Limb {
  s: number;
  len: number;
  u: THREE.Mesh;
  l: THREE.Mesh;
  end: THREE.Object3D;
  at: THREE.Vector3;
  to: THREE.Vector3;
}

export class PersonRig {
  readonly root = new THREE.Group();
  readonly body = new THREE.Group();
  readonly head = new THREE.Group();
  readonly eyes: THREE.Mesh[];
  mouth: THREE.Mesh;
  readonly arms: [Limb, Limb];
  readonly legs: [Limb, Limb];
  readonly mats: { shirt: THREE.MeshStandardMaterial; legs: THREE.MeshStandardMaterial; skin: THREE.MeshStandardMaterial; hair: THREE.MeshStandardMaterial };
  readonly look: CharacterLook;
  thick: number;
  hip = 0.87;
  yaw = 0;
  lean = 0;
  twist = 0;
  phase = 0;
  hairs: { group: THREE.Group; a: number }[] = [];
  cape: THREE.Mesh | null = null;
  capeRest: Float32Array | null = null;
  otherAxes: Record<OtherInstrument, THREE.Group> | null = null;
  accordionParts: { a: THREE.Mesh; b: THREE.Mesh; bel: THREE.Group } | null = null;

  constructor(scene: THREE.Scene, look: CharacterLook) {
    this.look = look;
    scene.add(this.root);
    this.root.scale.setScalar(look.scale ?? 1);
    const w = look.wide ?? 1;
    this.thick = 0.2 * w * (look.belly ? 1.05 : 0.78);
    const shirt = std(look.shirt, look.shiny ? 0.35 : 0.85);
    const legs = std(look.legs, look.shiny ? 0.3 : 0.85);
    const skin = std(look.skin, 0.62);
    const hair = std(look.hair, 0.7);
    this.mats = { shirt, legs, skin, hair };

    this.root.add(this.body);
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.2 * w, 0.34, 6, 14), shirt);
    torso.scale.z = look.belly ? 1.05 : 0.78;
    torso.position.y = 0.33;
    torso.castShadow = true;
    const hipMesh = new THREE.Mesh(new THREE.SphereGeometry(0.2 * w, 12, 10), legs);
    hipMesh.scale.set(1, 0.75, 0.85);
    this.body.add(torso, hipMesh);

    this.head.position.y = 0.74;
    this.body.add(this.head);
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.165, 18, 14), skin);
    skull.scale.set(0.96, 1.14, 1);
    skull.position.y = 0.125;
    skull.castShadow = true;
    const nose = ball(0.036, skin, 0, 0.115, 0.165);
    this.head.add(cyl(0.062, 0.072, 0.12, skin, 0, -0.02, 0, 10), skull, nose);
    this.eyes = [-1, 1].map((s) => {
      const white = ball(0.034, std(0xffffff, 0.25), s * 0.062, 0.16, 0.138);
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 6), new THREE.MeshBasicMaterial({ color: 0x121016 }));
      pupil.position.z = 0.022;
      white.add(pupil);
      this.head.add(white);
      return white;
    });
    this.mouth = box(0.078, 0.016, 0.022, std(0x4d1a1f), 0, 0.048, 0.156, false);
    this.head.add(this.mouth);

    const addSeg = (r: number, l: number, mat: THREE.Material) => { const c = cap(r, l, mat); this.root.add(c); return c; };
    const forearmMat = look.sleeves === false ? skin : shirt;
    const shinMat = look.shorts ? skin : legs;
    const buildArm = (s: number): Limb => {
      const hand = ball(0.058, skin, 0, 0, 0);
      this.root.add(hand);
      return { s, len: 0.29, u: addSeg(0.056 * w, 0.19, shirt), l: addSeg(0.046, 0.2, forearmMat), end: hand, at: new THREE.Vector3(s * 0.3, 0.75, 0), to: new THREE.Vector3(s * 0.3, 0.75, 0) };
    };
    const buildLeg = (s: number): Limb => {
      const foot = new THREE.Group();
      foot.add(box(0.12, 0.09, 0.27, look.boots ? std(look.boots, 0.4) : M.black, 0, 0.045, 0.05));
      this.root.add(foot);
      return { s, len: 0.44, u: addSeg(0.082 * w, 0.3, legs), l: addSeg(0.058, 0.32, shinMat), end: foot, at: new THREE.Vector3(s * 0.12, 0, 0), to: new THREE.Vector3(s * 0.12, 0, 0) };
    };
    this.arms = [buildArm(-1), buildArm(1)];
    this.legs = [buildLeg(-1), buildLeg(1)];
  }

  private solve(limb: Limb, from: THREE.Vector3, to: THREE.Vector3, pole: THREE.Vector3): void {
    const d = to.clone().sub(from);
    let n = d.length();
    const max = limb.len * 1.985;
    if (n > max) { d.multiplyScalar(max / n); n = max; }
    const dir = d.clone().normalize();
    pole.addScaledVector(dir, -pole.dot(dir)).normalize();
    const mid = from.clone().addScaledVector(dir, n / 2).addScaledVector(pole, Math.sqrt(Math.max(0, limb.len ** 2 - (n * n) / 4)));
    const end = from.clone().add(d);
    for (const [mesh, a, b] of [[limb.u, from, mid], [limb.l, mid, end]] as const) {
      const seg = b.clone().sub(a);
      mesh.position.copy(a).addScaledVector(seg, 0.5);
      mesh.quaternion.setFromUnitVectors(UP, seg.normalize());
    }
    limb.end.position.copy(end);
  }

  pose(dt: number): void {
    this.body.position.y += (this.hip - this.body.position.y) * Math.min(1, dt * 14);
    this.body.rotation.x = this.lean;
    this.body.rotation.y = this.twist;
    this.root.rotation.y = this.yaw;
    this.body.updateMatrix();
    const k = Math.min(1, dt * 22);
    const w = this.look.wide ?? 1;
    for (const a of this.arms) {
      a.at.lerp(a.to, k);
      const shoulder = new THREE.Vector3(a.s * 0.235 * w, 0.52, 0).applyMatrix4(this.body.matrix);
      this.solve(a, shoulder, a.at, new THREE.Vector3(a.s * 0.7, -0.5, -0.6));
    }
    for (const l of this.legs) {
      l.at.lerp(l.to, k);
      const hip = new THREE.Vector3(l.s * 0.105, -0.03, 0).applyMatrix4(this.body.matrix);
      this.solve(l, hip, l.at.clone().setY(l.at.y + 0.08), new THREE.Vector3(l.s * 0.25, 0, 1));
      l.end.position.y -= 0.08;
    }
  }

  stand(t: number, bob = 0.02): void {
    for (const l of this.legs) l.to.set(l.s * 0.14, 0, l.s * 0.04);
    this.hip = 0.86 + Math.sin(t) * bob;
  }

  walk(dt: number, speed: number, crouch = false): void {
    this.phase += dt * (crouch ? 9 : 5.2 + speed * 1.6);
    const stride = Math.min(0.34, speed * 0.1);
    this.legs.forEach((l, i) => {
      const q = this.phase + i * Math.PI;
      l.to.set(l.s * 0.11, Math.max(0, Math.sin(q)) * 0.17, Math.cos(q) * stride);
    });
    this.hip = (crouch ? 0.52 : 0.86) + Math.abs(Math.sin(this.phase)) * 0.035;
  }

  dispose(): void {
    this.root.removeFromParent();
  }
}

export class RoadieRig extends PersonRig {
  readonly disguiseCase: THREE.Group;
  private casedBlend = 0;

  constructor(scene: THREE.Scene) {
    super(scene, { shirt: 0x1d1c22, legs: 0x4a4a3a, skin: 0xd49a78, hair: 0x7a3f1f, shorts: true, sleeves: false, belly: true, wide: 1.18, scale: 1.02, parts: [] });
    const h = this.head;
    const hr = this.mats.hair;
    h.add(ball(0.155, hr, 0, -0.01, 0.055, 0.98, 0.95, 0.8));
    const pony = cap(0.04, 0.2, hr);
    pony.position.set(0, 0.02, -0.17);
    pony.rotation.x = 0.2;
    h.add(pony);
    this.mouth.position.set(0, 0.052, 0.175);
    h.add(dome(0.176, std(0xe8542a, 0.95), 0.17, 1.45), cyl(0.178, 0.178, 0.06, std(0xc8431f, 0.95), 0, 0.195, 0, 18));
    const lamp = cyl(0.035, 0.035, 0.05, M.metal, 0, 0.215, 0.185, 10);
    lamp.rotation.x = Math.PI / 2;
    const torch = glowSprite(0xfff0c8, 0.34, 0.85);
    torch.position.set(0, 0.215, 0.225);
    h.add(lamp, torch);

    const back = labelMesh('CREW', 0.3, 0.13, { bg: '', fg: '#f2ecdc' });
    back.position.set(0, 0.42, -0.2);
    back.rotation.y = Math.PI;
    const front = labelMesh('NOBODY', 0.26, 0.09, { bg: '', fg: '#f2ecdc' });
    front.position.set(0, 0.42, 0.222);
    const tapeRoll = ring(0.07, 0.03, std(0xc9c9cf, 0.4), 0.25, -0.02, 0.05);
    tapeRoll.rotation.y = 1.4;
    this.body.add(back, front, tapeRoll);

    this.disguiseCase = flightCaseMesh(1);
    this.disguiseCase.scale.setScalar(1.02);
    this.disguiseCase.visible = false;
    scene.add(this.disguiseCase);
  }

  sync(dt: number, t: number, s: RoadieState, hidden: boolean): void {
    if (hidden) {
      this.root.visible = false;
      this.disguiseCase.visible = false;
      return;
    }
    const moving = s.speed > 0.15;
    if (moving) this.walk(dt, s.speed, s.crouch);
    else {
      this.stand(t * 2);
      if (s.crouch) {
        this.hip = 0.46;
        for (const l of this.legs) l.to.set(l.s * 0.17, 0, 0.08);
      }
    }
    this.yaw = s.yaw;
    this.lean = s.crouch ? 0.55 : moving ? 0.1 : 0.03;
    this.head.rotation.x = s.crouch ? -0.45 : 0;
    this.head.rotation.y = moving ? 0 : Math.sin(t * 1.7) * 0.4 * (s.scared ? 1.6 : 1);
    const y = this.hip;
    this.arms.forEach((a, idx) => {
      const swing = Math.cos(this.phase + (idx ? 0 : Math.PI)) * 0.16;
      if (s.holding) a.to.set(a.s * 0.12, y + 0.12 + Math.sin(t * 22 + idx * 2) * 0.05, 0.47);
      else if (s.carryingPlug && idx === 1) a.to.set(0.24, y + 0.12, 0.34);
      else if (s.crouch) a.to.set(a.s * 0.26, y - 0.1, 0.3 + (moving ? swing : 0));
      else a.to.set(a.s * 0.34, y - 0.12, moving ? swing : 0.05);
    });
    this.mouth.scale.y = s.scared ? 3 : 1;
    this.root.position.set(s.x, 0, s.z);
    this.casedBlend += ((s.cased ? 1 : 0) - this.casedBlend) * Math.min(1, dt * 16);
    this.disguiseCase.visible = this.casedBlend > 0.05;
    this.root.visible = this.casedBlend < 0.7;
    this.disguiseCase.position.set(s.x, (1 - this.casedBlend) * 1.3, s.z);
    this.pose(dt);
  }
}

export function guitarMesh(color: number, isBass: boolean): THREE.Group {
  const g = new THREE.Group();
  const mat = std(color, 0.26);
  g.add(
    ball(0.17, mat, 0, 0, 0, 1.1, 1, 0.24),
    ball(0.13, mat, 0.17, 0, 0, 1.1, 1.15, 0.27),
    box(isBass ? 0.86 : 0.68, 0.045, 0.03, M.wood, isBass ? 0.68 : 0.58, 0, 0.03),
    box(0.15, 0.085, 0.03, mat, isBass ? 1.16 : 0.97, 0.01, 0.03),
    box(0.1, 0.07, 0.015, M.chrome, 0.05, 0, 0.05),
  );
  if (!isBass) {
    for (const s of [-1, 1]) g.add(cone(0.06, 0.22, mat, 0.25, s * 0.15, 0, -Math.PI / 2 + s * 0.5));
  }
  return g;
}

export function buildOtherInstruments(p: PersonRig): Record<OtherInstrument, THREE.Group> {
  const acc = new THREE.Group();
  const a = box(0.13, 0.42, 0.24, M.red, -0.2, 0, 0);
  const b = box(0.13, 0.42, 0.24, M.red, 0.2, 0, 0);
  const bel = new THREE.Group();
  for (let i = 0; i < 7; i++) bel.add(box(0.032, i % 2 ? 0.36 : 0.4, i % 2 ? 0.2 : 0.23, i % 2 ? M.black : M.white, -0.13 + i * 0.043, 0, 0));
  a.add(box(0.02, 0.36, 0.09, M.white, -0.07, 0, 0.09));
  acc.add(a, b, bel);
  acc.position.set(0, 0.2, 0.3);
  p.accordionParts = { a, b, bel };

  const har = new THREE.Group();
  har.add(box(0.2, 0.05, 0.06, M.chrome, 0, 0, 0));
  har.position.set(0, 0.79, 0.21);

  const th = new THREE.Group();
  const loop = ring(0.09, 0.012, M.chrome, -0.34, 0.1, 0);
  loop.rotation.x = Math.PI / 2;
  th.add(box(0.5, 0.13, 0.26, M.wood, 0, 0.08, 0), cyl(0.012, 0.012, 0.6, M.chrome, 0.22, 0.42, 0, 8), cyl(0.02, 0.025, 0.95, M.metal, 0, -0.42, 0, 8), loop);
  th.position.set(0, 0.04, 0.42);

  const kt = new THREE.Group();
  kt.add(box(0.72, 0.17, 0.05, std(0xf2f0f5, 0.3), 0.02, 0, 0), box(0.6, 0.1, 0.02, M.black, 0.02, -0.02, 0.03), box(0.38, 0.06, 0.05, std(0xff4fa0, 0.3), 0.55, 0.02, 0));
  for (let i = 0; i < 14; i++) kt.add(box(0.034, 0.09, 0.012, M.white, -0.25 + i * 0.041, -0.02, 0.042, false));
  kt.position.set(-0.05, 0.12, 0.26);
  kt.rotation.z = 0.28;

  return { accordion: acc, harmonica: har, theremin: th, keytar: kt };
}
