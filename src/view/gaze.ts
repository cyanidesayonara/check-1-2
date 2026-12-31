// The singer's eyes, for whoever has to keep out of them: a wedge of light on the floor that stops at anything solid, and a mark over the head.

import * as THREE from 'three';
import { covers, GAZE_HALF } from '../sim/stealth.ts';
import type { ShowState } from '../sim/show.ts';
import { CAMERA_Z } from './framing.ts';
import { HAND_FONT, makeTexture } from './materials.ts';

/** Rays across the wedge, and how far each goes over the boards. */
const RAYS = 40;
const REACH = 9.5;
/** How solid the wedge is along each ray, from the singer's feet to where it ends. The camera is low, so it has to be bold. */
const FADE = [0.95, 0.8, 0.45] as const;
/** The middle is thinner than the two edges. The edges are what a player steers by. */
const MIDDLE = 0.5;
const EDGE_RAYS = 2;
/** The beam through the air, from the eyes to the end of the wedge. */
const EYES_Y = 1.62;
const BEAM = [0.5, 0.05] as const;
/** In the dark the eyes see nothing, and the wedge says so. */
const DARK_SHARE = 0.18;
const SEARCHING = new THREE.Color(0xffc61a);
const FOUND = new THREE.Color(0xff1e08);
/** The mark over the singer's head, in meters above the floor. */
const MARK_Y = 2.55;

/** "You are here", for when something big stands between the player and the roadie. */
const HERE_Y = 2.4;

const mark = (sign: string, back: string) => makeTexture(128, 128, (g) => {
  g.fillStyle = back;
  g.beginPath(); g.arc(64, 58, 50, 0, 7); g.fill();
  g.beginPath(); g.moveTo(48, 100); g.lineTo(80, 100); g.lineTo(64, 126); g.fill();
  g.fillStyle = '#17141a';
  g.font = `86px ${HAND_FONT}`;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(sign, 64, 62);
});

/** A see-through sheet whose points move every frame. */
function sheet(colors: number[], index: number[]): THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial> {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array((colors.length / 4) * 3), 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 4));
  geo.setIndex(index);
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, toneMapped: false }));
  mesh.frustumCulled = false;
  mesh.visible = false;
  return mesh;
}

export class Gaze {
  private readonly wedge: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly beam: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly sign: THREE.Sprite;
  private readonly signs: { ask: THREE.Texture; look: THREE.Texture };
  private readonly here: THREE.Sprite;
  private shown = 0;

  constructor(scene: THREE.Scene) {
    const flat = { floor: [] as number[], air: [] as number[] }, index = { floor: [] as number[], air: [] as number[] };
    for (let i = 0; i < RAYS; i++) {
      const share = Math.min(i, RAYS - 1 - i) < EDGE_RAYS ? 1 : MIDDLE;
      for (const f of FADE) flat.floor.push(1, 1, 1, f * share);
      for (const f of BEAM) flat.air.push(1, 1, 1, f);
      if (i + 1 === RAYS) continue;
      for (const j of [0, 1]) { const a = i * 3 + j, b = a + 3; index.floor.push(a, b, a + 1, b, b + 1, a + 1); }
      index.air.push(i * 2, i * 2 + 1, i * 2 + 3);
    }
    this.wedge = sheet(flat.floor, index.floor);
    this.beam = sheet(flat.air, index.air);
    // Over the pools of the lamps, or a bright show washes it out.
    this.wedge.renderOrder = 3;
    this.beam.renderOrder = 4;
    this.signs = { ask: mark('?', '#f0b02c'), look: mark('!', '#ff5a38') };
    this.sign = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.signs.ask, depthTest: false, fog: false }));
    this.sign.scale.setScalar(0.62);
    this.sign.visible = false;
    this.sign.renderOrder = 5;
    this.here = new THREE.Sprite(new THREE.SpriteMaterial({
      depthTest: false, fog: false, transparent: true,
      map: makeTexture(64, 64, (g) => {
        g.fillStyle = '#ff7a3a'; g.strokeStyle = '#17141a'; g.lineWidth = 6; g.lineJoin = 'round';
        g.beginPath(); g.moveTo(8, 12); g.lineTo(56, 12); g.lineTo(32, 54); g.closePath(); g.fill(); g.stroke();
      }),
    }));
    this.here.scale.setScalar(0.4);
    this.here.visible = false;
    this.here.renderOrder = 5;
    scene.add(this.wedge, this.beam, this.sign, this.here);
  }

  sync(state: ShowState, dt: number, live: boolean, cameraX: number): void {
    this.here.visible = live && !state.watch && this.lost(state, cameraX);
    this.here.position.set(state.roadie.x, HERE_Y + Math.sin(state.t * 6) * 0.05, state.roadie.z);
    const looking = live && state.lookActiveT > 0, v = state.band.vocals;
    this.sign.visible = looking || (live && state.warnedLook);
    if (this.sign.visible) {
      this.sign.material.map = looking ? this.signs.look : this.signs.ask;
      this.sign.position.set(v.x, MARK_Y + Math.abs(Math.sin(state.t * (looking ? 5 : 9))) * 0.09, v.z);
    }
    this.shown += ((looking ? 1 : 0) - this.shown) * Math.min(1, dt * 12);
    this.wedge.visible = this.beam.visible = this.shown > 0.03;
    if (!this.wedge.visible) return;
    for (const m of [this.wedge.material, this.beam.material]) {
      m.color.copy(state.gaze.sees ? FOUND : SEARCHING);
      m.opacity = this.shown * (state.blackout ? DARK_SHARE : 0.85);
    }
    this.draw(state);
  }

  /** True when something solid stands between the camera and the roadie. */
  private lost(state: ShowState, cameraX: number): boolean {
    const { x, z } = state.roadie, dx = cameraX - x, dz = CAMERA_Z - z, len = Math.hypot(dx, dz);
    return covers(state).some((c) => {
      const cx = c.x - x, cz = c.z - z, along = (cx * dx + cz * dz) / len;
      return !c.low && along > 0.2 && Math.abs(cx * dz - cz * dx) / len < c.r * 0.8;
    });
  }

  private draw(state: ShowState): void {
    const { x, z } = state.band.vocals, pos = this.wedge.geometry.attributes.position!, air = this.beam.geometry.attributes.position!;
    const solid = covers(state).filter((c) => !c.low);
    for (let i = 0; i < RAYS; i++) {
      const a = state.gaze.a + ((i / (RAYS - 1)) * 2 - 1) * GAZE_HALF, dx = Math.sin(a), dz = Math.cos(a);
      let far = REACH;
      for (const c of solid) {
        const cx = c.x - x, cz = c.z - z, along = cx * dx + cz * dz, off = Math.abs(cx * dz - cz * dx);
        if (along > 0.35 && off < c.r) far = Math.min(far, along - Math.sqrt(c.r * c.r - off * off) * 0.6);
      }
      // Not down into the crowd, nor up the back wall.
      if (dz > 0.01) far = Math.min(far, (3.0 - z) / dz);
      if (dz < -0.01) far = Math.min(far, (-4.7 - z) / dz);
      [0.35, 0.35 + (far - 0.35) * 0.45, Math.max(0.36, far)].forEach((r, j) => pos.setXYZ(i * 3 + j, x + dx * r, 0.035, z + dz * r));
      air.setXYZ(i * 2, x + dx * 0.2, EYES_Y, z + dz * 0.2);
      air.setXYZ(i * 2 + 1, x + dx * far, 0.04, z + dz * far);
    }
    pos.needsUpdate = air.needsUpdate = true;
  }
}
