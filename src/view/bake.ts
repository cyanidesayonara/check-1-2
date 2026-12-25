// Merges the still parts of a model into one mesh per surface, so detail costs triangles and not draw calls.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { reflects, withRim } from './surface.ts';

/** Marks something that moves by itself or gets hidden. It stays out of its parent's merge and gets its own. */
export function live<T extends THREE.Object3D>(obj: T): T {
  obj.userData.live = true;
  return obj;
}

const baked = new Map<string, THREE.MeshStandardMaterial>();

function plainSurface(m: THREE.Material | THREE.Material[]): m is THREE.MeshStandardMaterial {
  return m instanceof THREE.MeshStandardMaterial && !m.map && !m.transparent && !m.vertexColors;
}

/** Finishes close enough to share a material. Fewer finishes, fewer draw calls. */
const nearest = (v: number, steps: readonly number[]) => steps.reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a));
const GLOSS = [0.24, 0.5, 0.85] as const;
const METAL = [0, 0.3, 0.85] as const;

/** One material for every color with the same finish: the color moves into the vertices. */
function sharedMaterial(m: THREE.MeshStandardMaterial): { key: string; mat: THREE.MeshStandardMaterial } {
  const [roughness, metalness] = [nearest(m.roughness, GLOSS), nearest(m.metalness, METAL)];
  const key = [roughness, metalness, m.side, m.userData.rim ? 1 : 0].join('|');
  let mat = baked.get(key);
  if (!mat) {
    mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness, metalness, side: m.side });
    if (m.userData.rim) withRim(mat);
    if (metalness > 0) reflects(mat);
    baked.set(key, mat);
  }
  return { key, mat };
}

/** Smaller than this, in meters, a part's own shadow is lost in the one it sits on, and still costs a draw call. */
const MIN_CASTER = 0.11;

function flatten(mesh: THREE.Mesh, toRoot: THREE.Matrix4, color: THREE.Color): THREE.BufferGeometry {
  const src = mesh.geometry;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', src.attributes.position!.clone());
  geo.setAttribute('normal', src.attributes.normal!.clone());
  const count = src.attributes.position!.count;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) color.toArray(colors, i * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const index = src.index ? [...src.index.array] : Array.from({ length: count }, (_, i) => i);
  // A mirrored part turns its triangles inside out, and only an unmerged mesh gets that put right for it.
  if (toRoot.determinant() < 0) for (let i = 0; i + 2 < index.length; i += 3) [index[i], index[i + 2]] = [index[i + 2]!, index[i]!];
  geo.setIndex(index);
  return geo.applyMatrix4(toRoot);
}

export function bake<T extends THREE.Object3D>(root: T): T {
  const groups = new Map<string, { mat: THREE.Material; geos: THREE.BufferGeometry[]; cast: boolean; receive: boolean }>();
  const used: THREE.Mesh[] = [];
  const visit = (node: THREE.Object3D, toRoot: THREE.Matrix4): void => {
    for (const child of [...node.children]) {
      if (child.userData.live) { bake(child); continue; }
      if (!child.visible) { child.removeFromParent(); continue; }
      child.updateMatrix();
      const m = toRoot.clone().multiply(child.matrix);
      if (child instanceof THREE.Mesh && !(child instanceof THREE.InstancedMesh) && plainSurface(child.material)) {
        const { key, mat } = sharedMaterial(child.material);
        const id = `${key}|${child.castShadow ? 1 : 0}|${child.receiveShadow ? 1 : 0}`;
        const group = groups.get(id) ?? { mat, geos: [], cast: child.castShadow, receive: child.receiveShadow };
        group.geos.push(flatten(child, m, child.material.color));
        groups.set(id, group);
        used.push(child);
      }
      visit(child, m);
    }
  };
  visit(root, new THREE.Matrix4());
  for (const mesh of used) {
    // Whatever hung on a merged mesh but could not merge keeps its place.
    for (const kept of [...mesh.children]) if (!used.includes(kept as THREE.Mesh)) root.attach(kept);
    mesh.removeFromParent();
    mesh.geometry.dispose();
  }
  for (const { mat, geos, cast, receive } of groups.values()) {
    const mesh = new THREE.Mesh(mergeGeometries(geos), mat);
    mesh.geometry.computeBoundingSphere();
    mesh.castShadow = cast && mesh.geometry.boundingSphere!.radius >= MIN_CASTER;
    mesh.receiveShadow = receive;
    root.add(mesh);
    for (const g of geos) g.dispose();
  }
  return root;
}

/** Frees what a retired model holds on the graphics card. Shared materials stay. */
export function freeGeometry(root: THREE.Object3D): void {
  root.traverse((o) => { if (o instanceof THREE.Mesh && !o.geometry.userData.shared) o.geometry.dispose(); });
}
