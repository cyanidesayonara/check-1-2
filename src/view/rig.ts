// A person who can be posed: bones for the sculpted body, reaching arms and legs, hands that turn and a face.

import * as THREE from 'three';
import type { CharacterLook, OtherInstrument } from '../sim/roster.ts';
import { bake, freeGeometry, live } from './bake.ts';
import { contactShadow, soft } from './body.ts';
import { buildFigure } from './figure.ts';
import { ARM, armRest, hipOf, LEG, LEG_REST, shoulderOf } from './layers.ts';
import { buildShoe, Hand } from './hands.ts';
import { SOFT_GLOW } from './materials.ts';
import { clamp01, smooth, toGeometry, weld, type Field, type Hide, type V3 } from './sculpt.ts';
import { hairy } from './strands.ts';
import { FINE, wornMaterial } from './surface.ts';
import { heavy, solid, STAND } from './life.ts';
import { MOVE, type Move, type Traits, traitsOf } from './heads.ts';
import { buildEyes, buildHead, type Face } from './skull.ts';

export interface Limb {
  s: number;
  len: number;
  u: THREE.Bone;
  l: THREE.Bone;
  rest: THREE.Vector3;
  /** The hand or the foot. What a hand holds hangs in here and turns with it. */
  end: THREE.Group;
  hand?: Hand;
  /** Which way the palm faces, seen from the person. */
  palm: THREE.Vector3;
  /** Which way the fingers point. Null follows the forearm. */
  aim: THREE.Vector3 | null;
  at: THREE.Vector3;
  to: THREE.Vector3;
}

const vec = (v: V3) => new THREE.Vector3(...v);
/** The head sits this far above the hips, a touch over life size: faces have to read from the back of the room. */
const HEAD_Y = 0.705;
export const HEAD_SCALE = 1.04;
/** The ankle is this far off the floor. */
const ANKLE = 0.08;
const MOVES = Object.keys(MOVE).length;
/** How fast a face changes its mind, per second. A mouth keeps up with a song. */
const MOOD_SPEED = 9;

/** How much of its size an eyeball loses behind a closed lid. */
const EYE_GIVES = 0.1;
/** A shadow with nobody to throw it. */
const UNSEEN = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
/** Horns and brims stop counting this far from the neck. */
const SHADOW_REACH = new THREE.Vector3(0.24, 0.5, 0.24);

export class PersonRig {
  readonly root = new THREE.Group();
  readonly body = new THREE.Bone();
  readonly head = new THREE.Group();
  readonly face: Face;
  readonly traits: Traits;
  readonly arms: [Limb, Limb];
  readonly legs: [Limb, Limb];
  readonly mats: { shirt: THREE.MeshStandardMaterial; legs: THREE.MeshStandardMaterial; skin: THREE.MeshStandardMaterial; hair: THREE.MeshStandardMaterial };
  readonly look: CharacterLook;
  /** Hair, beards and anything else that is sculpted onto the skull. */
  readonly locks: Hide[] = [];
  /** Ties, scarves and aprons: sculpted, and stiff enough to go where the chest goes. */
  readonly worn: Hide[] = [];
  hip = STAND;
  yaw = 0;
  lean = 0;
  twist = 0;
  /** Hips to one side in meters, and the chest leaning back over the foot. */
  sway = 0;
  tilt = 0;
  phase = 0;
  /** Moved toward the crowd by this much, for the picture only. */
  closer = 0;
  hairs: { group: THREE.Group; a: number }[] = [];
  cape: THREE.Mesh | null = null;
  capeRest: Float32Array | null = null;
  axe: THREE.Object3D | null = null;
  otherAxes: Record<OtherInstrument, THREE.Group> | null = null;
  accordionParts: { a: THREE.Object3D; b: THREE.Object3D; bel: THREE.Group } | null = null;

  private readonly figure: THREE.SkinnedMesh;
  private skull: THREE.Mesh | null = null;
  private masked = false;
  private mouth = 0;
  private blinkT = 1;
  private glance = 0;
  private readonly lidRest: number;
  /** Poses are where a body is going. These are how it gets there. */
  private readonly torso = { lean: solid(), twist: solid(), tilt: solid(), sway: solid(), hip: heavy() };
  private readonly neck = [heavy(), heavy(), heavy()] as const;
  private fresh = true;
  /** What the face is on its way to, and what it shows now. */
  private readonly mood = new Float32Array(MOVES);
  private readonly shown = new Float32Array(MOVES);
  private readonly q = {
    a: new THREE.Quaternion(),
    b: new THREE.Quaternion(),
    m: new THREE.Matrix4(),
    x: new THREE.Vector3(),
    y: new THREE.Vector3(),
    z: new THREE.Vector3(),
  };

  constructor(scene: THREE.Scene, look: CharacterLook) {
    this.look = look;
    scene.add(this.root);
    this.root.scale.setScalar(look.scale ?? 1);
    const w = look.wide ?? 1;
    this.mats = {
      shirt: soft(look.shirt, look.shiny ? 0.35 : 0.85),
      legs: soft(look.legs, look.shiny ? 0.3 : 0.85),
      skin: soft(look.skin, 0.58),
      hair: soft(look.hair, 0.7),
    };
    this.traits = traitsOf(look);
    this.face = buildEyes(this.traits);
    this.lidRest = -0.62 + this.traits.tired * 0.44;
    this.blinkT = 1 + this.traits.nose * 4;
    this.head.position.y = HEAD_Y;
    this.head.scale.setScalar(HEAD_SCALE);
    this.head.add(this.face.group);
    this.body.add(live(this.head));
    this.root.add(live(this.body));

    const limb = (s: number, len: number, rest: V3, end: THREE.Group, hand?: Hand): Limb => {
      const [u, l] = [new THREE.Bone(), new THREE.Bone()];
      this.root.add(live(u), live(l), live(end));
      return {
        s,
        len,
        u,
        l,
        rest: vec(rest),
        end,
        hand,
        palm: new THREE.Vector3(-s, 0, 0),
        aim: null,
        at: new THREE.Vector3(s * 0.3, 0.75, 0),
        to: new THREE.Vector3(s * 0.3, 0.75, 0),
      };
    };
    const arm = (s: number): Limb => {
      const hand = new Hand(s, look.parts.includes('knight') ? look.shirt : look.skin, look.parts.includes('knight'));
      const end = new THREE.Group();
      end.add(live(hand.mesh));
      return limb(s, ARM, armRest(s), end, hand);
    };
    const leg = (s: number): Limb => {
      const end = new THREE.Group();
      end.add(live(buildShoe(look.boots, s)));
      return limb(s, LEG, LEG_REST, end);
    };
    this.arms = [arm(-1), arm(1)];
    this.legs = [leg(-1), leg(1)];
    this.figure = live(buildFigure(look, { body: this.body, limbs: [...this.arms, ...this.legs].flatMap((l) => [l.u, l.l]) }));
    this.root.add(this.figure, contactShadow(SOFT_GLOW, 1.0 * w, 0.78));
  }

  /** For heads that are something else: helmets, pigeons and hair down to the chin. */
  hideFace(): void {
    this.masked = true;
    this.face.group.removeFromParent();
  }

  /** How far out the shirt is at a point on the chest or, facing back, on the shoulders. */
  front(x: number, y: number, facing = 1): number {
    const shirt = this.figure.userData.shirt as Field;
    let z = 0.42;
    for (let i = 0; i < 40 && z > 0; i++) {
      const d = shirt(x, y, z * facing);
      if (d < 0.0015) break;
      z -= d * 0.8;
    }
    return z * facing;
  }

  /** How high the shoulder is, over a point beside the neck. */
  top(x: number): number {
    const shirt = this.figure.userData.shirt as Field;
    let y = 0.8;
    for (let i = 0; i < 40; i++) {
      const d = shirt(x, y, -0.01);
      if (d < 0.0015) break;
      y -= d * 0.8;
    }
    return y;
  }

  /** Pushes a point out of the shirt if it has sunk in. */
  readonly lift = (x: number, y: number, z: number): number => {
    const w = smooth(0.565, 0.5, y) * smooth(0.02, 0.05, Math.abs(z));
    if (w === 0) return z;
    const out = this.front(x, y, Math.sign(z)) + Math.sign(z) * 0.004;
    return z + ((z > 0 ? Math.max(z, out) : Math.min(z, out)) - z) * w;
  };

  /** Sculpts the head and merges the outfit. Call it once, after the last hat. */
  finish(): void {
    if (!this.masked || this.locks.length) {
      this.skull = live(buildHead(this.look, this.traits, this.locks, this.masked));
      this.head.add(this.skull);
      if (!FINE) this.castPlainly(this.skull);
    }
    if (this.worn.length) {
      const worn = live(hairy(new THREE.Mesh(toGeometry(weld(...this.worn)), wornMaterial())));
      worn.castShadow = true;
      this.body.add(worn);
    }
    for (const part of [this.body, ...this.arms.map((a) => a.end), ...this.legs.map((l) => l.end)]) bake(part);
    this.say(0);
  }

  /** On a phone an egg the size of the hair throws the shadow. Nobody counts curls on the floor. */
  private castPlainly(skull: THREE.Mesh): void {
    skull.castShadow = false;
    skull.geometry.computeBoundingBox();
    const { min, max } = skull.geometry.boundingBox!;
    const egg = live(new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 9), UNSEEN));
    max.min(SHADOW_REACH);
    min.max(SHADOW_REACH.clone().negate());
    egg.position.copy(min).add(max).multiplyScalar(0.5);
    egg.scale.copy(max).sub(min);
    egg.castShadow = true;
    this.head.add(egg);
  }

  /** Opens the mouth: 0 is shut, 1 is the last note of the song. */
  say(open: number): void {
    this.mouth = Math.max(0, Math.min(1, open));
  }

  /** Pulls a face: smile 1 is a big one. What is not named goes back to rest. */
  feel(moves: Partial<Record<Move, number>>): void {
    this.mood.fill(0);
    for (const [k, v] of Object.entries(moves)) this.mood[MOVE[k as Move]] = v;
  }

  /** Moves the face a little way to what it should show. */
  private show(dt: number): void {
    const to = this.skull?.morphTargetInfluences;
    if (!to?.length) return;
    const k = Math.min(1, dt * MOOD_SPEED);
    for (let i = 0; i < MOVES; i++) this.shown[i]! += (this.mood[i]! - this.shown[i]!) * k;
    for (let i = 0; i < MOVES; i++) to[i] = this.shown[i]!;
    to[MOVE.jaw] = this.shown[MOVE.jaw]! + this.mouth;
    // Lips go round as a mouth opens and relax again when it is wide.
    to[MOVE.round]! += Math.sin(this.mouth * Math.PI) * 0.35;
    to[MOVE.blink] = this.blinkT < 0 ? 1 : Math.min(1, this.lidRest + this.shown[MOVE.blink]!);
    // Halfway down, a lid cuts the corner. The ball shrinks a little behind it.
    for (const eye of this.face.eyes) eye.scale.setScalar(1 - EYE_GIVES * clamp01(to[MOVE.blink]!));
  }

  get mouthHeight(): number {
    return (this.hip + HEAD_Y + 0.02 * HEAD_SCALE) * (this.look.scale ?? 1);
  }

  /** Every arm forgets how it was held a moment ago. */
  relax(): void {
    for (const a of this.arms) {
      a.aim = null;
      a.palm.set(-a.s, 0, 0.25);
      a.hand!.hold('rest');
    }
  }

  private blink(dt: number): void {
    this.blinkT -= dt;
    if (this.blinkT < -0.13) {
      this.blinkT = 2.4 + ((this.blinkT * -1000) % 1) * 2.6 + this.lidRest * -2;
      // Eyes that never move are a doll's. They settle somewhere new with every blink.
      this.glance = Math.sin(this.blinkT * 91) * 0.24;
    }
    this.face.eyes.forEach((eye, i) => {
      eye.rotation.y = (i ? -0.07 : 0.07) + this.glance;
    });
    this.show(dt);
  }

  private solve(limb: Limb, from: THREE.Vector3, to: THREE.Vector3, pole: THREE.Vector3): void {
    const { a, b } = this.q;
    const d = to.clone().sub(from);
    let n = d.length();
    const max = limb.len * 1.985;
    if (n > max) {
      d.multiplyScalar(max / n);
      n = max;
    }
    const dir = d.clone().normalize();
    pole.addScaledVector(dir, -pole.dot(dir)).normalize();
    const mid = from
      .clone()
      .addScaledVector(dir, n / 2)
      .addScaledVector(pole, Math.sqrt(Math.max(0, limb.len ** 2 - (n * n) / 4)));
    const end = from.clone().add(d);
    const upper = mid.clone().sub(from).normalize();
    const lower = end.clone().sub(mid).normalize();
    // Each bone turns by the shortest way from where it was sculpted, so cloth never wrings itself.
    const rest = limb.rest.clone().applyQuaternion(this.body.quaternion);
    limb.u.position.copy(from);
    limb.u.quaternion.copy(a.setFromUnitVectors(rest, upper)).multiply(this.body.quaternion);
    limb.l.position.copy(mid);
    limb.l.quaternion.copy(b.setFromUnitVectors(upper, lower)).multiply(limb.u.quaternion);
    limb.end.position.copy(end);
    if (limb.hand) this.turnHand(limb, lower);
  }

  private turnHand(limb: Limb, forearm: THREE.Vector3): void {
    const { a, m, x, y, z } = this.q;
    y.copy(limb.aim ?? forearm).normalize();
    z.copy(limb.palm).addScaledVector(y, -limb.palm.dot(y));
    if (z.lengthSq() < 1e-4) z.set(0, 0, 1).addScaledVector(y, -y.z);
    z.normalize();
    limb.end.quaternion.slerp(a.setFromRotationMatrix(m.makeBasis(x.crossVectors(y, z), y, z)), 0.45);
  }

  /** Takes body and head some of the way to their pose. The first time they are simply there. */
  private settle(dt: number): void {
    const { lean, twist, tilt, sway, hip } = this.torso;
    const { rotation: turn } = this.head;
    const all = [
      [lean, this.lean],
      [twist, this.twist],
      [tilt, this.tilt],
      [sway, this.sway],
      [hip, this.hip],
      [this.neck[0], turn.x],
      [this.neck[1], turn.y],
      [this.neck[2], turn.z],
    ] as const;
    for (const [spring, to] of all) {
      if (this.fresh) spring.at = to;
      else spring.to(to, dt);
    }
    this.fresh = false;
    this.body.position.set(sway.at, hip.at, 0);
    this.body.rotation.set(lean.at, twist.at, tilt.at);
    turn.set(this.neck[0].at, this.neck[1].at, this.neck[2].at);
  }

  pose(dt: number): void {
    this.blink(dt);
    this.settle(dt);
    this.root.rotation.y = this.yaw;
    this.body.updateMatrix();
    const k = Math.min(1, dt * 22);
    for (const a of this.arms) {
      a.at.lerp(a.to, k);
      this.solve(a, vec(shoulderOf(this.look, a.s)).applyMatrix4(this.body.matrix), a.at, new THREE.Vector3(a.s * 0.7, -0.5, -0.6));
    }
    for (const l of this.legs) {
      l.at.lerp(l.to, k);
      this.solve(l, vec(hipOf(l.s)).applyMatrix4(this.body.matrix), l.at.clone().setY(l.at.y + ANKLE), new THREE.Vector3(l.s * 0.25, 0, 1));
      l.end.position.y -= ANKLE;
    }
  }

  stand(t: number, bob = 0.02): void {
    for (const l of this.legs) l.to.set(l.s * 0.14, 0, l.s * 0.04);
    this.hip = STAND - 0.01 + Math.sin(t) * bob;
    this.sway = this.tilt = 0;
  }

  walk(dt: number, speed: number, crouch = false): void {
    this.phase += dt * (crouch ? 9 : 5.2 + speed * 1.6);
    const stride = Math.min(0.34, speed * 0.1);
    this.legs.forEach((l, i) => {
      const q = this.phase + i * Math.PI;
      l.to.set(l.s * 0.11, Math.max(0, Math.sin(q)) * 0.17, Math.cos(q) * stride);
    });
    this.hip = (crouch ? 0.52 : STAND - 0.045) + Math.abs(Math.sin(this.phase)) * 0.035;
    // Weight goes over the foot that is down, and the shoulders turn against the hips.
    const side = Math.sin(this.phase);
    this.sway = side * 0.03;
    this.tilt = side * 0.05;
    this.twist = Math.cos(this.phase) * (crouch ? 0.06 : 0.16);
  }

  dispose(): void {
    this.root.removeFromParent();
    const mat = this.figure.material as THREE.MeshStandardMaterial;
    mat.map?.dispose();
    mat.dispose();
    this.figure.skeleton.dispose();
    freeGeometry(this.root);
  }
}
