// What hangs in the air of a show: fog low over the boards, jets of smoke when the chorus lands, paper everywhere at the end of a good night.
// All of it is moved by the graphics chip. Nothing here blinks, and nothing stands in front of the roadie.

import * as THREE from 'three';
import type { ShowState } from '../sim/types.ts';
import { DRIFT, SMOKE, SMOKE_UNIFORMS } from './smoke.ts';
import { FINE } from './surface.ts';

/** Where sheets of fog stand, all behind where people walk, and the last one rolls over the front edge. */
const FOG_Z = [-4.3, -3.75, 3.32] as const;
const FOG_TALL = 1.15;
const FOG_THICK = 0.62;
/** Machines on the floor beside the drums. */
const JET_X = [-2.5, 2.5] as const;
const JET_Z = -4.35;
const JET = { wide: 3.2, tall: 4.6, seconds: 3.4 } as const;
/** Paper in the air. A phone has less of it. */
const PAPERS = FINE ? 420 : 160;
const FALL_S = 14;
/** Ego at the end of a night worth a mess, in hundredths. */
const HAPPY = 45;
const PAPER_COLORS = [0xffc61a, 0xff2f6e, 0x20d6d0, 0xfff4de, 0x9a4cff] as const;

const UV = 'varying vec2 vUv;\nvarying vec3 vRoom;\nvoid main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vRoom = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }';
const FOG = `${SMOKE}
uniform float uDrift;
uniform vec3 uColor;
uniform float uPower;
varying vec2 vUv;
varying vec3 vRoom;
void main() {
  float n = smoke(vec2(vRoom.x * 0.55 + vRoom.z * 3.0, vRoom.y * 1.1), uDrift * 0.35);
  float top = smoothstep(0.25 + n * 0.75, 0.0, vUv.y) * smoothstep(0.0, 0.12, vUv.y);
  float ends = smoothstep(0.0, 0.12, vUv.x) * smoothstep(1.0, 0.88, vUv.x);
  gl_FragColor = vec4(uColor, top * ends * (0.4 + n) * uPower * ${FOG_THICK});
  #include <colorspace_fragment>
}`;
const PLUME = `${SMOKE}
uniform float uDrift;
uniform vec3 uColor;
uniform float uPower;
uniform float uAge;
varying vec2 vUv;
varying vec3 vRoom;
void main() {
  // It shoots up, spreads and thins out.
  float head = 1.0 - exp(-uAge * 3.2);
  float blowing = smoothstep(1.3, 0.7, uAge);
  float wide = 0.05 + (0.2 + 0.24 * smoothstep(0.0, 3.0, uAge)) * vUv.y;
  float n = smoke(vec2(vRoom.x * 2.2 + vRoom.x * vUv.y, vRoom.y * 1.5 - uAge * (1.0 + 4.0 * blowing)), uDrift);
  float body = smoothstep(wide, wide * 0.25, abs(vUv.x - 0.5) + (n - 0.5) * 0.16 * vUv.y);
  float up = smoothstep(head + 0.02, head * 0.6, vUv.y) * mix(smoothstep(0.0, 0.5, vUv.y), 1.0, blowing);
  float thin = smoothstep(${JET.seconds.toFixed(1)}, 0.9, uAge);
  gl_FragColor = vec4(uColor * (0.7 + n * 0.6), body * up * thin * min(1.0, 0.45 + n) * uPower);
  #include <colorspace_fragment>
}`;
const PAPER_VERTEX = `attribute vec4 seed;
attribute vec3 tint;
uniform float uAge;
uniform float uSpin;
varying vec3 vTint;
void main() {
  float t = max(0.0, uAge - seed.y * 0.9);
  float turn = uSpin * (t * (3.0 + seed.z * 4.0)) + seed.w * 6.28;
  vec3 p = position;
  p.xy = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * vec2(p.x, p.y * cos(turn * 1.3));
  // Shot up from beside the drums, stopped by the air, and then it only sinks.
  float out_ = 1.0 - exp(-t * 2.4);
  vec3 from = vec3(seed.x < 0.5 ? ${JET_X[0].toFixed(1)} : ${JET_X[1].toFixed(1)}, 0.4, ${JET_Z.toFixed(1)});
  vec3 to = vec3((seed.x - 0.5) * 12.0, 3.4 + seed.z * 2.4, seed.w * 6.8 - 4.2);
  vec3 at = mix(from, to, out_) + vec3(sin(t * 1.4 + seed.w * 6.28) * 0.3, -t * (0.55 + seed.y * 0.5) * out_, 0.0);
  // It stays where it lands.
  float down = step(at.y, 0.05);
  at.y = max(at.y, 0.05);
  p = mix(p, vec3(position.x, 0.0, position.y), down);
  vTint = tint * (0.6 + 0.4 * abs(cos(turn * 1.3)));
  gl_Position = projectionMatrix * viewMatrix * vec4(at + p * step(0.001, t), 1.0);
}`;

const sheet = (wide: number, tall: number, fragmentShader: string, extra: Record<string, THREE.IUniform>): THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial> => {
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(wide, tall).translate(0, tall / 2, 0),
    new THREE.ShaderMaterial({ uniforms: { ...SMOKE_UNIFORMS, uDrift: DRIFT, uColor: { value: new THREE.Color() }, uPower: { value: 0 }, ...extra }, vertexShader: UV, fragmentShader, transparent: true, depthWrite: false }),
  );
  return mesh;
};

export class Air {
  private readonly fog = FOG_Z.map((z) => {
    const m = sheet(z > 0 ? 24 : 17, FOG_TALL, FOG, {});
    m.position.set(0, z > 0 ? -0.55 : 0, z);
    return m;
  });
  private readonly age: { value: number } = { value: JET.seconds };
  private readonly jets = JET_X.map((x) => {
    const m = sheet(JET.wide, JET.tall, PLUME, { uAge: this.age });
    m.position.set(x, 0.1, JET_Z);
    return m;
  });
  private readonly paper: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private paperT = -1;
  private wasBig = false;

  constructor(scene: THREE.Scene, private readonly calm: boolean) {
    const geo = new THREE.InstancedBufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([-0.035, -0.055, 0, 0.035, -0.055, 0, 0.035, 0.055, 0, -0.035, 0.055, 0], 3));
    geo.setIndex([0, 1, 2, 0, 2, 3]);
    const [seed, tint]: [number[], number[]] = [[], []];
    const c = new THREE.Color();
    for (let i = 0; i < PAPERS; i++) {
      // Steps that never line up, so it looks thrown and is the same every night.
      seed.push((i * 0.618034) % 1, (i * 0.754878) % 1, (i * 0.56984) % 1, (i * 0.414214) % 1);
      c.setHex(PAPER_COLORS[i % PAPER_COLORS.length]!);
      tint.push(c.r, c.g, c.b);
    }
    geo.setAttribute('seed', new THREE.InstancedBufferAttribute(new Float32Array(seed), 4));
    geo.setAttribute('tint', new THREE.InstancedBufferAttribute(new Float32Array(tint), 3));
    this.paper = new THREE.Mesh(
      geo,
      new THREE.ShaderMaterial({
        uniforms: { uAge: { value: 0 }, uSpin: { value: calm ? 0 : 1 } },
        vertexShader: PAPER_VERTEX,
        fragmentShader: 'varying vec3 vTint; void main() { gl_FragColor = vec4(vTint, 1.0);\n#include <colorspace_fragment>\n}',
        side: THREE.DoubleSide,
      }),
    );
    this.paper.frustumCulled = false;
    this.paper.visible = false;
    scene.add(...this.fog, ...this.jets, this.paper);
  }

  /** near and other are the two colors of the lamps right now, power how bright they are. */
  sync(state: ShowState, dt: number, near: THREE.Color, other: THREE.Color, power: number): void {
    DRIFT.value += this.calm ? dt * 0.3 : dt;
    this.fog.forEach((m, i) => {
      m.visible = power > 0.05;
      (m.material.uniforms.uColor!.value as THREE.Color).copy(i % 2 ? other : near);
      m.material.uniforms.uPower!.value = power;
    });

    const big = state.mode === 'show' && state.bigSection;
    if (big && !this.wasBig) this.age.value = 0;
    this.wasBig = big;
    this.age.value = Math.min(JET.seconds, this.age.value + dt);
    this.jets.forEach((m, i) => {
      m.visible = this.age.value < JET.seconds && power > 0.05;
      (m.material.uniforms.uColor!.value as THREE.Color).copy(i % 2 ? other : near).lerp(WHITE, 0.45);
      m.material.uniforms.uPower!.value = Math.min(1, 1.1 * power);
    });

    // On the last chord, for a singer who is still happy, and it goes on lying there while the paper is read.
    const over = state.endingT > 0 || state.mode === 'review';
    const good = over && !state.stormedOff && !state.banned && state.ego >= HAPPY;
    this.paperT = good ? (this.paperT < 0 ? 0 : Math.min(FALL_S, this.paperT + dt)) : -1;
    this.paper.visible = this.paperT >= 0;
    this.paper.material.uniforms.uAge!.value = this.paperT;
  }
}
const WHITE = new THREE.Color(0xffffff);
