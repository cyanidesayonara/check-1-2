// The singer's eyes, for whoever has to keep out of them: a wedge of light on the floor that stops at anything solid, and a mark over the head.

import * as THREE from 'three';
import { covers, GAZE_HALF } from '../sim/stealth.ts';
import type { ShowState } from '../sim/show.ts';
import { CAMERA_Z } from './framing.ts';
import { glowSprite, HAND_FONT, makeTexture } from './materials.ts';
import type { PersonRig } from './rig.ts';
import { BOARDS, EYES_Y, farChanged, farOf, RAYS, REACH, reachOf, STARE, STARE_WHERE } from './stare.ts';

/** Triangles in the beam through the air, which needs fewer than the light on the floor. */
const SLICES = 40;
/** In the dark the eyes see nothing, and the wedge says so. */
const DARK_SHARE = 0.18;
const SEARCHING = new THREE.Color(0xffc61a);
const FOUND = new THREE.Color(0xff1e08);

/** Smoke in the air, cheap: two sizes of smooth lumps that drift. */
const SMOKE = `
float lump(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  vec4 h = fract(sin(vec4(0.0, 1.0, 57.0, 58.0) + dot(i, vec2(1.0, 57.0))) * 43758.55);
  return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y);
}
float smoke(vec2 p, float t) { return lump(p + t * 0.35) * 0.65 + lump(p * 2.7 - t * 0.5) * 0.35; }
`;
/** The camera is low, so this has to be bold. The edges are what a player steers by, and rings run out from the eyes to say which way they point. */
const ON_THE_FLOOR = `${STARE_WHERE}${SMOKE}
uniform float uTime;
varying vec3 vAt;
void main() {
  vec3 s = stareAt(vAt.xz);
  float side = abs(s.x);
  float inside = (1.0 - smoothstep(0.985, 1.0, side)) * (1.0 - smoothstep(s.z - 0.04, s.z, s.y)) * smoothstep(0.3, 0.7, s.y);
  if (inside < 0.01) discard;
  float edge = smoothstep(0.9, 0.96, side);
  float stopped = smoothstep(s.z - 0.28, s.z - 0.02, s.y) * step(s.z, ${(REACH - 0.1).toFixed(1)});
  float ring = pow(fract(s.y * 0.42 - uTime * 0.9), 7.0) * (1.0 - side * side * 0.6);
  float fill = 0.36 + 0.3 * smoke(vAt.xz * 1.1, uTime) + ring * 0.4;
  float a = max(max(fill, edge * 0.95), stopped * 0.8) * mix(1.0, 0.55, smoothstep(2.0, ${REACH.toFixed(1)}, s.y));
  gl_FragColor = vec4(uStareColor * (0.85 + ring * 0.5 + edge * 0.25), a * inside * min(1.0, uStare.w));
  #include <colorspace_fragment>
}`;
const IN_THE_AIR = `${SMOKE}
uniform float uTime;
uniform vec3 uStareColor;
uniform vec4 uStare;
varying vec3 vAt;
varying vec2 vRay;
void main() {
  float thick = 0.45 + 0.75 * smoke(vec2(vRay.x * 3.0 + vAt.y, vRay.y * 5.0 - uTime * 0.6), uTime);
  float a = mix(0.55, 0.03, pow(vRay.y, 0.6)) * thick * (0.55 + 0.45 * smoothstep(0.75, 1.0, abs(vRay.x)));
  gl_FragColor = vec4(uStareColor * (1.0 + 0.6 * (1.0 - vRay.y)), a * min(1.0, uStare.w));
  #include <colorspace_fragment>
}`;
const VERTEX = `attribute vec2 ray;
varying vec3 vAt;
varying vec2 vRay;
void main() {
  vRay = ray;
  vAt = (modelMatrix * vec4(position, 1.0)).xyz;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
/** The mark over the singer's head, in meters above the floor. */
const MARK_Y = 2.72;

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

const TIME = { value: 0 };
function glow(geometry: THREE.BufferGeometry, fragmentShader: string, order: number): THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> {
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({ uniforms: { ...STARE, uTime: TIME }, vertexShader: VERTEX, fragmentShader, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
  // Over the pools of the lamps, or a bright show washes it out.
  mesh.renderOrder = order;
  mesh.frustumCulled = false;
  return mesh;
}

/** A fan of triangles from the eyes down to where each ray ends. */
function fan(): THREE.BufferGeometry {
  const [ray, index]: [number[], number[]] = [[], []];
  for (let i = 0; i < SLICES; i++) {
    const side = (i / (SLICES - 1)) * 2 - 1;
    ray.push(side, 0, side, 1);
    if (i + 1 < SLICES) index.push(i * 2, i * 2 + 1, i * 2 + 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SLICES * 6), 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('ray', new THREE.Float32BufferAttribute(ray, 2));
  geo.setIndex(index);
  return geo;
}

export class Gaze {
  private readonly wedge: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly beam: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly eyes: [THREE.Sprite, THREE.Sprite];
  private readonly sign: THREE.Sprite;
  private readonly signs: { ask: THREE.Texture; look: THREE.Texture };
  private readonly here: THREE.Sprite;
  private shown = 0;
  private warm = false;

  constructor(scene: THREE.Scene) {
    const boards = new THREE.PlaneGeometry(BOARDS.x, BOARDS.front - BOARDS.back).rotateX(-Math.PI / 2).translate(0, 0.035, (BOARDS.front + BOARDS.back) / 2);
    this.wedge = glow(boards, ON_THE_FLOOR, 3);
    this.beam = glow(fan(), IN_THE_AIR, 4);
    this.eyes = [glowSprite(0xffffff, 0.34, 0), glowSprite(0xffffff, 0.34, 0)];
    for (const e of this.eyes) {
      e.renderOrder = 5;
      scene.add(e);
    }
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

  sync(state: ShowState, dt: number, live: boolean, cameraX: number, singer: PersonRig): void {
    this.here.visible = live && !state.watch && this.lost(state, cameraX);
    this.here.position.set(state.roadie.x, HERE_Y + Math.sin(state.t * 6) * 0.05, state.roadie.z);
    const looking = live && state.lookActiveT > 0, v = state.band.vocals;
    this.sign.visible = looking || (live && state.warnedLook);
    if (this.sign.visible) {
      this.sign.material.map = looking ? this.signs.look : this.signs.ask;
      this.sign.position.set(v.x, MARK_Y + Math.abs(Math.sin(state.t * (looking ? 5 : 9))) * 0.09, v.z);
    }
    this.shown += ((looking ? 1 : 0) - this.shown) * Math.min(1, dt * 12);
    const on = this.shown > 0.03;
    // Shown once at the very start with no strength, so the first look does not wait for its shaders.
    this.wedge.visible = this.beam.visible = on || !this.warm;
    this.warm = true;
    const power = on ? this.shown * (state.blackout ? DARK_SHARE : 1) : 0;
    TIME.value = state.t;
    STARE.uStare.value.set(v.x, v.z, state.gaze.a, power);
    STARE.uStareColor.value.copy(state.gaze.sees ? FOUND : SEARCHING);
    this.eyes.forEach((e, i) => {
      e.visible = on;
      if (!on) return;
      singer.face.eyes[i]!.getWorldPosition(e.position);
      // In front of the face, not inside it.
      e.position.x += Math.sin(singer.yaw) * 0.09;
      e.position.z += Math.cos(singer.yaw) * 0.09;
      e.material.color.copy(STARE.uStareColor.value);
      e.material.opacity = power * 0.9;
    });
    if (on) this.draw(state);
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
    const { x, z } = state.band.vocals;
    const reach = farOf();
    reachOf(state, reach);
    farChanged();
    const air = this.beam.geometry.attributes.position!;
    for (let i = 0; i < SLICES; i++) {
      const q = i / (SLICES - 1);
      const a = state.gaze.a + (q * 2 - 1) * GAZE_HALF;
      const far = reach[Math.min(RAYS - 1, Math.floor(q * RAYS))]!;
      air.setXYZ(i * 2, x + Math.sin(a) * 0.2, EYES_Y, z + Math.cos(a) * 0.2);
      air.setXYZ(i * 2 + 1, x + Math.sin(a) * far, 0.04, z + Math.cos(a) * far);
    }
    air.needsUpdate = true;
  }
}
