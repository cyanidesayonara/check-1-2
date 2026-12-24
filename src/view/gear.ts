// Stage beams, fake-brand amps, mystery case, wind machine, bargain strips and rubber cables.

import * as THREE from 'three';
import type { GearKind } from '../sim/roster.ts';
import { BEAM_TEX, box, cyl, DISPLAY_FONT, glowSprite, labelMesh, M, makeTexture, std } from './materials.ts';

const DOWN = new THREE.Vector3(0, -1, 0);

export class BeamRig {
  readonly from: THREE.Vector3;
  private readonly cone: THREE.Mesh;
  private readonly mat: THREE.MeshBasicMaterial;
  private readonly lamp: THREE.Sprite;
  private readonly pool: THREE.Sprite;
  private readonly ring: THREE.Mesh;
  private readonly ringMat: THREE.MeshBasicMaterial;
  private readonly can: THREE.Mesh;
  private readonly dir = new THREE.Vector3();

  constructor(scene: THREE.Scene, x: number, y: number, z: number, color: number, radius: number, showPool = false) {
    this.from = new THREE.Vector3(x, y, z);
    const geom = new THREE.CylinderGeometry(0.11, radius, 1, 22, 1, true);
    geom.translate(0, -0.5, 0);
    this.mat = new THREE.MeshBasicMaterial({
      map: BEAM_TEX,
      color,
      transparent: true,
      opacity: 0.22,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
    });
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
    this.can = cyl(0.19, 0.15, 0.4, M.black, x, y + 0.12, z, 12);
    scene.add(this.cone, this.lamp, this.pool, this.ring, this.can);
  }

  aim(tx: number, ty: number, tz: number, power: number, color?: number, danger = false, poolRadius?: number): void {
    this.dir.set(tx - this.from.x, ty - this.from.y, tz - this.from.z);
    const len = this.dir.length() || 1;
    this.cone.scale.set(1, len, 1);
    this.cone.quaternion.setFromUnitVectors(DOWN, this.dir.normalize());
    this.can.quaternion.copy(this.cone.quaternion);
    this.mat.opacity = 0.36 * power;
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
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), std(color, 0.72));
    this.mesh.castShadow = true;
    this.plug = new THREE.Group();
    const prong = cyl(0.02, 0.02, 0.1, M.metal, 0, 0, 0.14, 6);
    prong.rotation.x = Math.PI / 2;
    this.plug.add(box(0.12, 0.12, 0.2, M.white), prong);
    scene.add(this.mesh, this.plug);
  }

  setEndpoints(a: THREE.Vector3, b: THREE.Vector3, held: boolean): void {
    const k = `${a.x.toFixed(2)},${a.y.toFixed(2)},${a.z.toFixed(2)},${b.x.toFixed(2)},${b.y.toFixed(2)},${b.z.toFixed(2)},${held ? 1 : 0}`;
    this.plug.position.copy(b);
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
    this.mesh.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 22, 0.026, 5);
  }
}

function buildAmpBox(w: number, h: number, d: number, title: string, clothHex: string): { group: THREE.Group; ledPos: [number, number, number]; top: number } {
  const g = new THREE.Group();
  g.add(box(w, h, d, M.tolex, 0, h / 2 + 0.05, 0));
  const grilleMap = makeTexture(96, 96, (q) => {
    q.fillStyle = clothHex;
    q.fillRect(0, 0, 96, 96);
    for (let i = 0; i < 48; i++) {
      q.fillStyle = i % 2 ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.18)';
      q.fillRect(i * 2, 0, 1, 96);
      q.fillRect(0, i * 2, 96, 1);
    }
  });
  const grille = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.88, h * 0.62), new THREE.MeshStandardMaterial({ map: grilleMap, roughness: 1 }));
  grille.position.set(0, h * 0.4 + 0.02, d / 2 + 0.006);
  g.add(grille, box(w * 0.88, h * 0.17, 0.02, std(0xc9a14e, 0.4, { metalness: 0.6 }), 0, h * 0.85, d / 2 + 0.01));
  for (let i = 0; i < 6; i++) {
    const knob = cyl(0.03, 0.034, 0.05, M.black, -w * 0.32 + i * w * 0.115, h * 0.85, d / 2 + 0.04, 8);
    knob.rotation.x = Math.PI / 2;
    g.add(knob);
  }
  const badge = labelMesh(title, w * 0.74, h * 0.18, { bg: '', fg: '#f2ecdc', font: DISPLAY_FONT });
  badge.position.set(0, h * 0.52, d / 2 + 0.02);
  g.add(badge);
  return { group: g, ledPos: [w * 0.36, h * 0.85, d / 2 + 0.05], top: h + 0.05 };
}

export function buildGearRig(kind: GearKind): GearRig {
  let group = new THREE.Group();
  let ledPos: [number, number, number] = [0, 1, 0];
  let top = 1.1;
  let lid: THREE.Group | undefined;
  let blades: THREE.Group | undefined;
  let stand: THREE.Group | undefined;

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
    group.add(box(1.65, 0.16, 0.46, std(0xb22f2a, 0.4), 0, 0.98, 0));
    const keysTex = makeTexture(512, 80, (q) => {
      q.fillStyle = '#f4efe2';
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
    badge.position.set(0, 0.98, 0.236);
    group.add(manual, badge);
    ledPos = [0.7, 1.08, 0.18];
  } else if (kind === 'vocals') {
    group.add(cyl(0.2, 0.22, 0.05, M.black, 0, 0.03, 0));
    stand = new THREE.Group();
    stand.position.set(0, 0.05, 0);
    stand.add(cyl(0.018, 0.022, 1.48, M.chrome, 0, 0.72, 0, 8));
    const holder = cyl(0.045, 0.03, 0.2, M.black, 0, 1.47, -0.05, 10);
    holder.rotation.x = -0.8;
    const micBall = new THREE.Mesh(new THREE.SphereGeometry(0.064, 12, 10), M.metal);
    micBall.position.set(0, 1.54, -0.13);
    const scarf = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.9), std(0xd0246a, 0.8, { side: THREE.DoubleSide }));
    scarf.position.set(0.05, 1.0, 0.03);
    stand.add(holder, micBall, scarf);
    group.add(stand);
    ledPos = [0, 1.3, 0.05];
    top = 1.62;
  } else if (kind === 'drums') {
    group.add(box(0.72, 0.42, 0.5, M.tolex, 0, 0.23, 0), box(0.62, 0.02, 0.4, M.metal, 0, 0.45, 0));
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
    lid = new THREE.Group();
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
    group.add(cyl(0.3, 0.36, 0.1, M.black, 0, 0.05, 0));
    const fan = new THREE.Group();
    fan.position.y = 0.6;
    fan.add(new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.05, 10, 24), M.red));
    blades = new THREE.Group();
    for (let i = 0; i < 4; i++) {
      const hub = new THREE.Group();
      hub.rotation.z = (i * Math.PI) / 2;
      const blade = box(0.36, 0.16, 0.02, M.chrome, 0.2, 0, 0);
      blade.rotation.x = 0.5;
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
  const tape = new THREE.Group();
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
  const halo = glowSprite(0x3dff7a, 0.4, 0.65);
  halo.position.copy(led.position);
  (stand ?? group).add(led, halo);
  return { group, ledMat, halo, tape, top, lid, blades, stand };
}
