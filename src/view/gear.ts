// Stage beams, fake-brand amps, mystery case, wind machine, bargain strips and rubber cables.

import * as THREE from 'three';
import type { GearKind } from '../sim/roster.ts';
import { bake, live } from './bake.ts';
import { contactShadow, soft, solid, taper } from './body.ts';
import { BEAM_TEX, box, cyl, DISPLAY_FONT, glowSprite, labelMesh, M, makeTexture, SOFT_GLOW, std } from './materials.ts';
import { smoky } from './smoke.ts';

const DOWN = new THREE.Vector3(0, -1, 0);

export class BeamRig {
  readonly from: THREE.Vector3;
  private readonly cone: THREE.Mesh;
  private readonly mat: THREE.MeshBasicMaterial;
  private readonly lamp: THREE.Sprite;
  private readonly pool: THREE.Sprite;
  private readonly ring: THREE.Mesh;
  private readonly ringMat: THREE.MeshBasicMaterial;
  private readonly can: THREE.Group;
  private readonly dir = new THREE.Vector3();

  constructor(scene: THREE.Scene, x: number, y: number, z: number, color: number, radius: number, showPool = false) {
    this.from = new THREE.Vector3(x, y, z);
    const geom = new THREE.CylinderGeometry(0.11, radius, 1, 22, 1, true);
    geom.translate(0, -0.5, 0);
    this.mat = smoky(new THREE.MeshBasicMaterial({
      map: BEAM_TEX,
      color,
      transparent: true,
      opacity: 0.22,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
    }));
    this.cone = new THREE.Mesh(geom, this.mat);
    this.cone.position.copy(this.from);
    this.lamp = glowSprite(color, 1.05);
    this.lamp.position.copy(this.from);
    this.pool = glowSprite(color, radius * 2.35, 0);
    this.pool.visible = showPool;
    this.ringMat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.ring = new THREE.Mesh(new THREE.RingGeometry(radius * 0.86, radius * 0.99, 28), this.ringMat);
    this.ring.rotation.x = -Math.PI / 2;
    this.ring.visible = showPool;
    this.can = new THREE.Group();
    this.can.position.set(x, y, z);
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.05, 20), M.metal);
    this.can.add(cyl(0.13, 0.19, 0.36, M.black, 0, 0.16, 0, 20), lens, cyl(0.09, 0.13, 0.1, M.black, 0, 0.38, 0, 16));
    for (const s of [-1, 1]) this.can.add(box(0.02, 0.4, 0.06, M.metal, s * 0.215, 0.26, 0, false));
    bake(this.can);
    scene.add(this.cone, this.lamp, this.pool, this.ring, this.can);
  }

  aim(tx: number, ty: number, tz: number, power: number, color?: number, danger = false, poolRadius?: number): void {
    this.dir.set(tx - this.from.x, ty - this.from.y, tz - this.from.z);
    const len = this.dir.length() || 1;
    this.cone.scale.set(1, len, 1);
    this.cone.quaternion.setFromUnitVectors(DOWN, this.dir.normalize());
    this.can.quaternion.copy(this.cone.quaternion);
    this.mat.opacity = 0.4 * power;
    this.lamp.material.opacity = Math.min(1, power * 1.1);
    if (this.pool.visible) {
      this.pool.position.set(tx, 0.04, tz);
      this.pool.material.opacity = Math.min(0.45, power * 0.34);
      this.ring.position.set(tx, 0.025, tz);
      if (poolRadius) this.ring.scale.setScalar(poolRadius / 1.35);
      this.ringMat.opacity = power > 0.05 ? (danger ? 0.72 : Math.min(0.22, power * 0.2)) : 0;
      this.ringMat.color.setHex(danger ? 0xff3018 : color ?? 0xffffff);
    }
    if (color !== undefined) {
      this.mat.color.setHex(danger ? 0xff4022 : color);
      this.lamp.material.color.setHex(color);
      this.pool.material.color.setHex(danger ? 0xff3b22 : color);
    }
  }
}

export interface GearRig {
  group: THREE.Group;
  ledMat: THREE.MeshBasicMaterial;
  halo: THREE.Sprite;
  tape: THREE.Group;
  top: number;
  lid?: THREE.Group;
  blades?: THREE.Group;
  stand?: THREE.Group;
  /** Slides the mic up or down its stand to a mouth at this height. */
  setHeight?: (y: number) => void;
}

export interface StripRig {
  group: THREE.Group;
  lampMat: THREE.MeshBasicMaterial;
  halo: THREE.Sprite;
}

export class CableRig {
  private readonly mesh: THREE.Mesh;
  private readonly plug: THREE.Group;
  private key = '';
  private readonly curlSeed: number;

  constructor(scene: THREE.Scene, color: number, curlSeed: number) {
    this.curlSeed = curlSeed;
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), soft(color, 0.5));
    this.mesh.castShadow = true;
    this.plug = new THREE.Group();
    const prong = cyl(0.02, 0.02, 0.1, M.metal, 0, 0, 0.14, 6);
    prong.rotation.x = Math.PI / 2;
    this.plug.add(box(0.12, 0.12, 0.2, M.white), prong, box(0.13, 0.13, 0.03, M.red, 0, 0, -0.06, false));
    bake(this.plug);
    scene.add(this.mesh, this.plug);
  }

  setEndpoints(a: THREE.Vector3, b: THREE.Vector3, held: boolean, yaw = 0): void {
    const k = `${a.x.toFixed(2)},${a.y.toFixed(2)},${a.z.toFixed(2)},${b.x.toFixed(2)},${b.y.toFixed(2)},${b.z.toFixed(2)},${held ? 1 : 0}`;
    this.plug.position.copy(b);
    this.plug.rotation.y = yaw;
    this.mesh.visible = true;
    this.plug.visible = true;
    if (k === this.key) return;
    this.key = k;
    const d = b.clone().sub(a);
    const len = Math.hypot(d.x, d.z);
    const side = new THREE.Vector3(-d.z, 0, d.x).normalize();
    const pts: THREE.Vector3[] = [a.clone(), a.clone().lerp(b, 0.08).setY(Math.min(a.y, 0.12))];
    for (let i = 1; i < 5; i++) {
      const p = a.clone().lerp(b, i / 5).addScaledVector(side, Math.sin(i * 2.1 + this.curlSeed) * Math.min(0.45, len * 0.11));
      p.y = held ? 0.03 + (i === 4 ? b.y * 0.35 : 0) : 0.03;
      pts.push(p);
    }
    pts.push(b.clone());
    this.mesh.geometry.dispose();
    this.mesh.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.026, 7);
  }
}

/** A head on a cabinet: chrome corners, piping round the grille, a handle and a proper control plate. */
function buildAmpBox(w: number, h: number, d: number, title: string, clothHex: string): { group: THREE.Group; ledPos: [number, number, number]; top: number } {
  const g = new THREE.Group();
  const headH = h * 0.26;
  const cabH = h - headH - 0.015;
  const cabY = 0.05 + cabH / 2;
  const headY = 0.05 + h - headH / 2;
  const front = d / 2;
  g.add(box(w, cabH, d, M.tolex, 0, cabY, 0), box(w * 0.96, headH, d * 0.82, M.tolex, 0, headY, d * 0.06));
  const weave = makeTexture(128, 128, (q) => {
    q.fillStyle = clothHex;
    q.fillRect(0, 0, 128, 128);
    for (let y = 0; y < 32; y++) {
      for (let x = 0; x < 32; x++) {
        q.fillStyle = (x + y) % 2 ? 'rgba(255,240,215,0.16)' : 'rgba(0,0,0,0.3)';
        q.fillRect(x * 4, y * 4, 3, 3);
      }
    }
  });
  weave.wrapS = weave.wrapT = THREE.RepeatWrapping;
  weave.repeat.set(3, 3);
  const [gw, gh] = [w * 0.87, cabH * 0.84];
  const grille = new THREE.Mesh(new THREE.PlaneGeometry(gw, gh), new THREE.MeshStandardMaterial({ map: weave, roughness: 1 }));
  grille.position.set(0, cabY, front + 0.004);
  g.add(grille);
  const piping = std(0xd8c9a0, 0.5);
  for (const s of [-1, 1]) {
    g.add(box(gw + 0.03, 0.016, 0.018, piping, 0, cabY + (s * gh) / 2, front + 0.006, false), box(0.016, gh, 0.018, piping, (s * gw) / 2, cabY, front + 0.006, false));
    for (const v of [-1, 1]) g.add(box(0.085, 0.085, 0.085, M.chrome, s * (w / 2 - 0.034), cabY + v * (cabH / 2 - 0.034), front - 0.034));
    g.add(cyl(0.035, 0.035, 0.05, M.black, s * w * 0.38, 0.025, d * 0.3, 12), box(0.05, 0.03, 0.05, M.chrome, s * 0.13, headY + headH / 2 + 0.01, d * 0.06));
  }
  g.add(box(0.26, 0.025, 0.045, M.black, 0, headY + headH / 2 + 0.03, d * 0.06));
  const face = d * 0.06 + d * 0.41;
  g.add(box(w * 0.9, headH * 0.42, 0.02, std(0xc9a14e, 0.3, { metalness: 0.75 }), 0, headY - headH * 0.17, face + 0.006, false));
  for (let i = 0; i < 6; i++) {
    const knob = cyl(0.03, 0.036, 0.045, M.black, -w * 0.36 + i * w * 0.108, headY - headH * 0.17, face + 0.034, 16);
    knob.rotation.x = Math.PI / 2;
    g.add(knob, box(0.006, 0.026, 0.004, M.white, -w * 0.36 + i * w * 0.108, headY - headH * 0.17 + 0.012, face + 0.058, false));
  }
  const badge = labelMesh(title, w * 0.62, headH * 0.42, { bg: '', fg: '#f2ecdc', font: DISPLAY_FONT });
  badge.position.set(0, headY + headH * 0.24, face + 0.008);
  g.add(badge, contactShadow(SOFT_GLOW, w * 1.7, d * 2.4, 0.85));
  return { group: g, ledPos: [w * 0.36, headY - headH * 0.17, face + 0.04], top: h + 0.05 };
}

/** The scarf on the mic stand: three narrow tails that swing out from a knot, not a curtain. */
function buildScarf(): THREE.Group {
  const g = new THREE.Group();
  const cloth = soft(0xd0246a, 0.7, { side: THREE.DoubleSide });
  const accent = soft(0xf0b428, 0.7, { side: THREE.DoubleSide });
  ([[-0.06, 0.62, cloth], [0.05, 0.5, accent], [0.0, 0.74, cloth]] as const).forEach(([lean, len, mat], i) => {
    const geo = new THREE.PlaneGeometry(0.06, len, 3, 14);
    const p = geo.attributes.position!;
    for (let k = 0; k < p.count; k++) {
      const down = 0.5 - p.getY(k) / len;
      const side = p.getX(k);
      p.setXYZ(k, side * (0.75 + down * 0.7) + lean * down * 2.2, p.getY(k) - len / 2, Math.sin(down * 7 + i * 2) * 0.03 * down + side * Math.sin(down * 5 + i) * 0.7 + 0.03);
    }
    geo.computeVertexNormals();
    g.add(solid(geo, mat));
  });
  const knot = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.02, 8, 14), cloth);
  knot.rotation.x = Math.PI / 2;
  g.add(knot);
  return g;
}

/** The middle of the mic on a stand nobody has touched. */
const MIC_Y = 1.6;

export function buildGearRig(kind: GearKind): GearRig {
  let group = new THREE.Group();
  let ledPos: [number, number, number] = [0, 1, 0];
  let top = 1.1;
  let lid: THREE.Group | undefined;
  let blades: THREE.Group | undefined;
  let stand: THREE.Group | undefined;
  let setHeight: GearRig['setHeight'];

  if (kind === 'guitar') {
    ({ group, ledPos, top } = buildAmpBox(1.15, 1.5, 0.55, 'Loudmouth', '#5c4a3a'));
  } else if (kind === 'bass') {
    ({ group, ledPos, top } = buildAmpBox(1.25, 1.75, 0.62, 'Big Nigel', '#33353f'));
  } else if (kind === 'piano') {
    for (const s of [-1, 1]) {
      const leg = box(0.05, 1.15, 0.05, M.metal, 0, 0.48, s * 0.12);
      leg.rotation.z = s * 0.75;
      group.add(leg);
    }
    const shell = std(0xa92620, 0.28);
    group.add(box(1.65, 0.13, 0.46, shell, 0, 0.985, 0), box(1.58, 0.05, 0.16, M.black, 0, 1.055, 0.13), contactShadow(SOFT_GLOW, 2.2, 1.0, 0.7));
    for (const s of [-1, 1]) {
      group.add(box(0.05, 0.17, 0.48, M.wood, s * 0.845, 0.995, 0));
      const foot = box(0.05, 0.04, 0.5, M.black, s * 0.42, 0.05, 0);
      group.add(foot);
    }
    for (let i = 0; i < 9; i++) group.add(cyl(0.016, 0.018, 0.025, i % 3 ? M.white : M.red, -0.6 + i * 0.1, 1.09, 0.13, 12));
    const keysTex = makeTexture(1024, 160, (q) => {
      q.scale(2, 2);
      q.fillStyle = '#e6dfce';
      q.fillRect(0, 0, 512, 80);
      q.fillStyle = '#17161a';
      for (let i = 0; i < 36; i++) {
        q.fillRect(i * 14.2, 0, 1.5, 80);
        if (i % 7 !== 2 && i % 7 !== 6) q.fillRect(i * 14.2 + 9, 0, 9, 50);
      }
    });
    const manual = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.24), new THREE.MeshStandardMaterial({ map: keysTex, roughness: 0.4 }));
    manual.rotation.set(-Math.PI / 2, 0, Math.PI);
    manual.position.set(0, 1.064, -0.08);
    const badge = labelMesh('Plinkmaster', 1.2, 0.15, { bg: '', fg: '#f2ecdc', font: DISPLAY_FONT });
    badge.position.set(0, 0.985, 0.236);
    group.add(manual, badge);
    ledPos = [0.7, 1.095, 0.18];
  } else if (kind === 'vocals') {
    group.add(cyl(0.19, 0.215, 0.035, M.black, 0, 0.022, 0, 32), cyl(0.05, 0.075, 0.04, M.chrome, 0, 0.055, 0), contactShadow(SOFT_GLOW, 0.8, 0.8, 0.7));
    stand = live(new THREE.Group());
    stand.position.set(0, 0.05, 0);
    stand.add(cyl(0.018, 0.022, 0.86, M.chrome, 0, 0.42, 0, 14), cyl(0.03, 0.03, 0.09, M.black, 0, 0.86, 0, 14));
    const mast = live(new THREE.Group());
    mast.add(cyl(0.013, 0.013, 0.66, M.chrome, 0, 1.12, 0, 12));
    const holder = solid(taper(0.021, 0.034, 0.17), std(0x26242b, 0.42, { metalness: 0.4 }), 0, 1.478, -0.055);
    holder.rotation.x = -0.8;
    const micBall = new THREE.Mesh(new THREE.SphereGeometry(0.056, 24, 16), std(0x8d8d96, 0.42, { metalness: 0.85 }));
    micBall.position.set(0, 1.553, -0.133);
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.008, 8, 28), M.chrome);
    band.position.copy(micBall.position);
    band.rotation.x = Math.PI / 2 - 0.8;
    // The wire mesh over the ball: rings one way, meridians the other.
    const wire = std(0x3c3b43, 0.5, { metalness: 0.7 });
    for (let i = 0; i < 7; i++) {
      const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.0565, 0.0016, 4, 24), wire);
      hoop.position.copy(micBall.position);
      hoop.rotation.set(-0.8, (i / 7) * Math.PI, 0);
      mast.add(hoop);
    }
    const scarf = buildScarf();
    scarf.position.set(0, 1.0, 0.012);
    mast.add(holder, micBall, band);
    stand.add(mast, scarf);
    setHeight = (y) => { mast.position.y = Math.max(-0.22, Math.min(0.24, y - MIC_Y)); };
    group.add(stand);
    ledPos = [0, 1.075, 0.022]; // Above the knot: lower down, the scarf blows over it.
    top = 1.62;
  } else if (kind === 'drums') {
    group.add(box(0.72, 0.42, 0.5, M.tolex, 0, 0.23, 0), box(0.62, 0.02, 0.4, M.metal, 0, 0.45, 0), contactShadow(SOFT_GLOW, 1.2, 0.95, 0.8));
    for (const x of [-1, 1]) for (const y of [0.05, 0.41]) group.add(box(0.07, 0.07, 0.07, M.chrome, x * 0.33, y, 0.222));
    for (let i = 0; i < 5; i++) group.add(cyl(0.03, 0.03, 0.05, i % 2 ? M.red : M.white, -0.24 + i * 0.12, 0.48, 0.05, 8));
    const badge = labelMesh('Thumpco', 0.6, 0.18, { bg: '', fg: '#f2ecdc', font: DISPLAY_FONT });
    badge.position.set(0, 0.22, 0.256);
    group.add(badge);
    ledPos = [0.28, 0.5, 0.14];
    top = 0.55;
  } else if (kind === 'other') {
    const w = 1.0;
    const d = 0.52;
    group.add(box(w, 0.26, d, M.tolex, 0, 0.15, 0), box(w * 0.9, 0.02, d * 0.84, std(0x8c1d3a, 1), 0, 0.285, 0));
    group.add(box(w * 1.005, 0.016, d * 1.01, M.brass, 0, 0.275, 0, false), contactShadow(SOFT_GLOW, 1.6, 1.1, 0.8));
    for (const x of [-0.3, 0.3]) group.add(box(0.07, 0.09, 0.02, M.brass, x, 0.24, d / 2 + 0.006, false));
    lid = live(new THREE.Group());
    lid.position.set(0, 0.29, -d / 2);
    lid.add(box(w, 0.2, d, M.tolex, 0, 0.1, d / 2));
    const topTag = labelMesh('OTHER', 0.72, 0.24);
    topTag.rotation.x = -Math.PI / 2;
    topTag.position.set(0, 0.205, d / 2);
    lid.add(topTag);
    const frontTag = labelMesh('OTHER', 0.6, 0.18);
    frontTag.position.set(-0.05, 0.15, d / 2 + 0.006);
    group.add(lid, frontTag);
    ledPos = [0.4, 0.17, d / 2 + 0.03];
    top = 0.6;
  } else {
    group.add(cyl(0.27, 0.33, 0.07, M.black, 0, 0.04, 0, 28), cyl(0.03, 0.035, 0.2, M.chrome, 0, 0.12, 0), contactShadow(SOFT_GLOW, 1.2, 1.0, 0.8));
    const fan = new THREE.Group();
    fan.position.y = 0.66;
    const red = std(0xb8261f, 0.3);
    for (const [r, tube, z, mat] of [[0.46, 0.035, 0.07, red], [0.46, 0.035, -0.07, red], [0.31, 0.007, 0.1, M.chrome], [0.17, 0.007, 0.115, M.chrome]] as const) {
      const hoop = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 10, 40), mat);
      hoop.position.z = z;
      hoop.castShadow = true;
      fan.add(hoop);
    }
    const drumWall = new THREE.Mesh(new THREE.CylinderGeometry(0.47, 0.47, 0.15, 36, 1, true), std(0xb8261f, 0.3, { side: THREE.DoubleSide }));
    drumWall.rotation.x = Math.PI / 2;
    drumWall.castShadow = true;
    fan.add(drumWall);
    for (let i = 0; i < 12; i++) {
      const spoke = cyl(0.005, 0.005, 0.46, M.chrome, 0, 0, 0, 5);
      const a = (i / 12) * Math.PI * 2;
      spoke.position.set(Math.sin(a) * 0.23, Math.cos(a) * 0.23, 0.1);
      spoke.rotation.z = -a;
      fan.add(spoke);
    }
    const motor = cyl(0.1, 0.075, 0.22, M.black, 0, 0, -0.13, 20);
    motor.rotation.x = Math.PI / 2;
    const nose = cyl(0.05, 0.05, 0.03, red, 0, 0, 0.12, 18);
    nose.rotation.x = Math.PI / 2;
    fan.add(motor, nose);
    blades = live(new THREE.Group());
    for (let i = 0; i < 4; i++) {
      const hub = new THREE.Group();
      hub.rotation.z = (i * Math.PI) / 2;
      const blade = solid(new THREE.SphereGeometry(0.2, 16, 8), M.metal, 0.22, 0, 0);
      blade.scale.set(1, 0.5, 0.05);
      blade.rotation.x = 0.55;
      hub.add(blade);
      blades.add(hub);
    }
    fan.add(blades);
    fan.rotation.y = -2.2;
    const tag = labelMesh('Star\u2019s wind', 0.62, 0.15, { bg: '#c92a24', fg: '#ffffff' });
    tag.position.set(0, 0.1, 0.37);
    group.add(fan, tag);
    ledPos = [0.3, 0.14, 0.3];
    top = 1.15;
  }

  const tapeMat = std(0xd8dde4, 0.36, { metalness: 0.25 });
  const tape = live(new THREE.Group());
  tape.visible = false;
  for (const [rz, zOff] of [[0.22, 0.36], [-0.18, 0.56]] as const) {
    const strip = box(0.72, 0.014, 0.11, tapeMat, 0, 0.015, zOff, false);
    strip.rotation.y = rz;
    tape.add(strip);
  }
  group.add(tape);

  const ledMat = new THREE.MeshBasicMaterial({ color: 0x3dff7a });
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), ledMat);
  led.position.set(...ledPos);
  const halo = glowSprite(0x3dff7a, kind === 'vocals' ? 0.2 : 0.4, 0.65);
  if (kind === 'vocals') led.scale.setScalar(0.45);
  halo.position.copy(led.position);
  (stand ?? group).add(led, halo);
  return { group: bake(group), ledMat, halo, tape, top, lid, blades, stand, setHeight };
}
