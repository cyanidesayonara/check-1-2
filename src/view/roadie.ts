// You: a roadie in a crew shirt, and the flight case that nobody ever looks inside.

import * as THREE from 'three';
import type { RoadieState } from '../sim/show.ts';
import { bake } from './bake.ts';
import { buildBrows, buildHair } from './hair.ts';
import { box, cyl, glowSprite, labelMesh, M, std } from './materials.ts';
import { PersonRig } from './rig.ts';
import { ball, ring } from './shapes.ts';
import { Clay, skinOf, type V3 } from './sculpt.ts';
import { FINE } from './surface.ts';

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
    g.add(
      box(0.1, 0.13, 0.022, M.chrome, x * hw * 0.55, y + hh * 0.42, hd + 0.006, false),
      cyl(0.022, 0.022, 0.03, M.metal, x * hw * 0.55, y + hh * 0.42, hd + 0.016, 10),
    );
  }
  g.add(box(hw * 1.94, 0.05, 0.012, M.metal, 0, y + hh * 0.42, hd + 0.002, false));
  const tag = labelMesh('FRAGILE-ISH', scale * 0.8, scale * 0.2);
  tag.position.set(0, y - hh * 0.18, hd + 0.008);
  g.add(tag);
  return bake(g);
}

/** Off the floor while being thrown out: enough to see, low enough to stay in the picture. */
const FLY_HEIGHT = 0.4;
/** From the wrist to the middle of a plug held in the fist. */
const PLUG_IN_HAND = new THREE.Vector3(0, 0, 0.13);

/** How fine the hat is cut, in meters. The camera mostly sees it from across the room. */
const WOOL = FINE ? 0.013 : 0.018;

/** A knitted hat, folded up once, and the ponytail that comes out under it. */
function hat(rig: PersonRig): void {
  const wool = new THREE.Color(0xd9481f);
  const fold = new THREE.Color(0xa8330f);
  const box3: [V3, V3] = [
    [-0.21, 0.13, -0.23],
    [0.21, 0.41, 0.21],
  ];
  const top = new Clay()
    .blob([0, 0.2, -0.02], [0.175, 0.172, 0.18], 0.03)
    .slice([0, 0.2, 0], [0, -1, 0])
    .rough((x, _y, z) => Math.abs(Math.sin(Math.atan2(x, z + 0.02) * 22)) * 0.006);
  const brim = new Clay()
    .add((x, y, z) => {
      const r = Math.hypot(x, (z + 0.018) / 1.03);
      return Math.hypot(r - 0.172, Math.max(0, Math.abs(y - 0.213) - 0.026)) - 0.016;
    })
    .rough((x, _y, z) => Math.abs(Math.sin(Math.atan2(x, z + 0.02) * 22)) * 0.007);
  rig.locks.push(
    skinOf(top.at, ...box3, WOOL, {
      color: (o) => {
        o.copy(wool);
      },
      finish: 0.97,
    }),
    skinOf(brim.at, ...box3, WOOL, {
      color: (o) => {
        o.copy(fold);
      },
      finish: 0.97,
    }),
  );
  const hair = new THREE.Color(rig.look.hair);
  const tail = new Clay()
    .blob([0, 0.12, -0.05], [0.158, 0.1, 0.135], 0.03)
    .carve((x, y, z) => Math.hypot(x, y - 0.08, z - 0.12) - 0.17, 0.03)
    .tube([0, 0.12, -0.17], [0, 0.04, -0.235], 0.03, 0.045, 0.03)
    .tube([0, 0.04, -0.235], [0.012, -0.16, -0.21], 0.045, 0.01, 0.03)
    .rough((x, y) => Math.abs(Math.sin(x * 95 + Math.sin(y * 22))) * 0.007);
  rig.locks.push(
    skinOf(tail.at, [-0.18, -0.19, -0.3], [0.18, 0.24, 0.08], WOOL * 1.1, {
      color: (o) => {
        o.copy(hair);
      },
      finish: 0.65,
    }),
  );
}

export class RoadieRig extends PersonRig {
  readonly disguiseCase: THREE.Group;
  private casedBlend = 0;

  constructor(scene: THREE.Scene) {
    super(scene, {
      wear: 'crew',
      shirt: 0x29272e,
      legs: 0x5d5a42,
      skin: 0xd49a78,
      hair: 0x7a3f1f,
      shorts: true,
      sleeves: false,
      belly: true,
      wide: 1.18,
      scale: 1.02,
      parts: ['beard'],
    });
    this.locks.push(...buildHair('beard', this.look), buildBrows(this.look, this.traits));
    hat(this);
    const lamp = cyl(0.03, 0.036, 0.045, M.metal, 0, 0.225, 0.188, 14);
    lamp.rotation.x = Math.PI / 2;
    const lens = cyl(0.026, 0.026, 0.006, std(0xfff4d6, 0.2, { emissive: 0xffe9b0, emissiveIntensity: 1.4 }), 0, 0.225, 0.213, 14);
    lens.rotation.x = Math.PI / 2;
    const torch = glowSprite(0xfff0c8, 0.26, 0.7);
    torch.position.set(0, 0.225, 0.225);
    this.head.add(lamp, lens, torch);

    const tapeRoll = ring(0.055, 0.024, std(0xc9c9cf, 0.4), 0.262, -0.075, 0.06);
    tapeRoll.rotation.y = 1.4;
    const radio = box(0.065, 0.12, 0.045, M.black, -0.262, -0.02, 0.06);
    this.body.add(
      tapeRoll,
      radio,
      cyl(0.006, 0.008, 0.11, M.black, -0.28, 0.09, 0.06, 6),
      box(0.04, 0.018, 0.012, std(0x3dff7a, 0.4, { emissive: 0x2aa855 }), -0.262, 0.02, 0.085, false),
    );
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
    this.relax();
    this.arms.forEach((a, idx) => {
      const swing = Math.cos(this.phase + (idx ? 0 : Math.PI)) * 0.16;
      if (flying) {
        a.to.set(a.s * 0.5, y + 0.75 + Math.sin(t * 26 + idx * 2.4) * 0.16, 0.12);
        a.hand!.hold('open');
      } else if (s.holding) {
        a.to.set(a.s * 0.12, y + 0.12 + Math.sin(t * 22 + idx * 2) * 0.05, 0.47);
        a.hand!.hold('fist');
      } else if (s.carryingPlug && idx === 1) {
        a.to.set(0.24, y + 0.12, 0.34);
        a.hand!.hold('fist');
        a.palm.set(-1, 0.4, 0);
      } else if (s.crouch) a.to.set(a.s * 0.26, y - 0.1, 0.3 + (moving ? swing : 0));
      else a.to.set(a.s * 0.36, y - 0.1, moving ? swing : 0.05);
    });
    this.say(flying ? 0.9 : s.scared ? 0.5 : 0);
    if (flying) this.lean = -0.35;
    this.root.position.set(s.x, flying ? FLY_HEIGHT : 0, s.z);
    this.casedBlend += ((s.cased ? 1 : 0) - this.casedBlend) * Math.min(1, dt * 16);
    this.disguiseCase.visible = this.casedBlend > 0.05;
    this.root.visible = this.casedBlend < 0.7;
    this.disguiseCase.position.set(s.x, (1 - this.casedBlend) * 1.3, s.z);
    this.pose(dt);
  }
}
