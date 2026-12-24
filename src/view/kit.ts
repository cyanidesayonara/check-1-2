// The drum kit: shells with hoops and lugs, real cymbal profiles, hi-hats, stands and a stool.

import * as THREE from 'three';
import { bake, live } from './bake.ts';
import { cyl, M, std } from './materials.ts';

const SHELL = std(0xa31834, 0.22, { metalness: 0.25 });
const SKIN = std(0xe9e3d6, 0.7);

function drum(r: number, depth: number): THREE.Group {
  const g = new THREE.Group();
  g.add(cyl(r, r, depth, SHELL, 0, 0, 0, 28), cyl(r * 0.97, r * 0.97, 0.012, SKIN, 0, depth / 2 + 0.004, 0, 28));
  for (const s of [-1, 1]) {
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(r + 0.006, 0.013, 8, 30), M.chrome);
    hoop.rotation.x = Math.PI / 2;
    hoop.position.y = (s * depth) / 2;
    hoop.castShadow = true;
    g.add(hoop);
  }
  const lugs = r > 0.35 ? 8 : 6;
  for (let i = 0; i < lugs; i++) {
    const a = (i / lugs) * Math.PI * 2 + 0.3;
    g.add(cyl(0.011, 0.011, depth * 0.82, M.chrome, Math.sin(a) * (r + 0.012), 0, Math.cos(a) * (r + 0.012), 6));
  }
  return g;
}

function cymbal(r: number): THREE.Mesh {
  const pts = [[0, 0.036], [r * 0.09, 0.034], [r * 0.17, 0.018], [r * 0.2, 0.01], [r * 0.6, 0], [r, -0.016], [r, -0.02], [r * 0.6, -0.005], [0, 0.008]];
  const m = new THREE.Mesh(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)).reverse(), 34), M.brass);
  m.castShadow = true;
  return m;
}

function tripod(x: number, y: number, z: number): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.add(cyl(0.011, 0.014, y, M.chrome, 0, y / 2, 0, 8), cyl(0.02, 0.02, 0.05, M.metal, 0, y * 0.55, 0, 8));
  for (let i = 0; i < 3; i++) {
    const leg = new THREE.Group();
    const strut = cyl(0.009, 0.009, 0.34, M.chrome, 0, 0.13, 0.12, 6);
    strut.rotation.x = -0.82;
    leg.rotation.y = (i / 3) * Math.PI * 2;
    leg.add(strut);
    g.add(leg);
  }
  return g;
}

export function buildKit(headTex: THREE.Texture): { group: THREE.Group; cymbals: THREE.Mesh[] } {
  const kit = new THREE.Group();
  const place = (d: THREE.Object3D, x: number, y: number, z: number, rx = 0, rz = 0) => {
    d.position.set(x, y, z);
    d.rotation.set(rx, 0, rz);
    kit.add(d);
  };
  place(drum(0.42, 0.46), 0, 0.44, 0.4, Math.PI / 2);
  const front = new THREE.Mesh(new THREE.CircleGeometry(0.405, 36), new THREE.MeshStandardMaterial({ map: headTex, roughness: 0.55 }));
  front.position.set(0, 0.44, 0.648);
  kit.add(front);
  for (const s of [-1, 1]) {
    const spur = cyl(0.012, 0.012, 0.42, M.chrome, s * 0.42, 0.18, 0.5, 8);
    spur.rotation.z = s * 0.5;
    kit.add(spur);
  }
  place(drum(0.19, 0.22), -0.25, 1.0, 0.3, 0.32, -0.1);
  place(drum(0.2, 0.24), 0.25, 1.0, 0.3, 0.32, 0.1);
  kit.add(cyl(0.018, 0.018, 0.3, M.chrome, 0, 0.92, 0.3, 8));
  place(drum(0.26, 0.4), 0.74, 0.46, 0.02);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    kit.add(cyl(0.01, 0.01, 0.5, M.chrome, 0.74 + Math.sin(a) * 0.28, 0.25, 0.02 + Math.cos(a) * 0.28, 6));
  }
  place(drum(0.21, 0.15), -0.58, 0.64, 0.04);
  kit.add(tripod(-0.58, 0.56, 0.04), cyl(0.17, 0.19, 0.08, M.black, 0, 0.46, -0.5), tripod(0, 0.42, -0.5));

  const cymbals = ([[-1.05, 0.95, 0.12, 0.23], [-0.72, 1.5, 0.42, 0.34], [0.92, 1.45, 0.38, 0.4]] as const).map(([x, y, z, r]) => {
    const cym = live(cymbal(r));
    cym.position.set(x, y, z);
    cym.rotation.x = r < 0.3 ? 0 : 0.2;
    kit.add(cym, tripod(x, y, z));
    return cym;
  });
  const lower = cymbal(0.23);
  lower.rotation.x = Math.PI;
  lower.position.set(-1.05, 0.925, 0.12);
  kit.add(lower);
  return { group: bake(kit), cymbals };
}
