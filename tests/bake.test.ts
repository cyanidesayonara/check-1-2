import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { bake } from '../src/view/bake.ts';

/** Triangles whose front points away from the way their corners say is out. */
function insideOut(mesh: THREE.Mesh): number {
  const { position, normal } = mesh.geometry.attributes as Record<string, THREE.BufferAttribute>;
  const idx = mesh.geometry.index!;
  const at = (a: THREE.BufferAttribute, i: number) => new THREE.Vector3().fromBufferAttribute(a, idx.getX(i));
  let wrong = 0;
  for (let i = 0; i < idx.count; i += 3) {
    const [a, b, c] = [at(position!, i), at(position!, i + 1), at(position!, i + 2)];
    if (b.sub(a).cross(c.sub(a)).dot(at(normal!, i)) < 0) wrong++;
  }
  return wrong;
}

describe('merging a model', () => {
  it('keeps mirrored parts the right way out', () => {
    const root = new THREE.Group();
    for (const s of [-1, 1]) {
      const part = new THREE.Mesh(new THREE.BoxGeometry(1, 2, 3), new THREE.MeshStandardMaterial());
      part.position.x = s * 2;
      part.scale.x = s;
      root.add(part);
    }
    bake(root);
    expect(root.children).toHaveLength(1);
    expect(insideOut(root.children[0] as THREE.Mesh)).toBe(0);
  });
});
