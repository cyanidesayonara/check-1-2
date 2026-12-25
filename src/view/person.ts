// Articulated character rig, flight-case roadie and instrument prop meshes.

import * as THREE from 'three';
import type { CharacterLook, OtherInstrument } from '../sim/roster.ts';
import type { RoadieState } from '../sim/show.ts';
import { bake, freeGeometry, live } from './bake.ts';
import { buildFace, buildHand, buildShoe, contactShadow, EAR, skullGeometry, soft, solid, taper, torsoGeometry, type Face } from './body.ts';
import { box, cyl, glowSprite, labelMesh, M, SOFT_GLOW, std } from './materials.ts';

const UP = new THREE.Vector3(0, 1, 0);

export const cap = (r: number, len: number, mat: THREE.Material) => {
  const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, r < 0.03 ? 2 : 4, r < 0.03 ? 7 : 10), mat);
  m.castShadow = true;
  return m;
};
export const ball = (r: number, mat: THREE.Material, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1) => {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, ...(r < 0.06 ? [10, 7] as const : r < 0.12 ? [13, 9] as const : [18, 12] as const)), mat);
  m.position.set(x, y, z);
  m.scale.set(sx, sy, sz);
  m.castShadow = true;
  return m;
};
export const ring = (r: number, tube: number, mat: THREE.Material, x: number, y: number, z: number) => {
  const m = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 6, 22), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
};
export const cone = (r: number, h: number, mat: THREE.Material, x: number, y: number, z: number, rz = 0, rx = 0) => {
  const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 14), mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, 0, rz);
  m.castShadow = true;
  return m;
};
export const dome = (r: number, mat: THREE.Material, y: number, depth = 1.45) => {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 22, 12, 0, Math.PI * 2, 0, depth), mat);
  m.position.y = y;
  m.castShadow = true;
  return m;
};

export function flightCaseMesh(scale = 0.8): THREE.Group {
  const g = new THREE.Group();
  const y = scale * 0.45;
  const [hw, hh, hd] = [scale * 0.575, scale * 0.4, scale * 0.425];
  g.add(box(hw * 2, hh * 2, hd * 2, M.tolex, 0, y, 0));
  for (const x of [-1, 1]) {
    for (const z of [-1, 1]) {
      g.add(box(0.05, hh * 2.02, 0.05, M.metal, x * hw * 0.985, y, z * hd * 0.985));
      for (const v of [-1, 1]) g.add(ball(0.052, M.chrome, x * hw * 0.97, y + v * hh * 0.96, z * hd * 0.97));
      const wheel = cyl(0.045, 0.045, 0.035, M.black, x * hw * 0.72, 0.045, z * hd * 0.7, 12);
      wheel.rotation.z = Math.PI / 2;
      g.add(wheel);
    }
    // Lid seam, butterfly latches and a recessed handle on each end.
    g.add(box(0.012, 0.05, hd * 1.9, M.metal, x * (hw + 0.002), y + hh * 0.42, 0, false), box(0.02, 0.1, hd * 0.6, M.black, x * hw, y, 0, false));
    g.add(box(0.1, 0.13, 0.022, M.chrome, x * hw * 0.55, y + hh * 0.42, hd + 0.006, false), cyl(0.022, 0.022, 0.03, M.metal, x * hw * 0.55, y + hh * 0.42, hd + 0.016, 10));
  }
  g.add(box(hw * 1.94, 0.05, 0.012, M.metal, 0, y + hh * 0.42, hd + 0.002, false));
  const tag = labelMesh('FRAGILE-ISH', scale * 0.8, scale * 0.2);
  tag.position.set(0, y - hh * 0.18, hd + 0.008);
  g.add(tag);
  return bake(g);
}

export interface Limb {
  s: number;
  len: number;
  u: THREE.Object3D;
  l: THREE.Object3D;
  end: THREE.Object3D;
  /** The hand inside an arm's end. It follows the forearm; what is held in the end does not. */
  grip?: THREE.Object3D;
  at: THREE.Vector3;
  to: THREE.Vector3;
}

export class PersonRig {
  readonly root = new THREE.Group();
  readonly body = new THREE.Group();
  readonly head = new THREE.Group();
  readonly face: Face;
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

  private blinkT = 1;
  private lidRest = -0.3;

  constructor(scene: THREE.Scene, look: CharacterLook) {
    this.look = look;
    scene.add(this.root);
    this.root.scale.setScalar(look.scale ?? 1);
    const w = look.wide ?? 1;
    this.thick = 0.2 * w * (look.belly ? 1.05 : 0.78);
    const shirt = soft(look.shirt, look.shiny ? 0.35 : 0.85);
    const legs = soft(look.legs, look.shiny ? 0.3 : 0.85);
    const skin = soft(look.skin, 0.58);
    const hair = soft(look.hair, 0.7);
    this.mats = { shirt, legs, skin, hair };
    const shade = (m: THREE.MeshStandardMaterial, k: number) => soft(m.color.clone().multiplyScalar(k).getHex(), m.roughness);
    const trim = shade(shirt, 0.62);

    this.root.add(live(this.body));
    const hips = solid(new THREE.SphereGeometry(0.182 * w, 18, 12), legs, 0, -0.02, 0);
    hips.scale.set(1, 0.72, look.belly ? 0.98 : 0.8);
    const depth = look.belly ? 1.0 : 0.76;
    const hem = solid(new THREE.TorusGeometry((look.belly ? 0.203 : 0.173) * w, 0.012, 8, 28), trim, 0, 0.012, 0);
    const neckline = solid(new THREE.TorusGeometry(0.088 * w, 0.013, 8, 24), trim, 0, 0.605, 0);
    for (const loop of [hem, neckline]) { loop.rotation.x = Math.PI / 2; loop.scale.y = depth; }
    this.body.add(solid(torsoGeometry(w, Boolean(look.belly)), shirt), hips, hem, neckline);

    this.head.position.y = 0.705;
    // A touch over life size: faces have to read from the back of the room.
    this.head.scale.setScalar(1.12);
    this.body.add(live(this.head));
    // Everybody gets their own nose and their own amount of sleep, from the colors they already have.
    const own = ((look.skin ^ (look.shirt * 7) ^ (look.hair * 3)) >>> 0) % 97 / 97;
    const nose = ball(0.032 + own * 0.014, shade(skin, 0.94), 0, 0.112, 0.168, 0.9 + own * 0.3, 1, 1.1);
    this.head.add(cyl(0.06, 0.072, 0.17, skin, 0, -0.05, -0.005, 16), solid(skullGeometry(), skin, 0, 0.125, 0), nose, EAR(skin, -1), EAR(skin, 1));
    this.face = buildFace(skin.color, hair.color, own);
    this.lidRest = -0.5 + own * 0.42;
    this.blinkT = 1 + own * 4;
    live(this.face.lids);
    this.head.add(this.face.group);
    this.mouth = live(ball(0.042, std(0x4d1a1f, 0.5), 0, 0.045, 0.148, 1, 1, 1));
    this.mouth.geometry.scale(1, 0.24, 0.42);
    this.head.add(this.mouth);

    const seg = (...parts: THREE.Mesh[]): THREE.Group => { const g = live(new THREE.Group()); g.add(...parts); this.root.add(g); return g; };
    const bare = look.sleeves === false;
    const buildArm = (s: number): Limb => {
      const end = live(new THREE.Group());
      const grip = buildHand(skin, s);
      end.add(live(grip));
      this.root.add(end);
      const upper = seg(solid(taper(0.074 * w, 0.054, 0.25, 18, 6), shirt));
      const lower = seg(solid(taper(0.05, 0.038, 0.24), bare ? skin : shirt));
      if (bare) upper.add(solid(taper(0.052, 0.05, 0.1), skin, 0, 0.1, 0), solid(new THREE.CylinderGeometry(0.06, 0.064 * w, 0.03, 16), trim, 0, 0.055, 0));
      else lower.add(solid(new THREE.CylinderGeometry(0.047, 0.05, 0.045, 16), trim, 0, 0.115, 0));
      return { s, len: 0.29, u: upper, l: lower, end, grip, at: new THREE.Vector3(s * 0.3, 0.75, 0), to: new THREE.Vector3(s * 0.3, 0.75, 0) };
    };
    const buildLeg = (s: number): Limb => {
      const foot = live(buildShoe(look.boots));
      this.root.add(foot);
      const lower = seg(solid(taper(0.072, 0.05, 0.4), look.shorts ? skin : legs));
      const cuff = look.shorts ? -0.16 : 0.17;
      lower.add(solid(new THREE.CylinderGeometry(look.shorts ? 0.082 : 0.062, look.shorts ? 0.088 : 0.066, 0.05, 16), shade(legs, 0.72), 0, cuff, 0));
      if (look.shorts) lower.add(solid(new THREE.CylinderGeometry(0.056, 0.06, 0.09, 14), M.white, 0, 0.16, 0));
      return { s, len: 0.44, u: seg(solid(taper(0.104 * w, 0.074, 0.4), legs)), l: lower, end: foot, at: new THREE.Vector3(s * 0.12, 0, 0), to: new THREE.Vector3(s * 0.12, 0, 0) };
    };
    this.arms = [buildArm(-1), buildArm(1)];
    this.legs = [buildLeg(-1), buildLeg(1)];
    this.root.add(contactShadow(SOFT_GLOW, 1.0 * w, 0.78));
  }

  /** For heads that are something else: helmets, pigeons and hair down to the chin. */
  hideFace(): void {
    this.face.group.visible = false;
    this.mouth.visible = false;
    this.face.group.removeFromParent();
  }

  /** Merges the finished outfit. Call it once, after the last hat. */
  finish(): void {
    for (const part of [this.body, ...this.arms.flatMap((a) => [a.u, a.l, a.end]), ...this.legs.flatMap((l) => [l.u, l.l, l.end])]) bake(part);
  }

  private blink(dt: number): void {
    this.blinkT -= dt;
    if (this.blinkT < -0.13) this.blinkT = 2.4 + ((this.blinkT * -1000) % 1) * 2.6 + this.lidRest * -2;
    this.face.lids.rotation.x = this.blinkT < 0 ? 0.95 : this.lidRest;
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
    limb.grip?.quaternion.copy(limb.l.quaternion);
  }

  pose(dt: number): void {
    this.blink(dt);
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
    freeGeometry(this.root);
  }
}

/** Off the floor while being thrown out: enough to see, low enough to stay in the picture. */
const FLY_HEIGHT = 0.4;
/** From the wrist to the middle of a plug held in the fist. */
const PLUG_IN_HAND = new THREE.Vector3(0, 0, 0.13);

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
    h.add(dome(0.176, soft(0xe8542a, 0.95), 0.17, 1.45), cyl(0.18, 0.18, 0.055, soft(0xc8431f, 0.95), 0, 0.195, 0, 24), cyl(0.183, 0.183, 0.026, M.black, 0, 0.215, 0, 24));
    const lamp = cyl(0.035, 0.035, 0.05, M.metal, 0, 0.215, 0.185, 10);
    lamp.rotation.x = Math.PI / 2;
    const torch = glowSprite(0xfff0c8, 0.34, 0.85);
    torch.position.set(0, 0.215, 0.225);
    h.add(lamp, torch);

    const back = labelMesh('CREW', 0.3, 0.13, { bg: '', fg: '#f2ecdc', px: 700 });
    back.position.set(0, 0.4, -0.236);
    back.rotation.y = Math.PI;
    const front = labelMesh('NOBODY', 0.26, 0.09, { bg: '', fg: '#f2ecdc', px: 700 });
    front.position.set(0, 0.4, 0.238);
    const tapeRoll = ring(0.07, 0.03, std(0xc9c9cf, 0.4), 0.25, -0.02, 0.05);
    tapeRoll.rotation.y = 1.4;
    const belt = cyl(0.222, 0.222, 0.045, M.black, 0, 0.0, 0, 28);
    const radio = box(0.075, 0.12, 0.05, M.black, -0.225, 0.0, 0.07);
    this.body.add(back, front, tapeRoll, belt, radio, cyl(0.007, 0.007, 0.12, M.black, -0.245, 0.1, 0.07, 6), box(0.05, 0.03, 0.02, M.brass, 0, 0, 0.222, false));
    this.finish();

    this.disguiseCase = flightCaseMesh(1);
    this.disguiseCase.scale.setScalar(1.02);
    this.disguiseCase.visible = false;
    scene.add(this.disguiseCase);
  }

  /** Where the hand that carries a plug is right now. */
  grip(out: THREE.Vector3): THREE.Vector3 {
    this.root.updateMatrix();
    return out.copy(this.arms[1].at).add(PLUG_IN_HAND).applyMatrix4(this.root.matrix);
  }

  /** `flying` is true while the roadie is being thrown off the stage. */
  sync(dt: number, t: number, s: RoadieState, hidden: boolean, flying = false): void {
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
      if (flying) a.to.set(a.s * 0.5, y + 0.75 + Math.sin(t * 26 + idx * 2.4) * 0.16, 0.12);
      else if (s.holding) a.to.set(a.s * 0.12, y + 0.12 + Math.sin(t * 22 + idx * 2) * 0.05, 0.47);
      else if (s.carryingPlug && idx === 1) a.to.set(0.24, y + 0.12, 0.34);
      else if (s.crouch) a.to.set(a.s * 0.26, y - 0.1, 0.3 + (moving ? swing : 0));
      else a.to.set(a.s * 0.34, y - 0.12, moving ? swing : 0.05);
    });
    this.mouth.scale.y = s.scared ? 3 : 1;
    if (flying) this.lean = -0.35;
    this.root.position.set(s.x, flying ? FLY_HEIGHT : 0, s.z);
    this.casedBlend += ((s.cased ? 1 : 0) - this.casedBlend) * Math.min(1, dt * 16);
    this.disguiseCase.visible = this.casedBlend > 0.05;
    this.root.visible = this.casedBlend < 0.7;
    this.disguiseCase.position.set(s.x, (1 - this.casedBlend) * 1.3, s.z);
    this.pose(dt);
  }
}

export function buildOtherInstruments(p: PersonRig): Record<OtherInstrument, THREE.Group> {
  const acc = new THREE.Group();
  const a = box(0.13, 0.42, 0.24, M.red, -0.2, 0, 0);
  const b = box(0.13, 0.42, 0.24, M.red, 0.2, 0, 0);
  const bel = new THREE.Group();
  for (let i = 0; i < 7; i++) bel.add(box(0.032, i % 2 ? 0.36 : 0.4, i % 2 ? 0.2 : 0.23, i % 2 ? M.black : M.white, -0.13 + i * 0.043, 0, 0));
  a.add(box(0.02, 0.36, 0.09, M.white, -0.07, 0, 0.09));
  acc.add(live(a), live(b), live(bel));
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
