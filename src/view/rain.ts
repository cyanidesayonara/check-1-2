// Rain over the festival: thin streaks that fall by themselves on the graphics card.

import * as THREE from 'three';

const DROPS = 360;
/** How high they start, how fast they fall and how long and wide each looks, in meters. */
const TOP = 7;
const SPEED = 9.5;
const LENGTH = 0.42;
const WIDTH = 0.012;

export class Rain {
  private readonly drops: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;

  constructor(scene: THREE.Scene) {
    const at: number[] = [], corner: number[] = [], index: number[] = [];
    for (let i = 0; i < DROPS; i++) {
      // Golden ratios scatter evenly and the same way every time.
      const x = ((i * 0.618034) % 1) * 24 - 12, y = ((i * 0.754878) % 1) * TOP, z = ((i * 0.569841) % 1) * 9 - 3.5;
      for (const [side, up] of [[-1, 0], [1, 0], [-1, 1], [1, 1]] as const) { at.push(x, y, z); corner.push(side * WIDTH, up); }
      index.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 1, i * 4 + 3, i * 4 + 2);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
    geo.setAttribute('corner', new THREE.Float32BufferAttribute(corner, 2));
    geo.setIndex(index);
    this.drops = new THREE.Mesh(geo, new THREE.ShaderMaterial({
      uniforms: { t: { value: 0 }, share: { value: 0 } },
      vertexShader: `attribute vec2 corner; uniform float t; varying float vUp;
        void main() { vUp = corner.y; vec3 p = position; p.y = mod(p.y - t * ${SPEED.toFixed(1)}, ${TOP.toFixed(1)}) + corner.y * ${LENGTH.toFixed(2)};
        p.x += p.y * 0.12 + corner.x; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
      fragmentShader: 'uniform float share; varying float vUp; void main() { gl_FragColor = vec4(0.72, 0.84, 1.0, 0.6 * share * (1.0 - vUp * 0.8)); }',
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
    }));
    this.drops.frustumCulled = false;
    this.drops.visible = false;
    this.drops.renderOrder = 6;
    scene.add(this.drops);
  }

  sync(t: number, share: number): void {
    this.drops.visible = share > 0.02;
    if (!this.drops.visible) return;
    // Kept small, or the graphics card rounds a long evening into steps.
    this.drops.material.uniforms.t!.value = t % ((TOP / SPEED) * 100);
    this.drops.material.uniforms.share!.value = share;
  }
}
