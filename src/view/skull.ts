// Faces: skin, lips, teeth and hair in one mesh that can talk, blink and mean it, with eyes set into it.
// Everything is measured from the top of the neck. Hats and hair are fitted to these numbers.

import * as THREE from 'three';
import type { CharacterLook } from '../sim/roster.ts';
import { eyeSpot, EYE, MOVE, ROOM, shapeHead, SKIN, skinMaterial, type HeadShape, type Traits } from './heads.ts';
import { makeTexture } from './materials.ts';
import { NOT_SKIN } from './nap-shader.ts';
import { FACE_CELL, HAIR_CELL, merged, stand } from './plain.ts';
import { smooth, toGeometry, weld, type Hide } from './sculpt.ts';
import { hairy } from './strands.ts';
import { hairMaterial } from './surface.ts';

const eyeSkins = new Map<number, THREE.MeshStandardMaterial>();
const IRIS = [0x5a3a1e, 0x3f6a86, 0x4f7a45, 0x7a5a2a, 0x37424f] as const;

/** An eyeball with a painted iris that looks along z. */
function eyeMaterial(kind: number): THREE.MeshStandardMaterial {
  const known = eyeSkins.get(kind);
  if (known) return known;
  const iris = new THREE.Color(IRIS[kind % IRIS.length]!);
  const map = makeTexture(512, 256, (g) => {
    g.fillStyle = '#ddd6cc';
    g.fillRect(0, 0, 512, 256);
    const [x, y] = [128, 128];
    const disc = (r: number, color: string) => {
      g.fillStyle = color;
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
    };
    const pink = g.createRadialGradient(x, y, 50, x, y, 105);
    pink.addColorStop(0, 'rgba(190,80,70,0)');
    pink.addColorStop(1, 'rgba(190,80,70,0.55)');
    g.fillStyle = pink;
    g.fillRect(0, 0, 512, 256);
    // The lid throws a shadow on the top of the ball.
    const lid = g.createLinearGradient(0, y - 62, 0, y - 8);
    lid.addColorStop(0, 'rgba(70,40,50,0.75)');
    lid.addColorStop(1, 'rgba(70,40,50,0)');
    disc(42, '#1d1712');
    disc(39, `#${iris.getHexString()}`);
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * Math.PI * 2;
      g.strokeStyle = i % 2 ? 'rgba(255,240,200,0.3)' : 'rgba(0,0,0,0.25)';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(x + Math.cos(a) * 18, y + Math.sin(a) * 18);
      g.lineTo(x + Math.cos(a) * 37, y + Math.sin(a) * 37);
      g.stroke();
    }
    disc(19, '#0c090c');
    g.fillStyle = lid;
    g.fillRect(0, 0, 512, y - 8);
    g.fillStyle = 'rgba(255,255,255,0.95)';
    g.beginPath();
    g.ellipse(x + 13, y - 14, 8, 7, 0, 0, Math.PI * 2);
    g.fill();
  });
  const mat = new THREE.MeshStandardMaterial({ map, roughness: 0.18 });
  eyeSkins.set(kind, mat);
  return mat;
}

export interface Face {
  /** The eyes, so a helmet can take them off in one go. */
  group: THREE.Group;
  eyes: [THREE.Object3D, THREE.Object3D];
}

export function buildEyes(t: Traits): Face {
  const group = new THREE.Group();
  const at = eyeSpot();
  const ball = new THREE.SphereGeometry(at.r, 24, 16);
  const eyes = [-1, 1].map((s) => {
    const eye = new THREE.Mesh(ball, eyeMaterial(Math.floor(t.brow * 4.99)));
    eye.position.set(s * at.x, at.y, at.z);
    group.add(eye);
    return eye;
  }) as unknown as [THREE.Object3D, THREE.Object3D];
  return { group, eyes };
}

const [TOOTH, GUMS, LASH] = [new THREE.Color(0xd8cfb8), new THREE.Color(0x7a2329), new THREE.Color(0x140e0e)];
const FINISH = { skin: 0.7, lips: 0.5, mouth: 0.35, lashes: 0.7 } as const;
const OILY = 0.14;
/** Skin farther from the middle of the eye than this many eyeballs is not the edge of a lid. */
const NEAR_BALL = 1.25;

/** How much a point belongs to the edge of an upper lid, where it turns in under itself. */
function lidRim(h: HeadShape): (i: number) => number {
  const eye = eyeSpot();
  return (i) => {
    if (h.kind[i] !== 0 || h.moves[MOVE.blink]![i * 3 + 1]! > -0.004) return 0;
    const [x, y, z] = [Math.abs(h.pos[i * 3]!) - eye.x, h.pos[i * 3 + 1]! - eye.y, h.pos[i * 3 + 2]! - eye.z];
    const far = Math.hypot(x, y, z);
    if (far > eye.r * NEAR_BALL || z < 0) return 0;
    const out = (h.normal[i * 3]! * Math.sign(h.pos[i * 3]!) * x + h.normal[i * 3 + 1]! * y + h.normal[i * 3 + 2]! * z) / far;
    return smooth(0.45, -0.1, out);
  };
}

/** Painted lashes, in meters: how long, and how wide at the root. */
const [LASH_LONG, LASH_WIDE] = [0.026, 0.0034];
/** A fan of them along both lids. They go where the lid goes, like all hair does. */
function growLashes(h: HeadShape): Hide {
  const out: Hide = { pos: [], normal: [], color: [], finish: [], index: [] };
  const [eye, rim] = [eyeSpot(), lidRim(h)];
  for (let i = 0; i < h.count; i++) {
    if (rim(i) < 0.4) continue;
    const s = Math.sign(h.pos[i * 3]!);
    const root = [h.pos[i * 3]!, h.pos[i * 3 + 1]!, h.pos[i * 3 + 2]!] as const;
    const fan = (Math.abs(root[0]) - eye.x) / eye.r;
    const long = LASH_LONG * (0.75 + 0.45 * fan);
    const base = out.pos.length / 3;
    for (const [q, e] of [
      [0, -1],
      [0, 1],
      [0.55, -0.6],
      [0.55, 0.6],
      [1, 0],
    ] as const) {
      // Out first and then up.
      out.pos.push(root[0] + s * fan * long * q * 0.8 + e * LASH_WIDE * 0.5, root[1] + long * q * q * 0.85, root[2] + long * q * (1 - 0.4 * q));
      out.normal.push(0, 0.5, 0.86);
      out.color.push(LASH.r, LASH.g, LASH.b);
      out.finish.push(FINISH.lashes);
    }
    out.index.push(base, base + 1, base + 2, base + 1, base + 3, base + 2, base + 2, base + 3, base + 4);
  }
  return out;
}

/** Nostrils go dark this far in, in meters. */
const NOSTRIL = 0.017;
/** How much light reaches a point of the nose: none on skin that looks into a nostril. */
function nostrils(h: HeadShape): (i: number) => number {
  const middle = [0, 0, 0];
  let n = 0;
  for (let i = 0; i < h.count; i++) {
    const [x, y, z] = [Math.abs(h.pos[i * 3]!), h.pos[i * 3 + 1]!, h.pos[i * 3 + 2]!];
    if (h.kind[i] !== 0 || h.light[i]! > 60 || x > 0.035 || z < 0.13 || y < 0.05 || y > 0.12) continue;
    n++;
    middle[0]! += x;
    middle[1]! += y;
    middle[2]! += z;
  }
  if (!n) return () => 1;
  const [mx, my, mz] = [middle[0]! / n, middle[1]! / n, middle[2]! / n];
  return (i) => {
    const s = Math.sign(h.pos[i * 3]!);
    const [dx, dy, dz] = [s * mx - h.pos[i * 3]!, my - h.pos[i * 3 + 1]!, mz - h.pos[i * 3 + 2]!];
    const d = Math.hypot(dx, dy, dz);
    if (d > NOSTRIL * 1.5) return 1;
    const inward = (h.normal[i * 3]! * dx + h.normal[i * 3 + 1]! * dy + h.normal[i * 3 + 2]! * dz) / (d || 1);
    return 1 - 0.9 * smooth(NOSTRIL * 1.5, NOSTRIL * 0.7, d) * smooth(-0.1, 0.35, inward);
  };
}

/** Colors a head: skin, shadow of a beard, lips and lids. */
function paintHead(h: HeadShape, look: CharacterLook, t: Traits): Hide {
  const skin = new THREE.Color(look.skin).multiplyScalar(SKIN);
  const flush = skin.clone().lerp(new THREE.Color(0xc8402c), 0.4);
  const has = (...names: string[]) => look.parts.some((p) => names.includes(p));
  const lip = t.lashes ? new THREE.Color(0xa80f34) : skin.clone().lerp(new THREE.Color(0x9a3030), 0.38);
  const lid = t.lashes ? new THREE.Color(0x5a2fb0) : skin.clone().multiplyScalar(0.68).lerp(new THREE.Color(0x7a3a3a), 0.2);
  const lidPower = t.lashes ? 0.7 : 0.15 + t.tired * 0.4;
  const hair = new THREE.Color(look.hair);
  const stubble = has('moustache', 'sideburns', 'patch', 'handlebar', 'combover', 'beard', 'longbeard') ? 0.3 : 0;
  const out: Hide = { pos: Array.from(h.pos), normal: Array.from(h.normal), color: [], finish: [], index: Array.from(h.index) };
  const c = new THREE.Color();
  const nose = nostrils(h);
  const rim = lidRim(h);
  for (let i = 0; i < h.count; i++) {
    const [x, y, z] = [h.pos[i * 3]!, h.pos[i * 3 + 1]!, h.pos[i * 3 + 2]!];
    const kind = h.kind[i]!;
    let finish: number = FINISH.skin;
    // The shade is for a room lit all around. A spotlight throws no shadow up a nose, so deep places get the rest of it here.
    const open = h.light[i]! / 255;
    let light = open * smooth(0.05, 0.75, open) * (kind === 0 ? nose(i) : 1);
    if (kind === 0) {
      const ax = Math.abs(x);
      c.copy(skin);
      c.lerp(flush, Math.exp(-(((ax - 0.09) / 0.035) ** 2) - ((y - 0.085) / 0.03) ** 2) * smooth(0.03, 0.08, z) * 0.55);
      c.lerp(flush, smooth(0.168, 0.195, z) * 0.6 + smooth(0.158, 0.175, ax) * smooth(0.06, 0.0, z) * 0.5);
      c.lerp(hair, (stubble * h.beard[i]!) / 255);
      c.lerp(lid, (lidPower * h.lids[i]!) / 255);
      // Foreheads and noses shine under a lamp. Cheeks and jaws do not.
      finish -= OILY * Math.max(Math.exp(-((ax / 0.022) ** 2)) * smooth(0.1, 0.16, z), smooth(0.2, 0.26, y) * smooth(0.02, 0.1, z) * 0.7);
      // The upper lid is dark where it turns in under itself, which draws the line everybody's lashes make.
      c.lerp(LASH, rim(i));
      const mouth = h.lips[i]! / 255;
      c.lerp(lip, mouth);
      finish += (FINISH.lips - finish) * mouth;
    } else {
      c.copy([skin, GUMS, TOOTH, LASH][kind]!);
      finish = kind === 3 ? FINISH.lashes : FINISH.mouth;
      light = kind === 3 ? 1 : smooth(0.03, 0.125, z);
    }
    out.color.push((c.r * light ** 0.75) / ROOM, (c.g * light) / ROOM, (c.b * light) / ROOM);
    out.finish.push(finish);
  }
  return out;
}

/** Hair farther than this from the skin does not feel a face move. */
const [HAIR_CLOSE, HAIR_FAR] = [0.025, 0.07];
/** Hairs this close together, in meters, move alike. */
const CRUMB = 0.005;
const BESIDE = [-HAIR_FAR, 0, HAIR_FAR] as const;

/** Gives every point of the hair the movement of the skin nearest to it, so a beard goes with the jaw and brows with the brow. */
function follow(all: Hide, h: HeadShape, moves: Float32Array[]): void {
  // The skin sorted into cubes as wide as hair can feel, so each hair asks its own corner only.
  const cubes = new Map<number, number[]>();
  const cube = (x: number, y: number, z: number) => Math.floor(x / HAIR_FAR + 8) + Math.floor(y / HAIR_FAR + 8) * 16 + Math.floor(z / HAIR_FAR + 8) * 256;
  for (let i = 0; i < h.count; i++) {
    if (h.kind[i] !== 0 || h.pos[i * 3 + 2]! <= 0) continue;
    const key = cube(h.pos[i * 3]!, h.pos[i * 3 + 1]!, h.pos[i * 3 + 2]!);
    const list = cubes.get(key);
    if (list) list.push(i);
    else cubes.set(key, [i]);
  }
  const nearest = (x: number, y: number, z: number): number => {
    let [best, at] = [HAIR_FAR * HAIR_FAR, -1];
    for (const dx of BESIDE)
      for (const dy of BESIDE)
        for (const dz of BESIDE)
          for (const i of cubes.get(cube(x + dx, y + dy, z + dz)) ?? []) {
            const d = (h.pos[i * 3]! - x) ** 2 + (h.pos[i * 3 + 1]! - y) ** 2 + (h.pos[i * 3 + 2]! - z) ** 2;
            if (d < best) [best, at] = [d, i];
          }
    return at;
  };
  const asked = new Map<number, number>();
  for (let v = h.count; v < all.pos.length / 3; v++) {
    const [x, y, z] = [all.pos[v * 3]!, all.pos[v * 3 + 1]!, all.pos[v * 3 + 2]!];
    if (z < -0.05 || y > 0.3) continue;
    // Hairs stand so close that neighbors have the same skin under them. Asking once for each crumb is ten times faster.
    const crumb = Math.round(x / CRUMB + 100) + Math.round(y / CRUMB + 100) * 256 + Math.round(z / CRUMB + 100) * 65536;
    let at = asked.get(crumb);
    if (at === undefined) asked.set(crumb, (at = nearest(x, y, z)));
    if (at < 0) continue;
    const best = (h.pos[at * 3]! - x) ** 2 + (h.pos[at * 3 + 1]! - y) ** 2 + (h.pos[at * 3 + 2]! - z) ** 2;
    const w = smooth(HAIR_FAR, HAIR_CLOSE, Math.sqrt(best));
    for (const m of moves) for (let k = 0; k < 3; k++) m[v * 3 + k] = m[at * 3 + k]! * w;
  }
}

const BELOW_EYES = 1.13;

/** A blank spot in the skin picture, for everything that is not skin. */
const BLANK = NOT_SKIN.map((v) => v * 65535);

/** Skin, teeth and whatever hair was made for it, as one mesh. bald is a head with nothing but what was put on it. */
export function buildHead(look: CharacterLook, t: Traits, hair: Hide[], bald = false): THREE.Mesh {
  if (bald) {
    const mesh = hairy(new THREE.Mesh(toGeometry(weld(...hair)), hairMaterial()));
    mesh.castShadow = true;
    return mesh;
  }
  const h = shapeHead(t);
  const skin = paintHead(h, look, t);
  // Whatever moves by itself stays whole, or the lips would be sewn together.
  skin.plain = merged(skin.index, stand(skin, FACE_CELL, (i) => h.kind[i] !== 0 || h.lips[i]! + h.lids[i]! > 0));
  for (const x of hair) x.plain ??= merged(x.index, stand(x, HAIR_CELL));
  const all = weld(skin, ...hair, ...(t.lashes ? [growLashes(h)] : []));
  for (let i = h.count * 3; i < all.color.length; i++) all.color[i]! /= ROOM;
  // Hair is sculpted on a rounder skull than this one: below the eyes there is a longer face to cover.
  for (let i = h.count * 3 + 1; i < all.pos.length; i += 3) if (all.pos[i]! < EYE.y) all.pos[i] = EYE.y + (all.pos[i]! - EYE.y) * BELOW_EYES;
  const geo = toGeometry(all);
  const n = all.pos.length / 3;
  const uv = new Uint16Array(n * 2);
  for (let i = h.count; i < n; i++) uv.set(BLANK, i * 2);
  uv.set(h.uv);
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2, true));
  const full = (part: Float32Array[]) =>
    part.map((m) => {
      const out = new Float32Array(n * 3);
      out.set(m);
      return out;
    });
  const moves = full(h.moves);
  follow(all, h, moves);
  geo.morphAttributes.position = moves.map((m) => new THREE.BufferAttribute(m, 3));
  geo.morphAttributes.normal = full(h.moveNormals).map((m) => new THREE.BufferAttribute(m, 3));
  geo.morphTargetsRelative = true;
  const mesh = hairy(new THREE.Mesh(geo, skinMaterial()));
  // It casts a shadow but takes none: a hat brim would hide the one thing everybody looks at.
  mesh.castShadow = true;
  return mesh;
}
