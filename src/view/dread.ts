// The singer's own shadow, as tall as the room, thrown on the back wall with two eyes in it that burn.
// It is the real singer, drawn once more from the front, so it has their hair, their hat and their pointing arm.

import * as THREE from 'three';
import type { PersonRig } from './rig.ts';
import { STARE } from './stare.ts';
import { FINE } from './surface.ts';

/** What is drawn of the singer, in meters: this wide and tall, from this high up. */
const [WIDE, TALL, FROM] = [2.6, 2.3, 0.72];
/** How much bigger the shadow is than who throws it. */
const GIANT = 3.05;
/** In front of the banner and behind the drums. */
const WALL_Z = -4.62;
const DOTS = FINE ? 384 : 192;
/** How much of the wall behind goes dark. */
const DARK = 0.94;
/** How bright the wall glows around the shadow. */
const LAMP = 0.42;
/** The shadow stays nearer the middle than the singer does, or half of it would be behind the curtain. */
const SHARE = 0.45;

const FRAG = `
uniform sampler2D uWho;
uniform vec4 uEyes;
uniform vec3 uGlow;
uniform float uPower;
uniform float uTime;
varying vec2 vUv;
float eye(vec2 at, float lean) {
  vec2 d = (vUv - at) * vec2(${(WIDE / TALL).toFixed(3)}, 1.0);
  d = vec2(d.x * cos(lean) - d.y * sin(lean), d.x * sin(lean) + d.y * cos(lean));
  float shape = length(d * vec2(1.0, 2.1));
  return 1.3 * smoothstep(0.044, 0.026, shape) + 0.6 * exp(-shape * 24.0) + 0.12 * exp(-shape * 9.0);
}
void main() {
  // Soft at the edge, and wavering like a shadow in front of a flame.
  vec2 uv = vUv + vec2(sin(vUv.y * 9.0 + uTime * 1.7), cos(vUv.x * 7.0 + uTime * 1.3)) * 0.004 * (0.4 + vUv.y);
  float who = 0.0;
  for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) who += texture2D(uWho, uv + vec2(float(i), float(j)) * 0.007).a;
  who = smoothstep(0.15, 0.85, who / 9.0) * smoothstep(0.0, 0.3, vUv.y);
  vec2 off = min(vUv, 1.0 - vUv);
  float room = smoothstep(0.0, 0.22, off.x) * smoothstep(0.0, 0.16, off.y);
  // Nobody sees a shadow on a dark wall. This is the light it is cut out of.
  float disc = smoothstep(0.62, 0.1, length((vUv - vec2(0.5, 0.6)) * vec2(1.15, 1.0))) * room;
  float burn = (eye(uEyes.xy, 0.38) + eye(uEyes.zw, -0.38)) * room;
  vec3 light = uGlow * (burn + disc * (1.0 - who) * ${LAMP.toFixed(2)} * (0.9 + 0.1 * sin(uTime * 2.1)));
  gl_FragColor = vec4(light * uPower, max(who * ${DARK.toFixed(2)}, disc * 0.55) * uPower);
  #include <colorspace_fragment>
}`;

export class Dread {
  private readonly who = new THREE.WebGLRenderTarget(DOTS, Math.round((DOTS * TALL) / WIDE));
  private readonly booth = new THREE.Scene();
  private readonly camera = new THREE.OrthographicCamera(-WIDE / 2, WIDE / 2, TALL, 0, 0.1, 12);
  private readonly wall: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private readonly eyes = [new THREE.Vector3(), new THREE.Vector3()] as const;
  /** 0 is a normal night, 1 is the whole room being looked at. */
  power = 0;

  constructor(private readonly scene: THREE.Scene) {
    this.booth.overrideMaterial = new THREE.MeshBasicMaterial({ color: 0x000000 });
    this.wall = new THREE.Mesh(
      new THREE.PlaneGeometry(WIDE * GIANT, TALL * GIANT),
      new THREE.ShaderMaterial({
        uniforms: { uWho: { value: this.who.texture }, uEyes: { value: new THREE.Vector4() }, uGlow: STARE.uStareColor, uPower: { value: 0 }, uTime: { value: 0 } },
        vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: FRAG,
        transparent: true,
        premultipliedAlpha: true,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    this.wall.position.set(0, (TALL * GIANT) / 2 - 0.35, WALL_Z);
    this.wall.visible = false;
    scene.add(this.wall);
  }

  /** to is how much of it there should be. calm keeps the shadow still, for players who asked for less motion. */
  sync(renderer: THREE.WebGLRenderer, singer: PersonRig, to: number, t: number, dt: number, calm: boolean): void {
    this.power += (to - this.power) * Math.min(1, dt * (to > this.power ? 7 : 4));
    this.wall.visible = this.power > 0.02;
    if (!this.wall.visible) return;
    const u = this.wall.material.uniforms;
    u.uPower!.value = this.power;
    u.uTime!.value = calm ? 0 : t;
    this.shoot(renderer, singer);
    const { x } = singer.root.position;
    this.wall.position.x = x * SHARE;
    const [a, b] = singer.face.eyes;
    a.getWorldPosition(this.eyes[0]);
    b.getWorldPosition(this.eyes[1]);
    const place = (p: THREE.Vector3) => [(p.x - x) / WIDE + 0.5, (p.y - FROM) / TALL] as const;
    const [p, q] = [place(this.eyes[0]), place(this.eyes[1])];
    // Eyes stay a pair from the side too: a single one is only a lamp.
    const [mid, half] = [(p[0] + q[0]) / 2, Math.max(0.042, Math.abs(p[0] - q[0]) / 2)];
    (u.uEyes!.value as THREE.Vector4).set(mid - half, p[1], mid + half, q[1]);
  }

  /** Draws the singer alone, flat black, from the front. */
  shoot(renderer: THREE.WebGLRenderer, singer: PersonRig): void {
    const { x, z } = singer.root.position;
    this.camera.position.set(x, FROM, z + 6);
    this.booth.add(singer.root);
    const [shadows, alpha] = [renderer.shadowMap.autoUpdate, renderer.getClearAlpha()];
    renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(this.who);
    renderer.setClearAlpha(0);
    renderer.clear();
    renderer.render(this.booth, this.camera);
    renderer.setRenderTarget(null);
    renderer.setClearAlpha(alpha);
    renderer.shadowMap.autoUpdate = shadows;
    this.scene.add(singer.root);
  }
}
