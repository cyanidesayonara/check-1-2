// Three distinct 3D venue shells (The Damp Cellar, The Civic Ballroom, Mudfest Main Stage).
// Toggled cleanly in O(1) so switching stops on the tour leaks no GPU resources.

import * as THREE from 'three';
import type { VenueId } from '../sim/venues.ts';
import { bake } from './bake.ts';
import { box, cyl, glowSprite, M, std } from './materials.ts';
import { buildProps, FuseBox } from './props.ts';
import { ballroomWall, column, drape, festivalSky, truss } from './setpieces.ts';
import { brickSurface, posterTexture } from './textures.ts';

export interface VenueLook {
  bg: number;
  fogNear: number;
  fogFar: number;
  floorTint: number;
  hemiSky: number;
  hemiGround: number;
  c1Override?: number;
  c2Override?: number;
}

export const VENUE_LOOKS: Record<VenueId, VenueLook> = {
  cellar: {
    bg: 0x09070c,
    fogNear: 15,
    fogFar: 34,
    floorTint: 0xffffff,
    hemiSky: 0xb9a8d8,
    hemiGround: 0x2a1e24,
  },
  ballroom: {
    bg: 0x140c16,
    fogNear: 18,
    fogFar: 42,
    floorTint: 0xdcc0a0,
    hemiSky: 0xf4dca8,
    hemiGround: 0x3b1f27,
    c1Override: 0xffc65c,
    c2Override: 0x1fc7b8,
  },
  festival: {
    bg: 0x0c1528,
    fogNear: 20,
    fogFar: 52,
    floorTint: 0x9aa4b2,
    hemiSky: 0x89b8ff,
    hemiGround: 0x1c2530,
    c1Override: 0x2ad4ff,
    c2Override: 0xff7633,
  },
};

function buildCellarShell(): THREE.Group {
  const g = new THREE.Group();
  const backWall = new THREE.Mesh(new THREE.PlaneGeometry(21.6, 8), new THREE.MeshStandardMaterial({ ...brickSurface(), bumpScale: 3, roughness: 0.94 }));
  backWall.position.set(0, 4, -4.9);
  backWall.receiveShadow = true;
  g.add(backWall);

  for (const s of [-1, 1]) {
    g.add(box(0.3, 8, 8.3, std(0x362c31, 0.95), s * 10.9, 4, -0.9));
    for (const [z, depth] of [[-4, 1.2], [-1.35, 0.9]] as const) {
      g.add(drape(depth, 6.6, 0x2e2836, s * 6.25, z));
    }
  }
  g.add(box(21.6, 0.4, 0.4, M.black, 0, 7.1, 2.6));
  // Pipes that have been painted over more often than fixed, and what is left of last month's posters.
  const pipe = std(0x4a3f42, 0.5, { metalness: 0.35 });
  for (const [y, r] of [[5.75, 0.07], [5.98, 0.045]] as const) {
    const run = cyl(r, r, 21, pipe, 0, y, -4.78, 12);
    run.rotation.z = Math.PI / 2;
    g.add(run);
  }
  for (const x of [-5.55, 5.2]) {
    g.add(cyl(0.055, 0.055, 5.75, pipe, x, 2.88, -4.8, 12));
    for (const y of [1.1, 3.6]) g.add(cyl(0.085, 0.085, 0.07, M.metal, x, y, -4.8, 12));
  }
  ([[-5.1, 2.5, 0.05], [4.75, 2.35, -0.07], [5.75, 2.6, 0.04], [-7.0, 2.2, -0.03]] as const).forEach(([x, y, tilt], i) => {
    const poster = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.87), new THREE.MeshStandardMaterial({ map: posterTexture(i), roughness: 0.95 }));
    poster.position.set(x, y, -4.86);
    poster.rotation.z = tilt;
    poster.receiveShadow = true;
    g.add(poster);
  });
  return g;
}

function buildBallroomShell(): THREE.Group {
  const g = new THREE.Group();
  const panelTex = ballroomWall();
  panelTex.wrapS = THREE.RepeatWrapping;
  panelTex.repeat.set(2.5, 1);
  const backWall = new THREE.Mesh(new THREE.PlaneGeometry(23, 9.2), new THREE.MeshStandardMaterial({ map: panelTex, roughness: 0.72 }));
  backWall.position.set(0, 4.5, -4.95);
  backWall.receiveShadow = true;
  g.add(backWall);

  const gold = std(0xd8ad4a, 0.32, { metalness: 0.65 });
  const velvet = std(0x6e1424, 0.94), ivory = std(0xb9a78a, 0.7);
  for (const s of [-1, 1]) {
    g.add(box(0.35, 9.2, 8.8, std(0x341c27, 0.85), s * 11.2, 4.6, -0.9));
    // Tall gilded hall pilasters and heavy crimson velvet wing drapes.
    g.add(column(6.85, 0.26, ivory, gold, s * 6.45, 2.1), column(7.4, 0.22, ivory, gold, s * 5.65, -4.62));
    // A lamp on the wall with two arms and one bulb that works.
    g.add(cyl(0.07, 0.07, 0.03, gold, s * 4.98, 2.75, -4.9, 14).rotateX(Math.PI / 2), cyl(0.012, 0.012, 0.3, gold, s * 4.98, 2.75, -4.78, 6).rotateZ(Math.PI / 2));
    for (const arm of [-1, 1]) g.add(cyl(0.05, 0.03, 0.05, gold, s * 4.98 + arm * 0.15, 2.8, -4.78, 10), cyl(0.026, 0.03, 0.1, std(0xfff0cc, 0.5, arm < 0 ? { emissive: 0xffc870, emissiveIntensity: 1.6 } : {}), s * 4.98 + arm * 0.15, 2.87, -4.78, 8));
    const lamp = glowSprite(0xffc870, 0.9, 0.5);
    lamp.position.set(s * 4.98 - 0.15, 2.9, -4.7);
    g.add(lamp);
    for (const [z, depth] of [[-4, 1.35], [-1.35, 1.05]] as const) {
      g.add(drape(depth, 7.0, 0x6e1424, s * 6.25, z));
    }
  }
  // Gilded proscenium arch valance and three glowing hall chandeliers.
  g.add(box(14.0, 0.55, 0.42, velvet, 0, 7.1, 2.15), box(14.2, 0.16, 0.48, gold, 0, 6.8, 2.18));
  for (const x of [-4.4, 0, 4.4]) {
    const ch = new THREE.Group();
    ch.position.set(x, 5.7, 3.6);
    ch.add(cyl(0.03, 0.03, 1.6, gold, 0, 0.8, 0, 6), cyl(0.55, 0.42, 0.2, gold, 0, 0, 0, 14));
    const glow = glowSprite(0xffe19c, 2.2, 0.48);
    glow.position.set(0, -0.05, 0);
    ch.add(glow);
    g.add(ch);
  }
  return g;
}

function buildFestivalShell(): THREE.Group {
  const g = new THREE.Group();
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(46, 18), new THREE.MeshBasicMaterial({ map: festivalSky(), fog: false }));
  sky.position.set(0, 6.6, -10.5);
  g.add(sky);

  const steel = std(0x6e7888, 0.45, { metalness: 0.72 });
  const scrim = std(0x161b24, 0.96, { transparent: true, opacity: 0.72 });
  const paMat = std(0x1a1d24, 0.7);
  for (const s of [-1, 1]) {
    // Open steel scaffolding towers and hanging line-array PA stacks.
    g.add(truss(7.1, 0.34, steel, s * 6.45, 0, -2.2), truss(7.1, 0.34, steel, s * 6.45, 0, 1.65));
    g.add(box(0.18, 6.2, 1.0, scrim, s * 6.25, 3.1, -3.9));
    for (let row = 0; row < 5; row++) {
      g.add(box(0.88, 0.34, 0.62, paMat, s * 6.05, 4.9 - row * 0.4, 1.35));
    }
    // Distant festival floodlight towers framing the night sky.
    g.add(truss(7.6, 0.4, steel, s * 9.2, 0, -7.8));
    const flood = glowSprite(s < 0 ? 0x6ce2ff : 0xffa652, 2.8, 0.72);
    flood.position.set(s * 9.2, 6.2, -7.5);
    g.add(flood);
  }
  g.add(truss(13, 0.34, steel, -6.5, 6.9, 1.65, true));
  // Festival canopy roofline and pennant bunting across the front rig.
  g.add(box(14.4, 0.36, 4.8, std(0x19202e, 0.85), 0, 7.25, -0.3));
  const pennantColors = [0xff4b6e, 0xf5b932, 0x2ad4ff, 0x6be668];
  for (let i = 0; i < 16; i++) {
    const flag = box(0.38, 0.4, 0.04, std(pennantColors[i % pennantColors.length]!, 0.55), -5.6 + i * 0.75, 5.25, 1.72, false);
    flag.rotation.z = Math.PI / 4;
    g.add(flag);
  }
  return g;
}

export function buildVenueShells(scene: THREE.Scene): { shells: Record<VenueId, THREE.Group>; fuses: FuseBox } {
  const shells: Record<VenueId, THREE.Group> = {
    cellar: buildCellarShell(),
    ballroom: buildBallroomShell(),
    festival: buildFestivalShell(),
  };
  for (const [id, group] of Object.entries(shells) as [VenueId, THREE.Group][]) {
    group.visible = id === 'cellar';
    group.add(buildProps(id));
    scene.add(bake(group));
  }
  // It moves, so it stays out of the merge.
  const fuses = new FuseBox();
  shells.cellar.add(fuses.group);
  return { shells, fuses };
}
