// The shader half of nap.ts: lays a tile on a sculpted surface from three sides, and lets light into skin.

import type * as THREE from 'three';
import { SHEET } from './pattern.ts';
import { letStare } from './stare.ts';
import { FEEL, SLOPE, type Stuff, tileOf } from './nap.ts';

/** What a surface is made of. lids is where the left eye is, and how far from its middle its lids stay. A head is skin and hair, a body is skin and two kinds of cloth. */
export type Made = { of: 'plain' } | { of: 'flesh' } | { of: 'stuff'; top: Stuff; legs: Stuff } | { of: 'head'; lids: [number, number, number, number] } | { of: 'body'; top: Stuff; legs: Stuff; glitter: number };

/** Where in the skin picture everything on a head that is not skin sits. */
export const NOT_SKIN = [0.9, 0.65] as const;

/** Blood makes the edge of a shadow on skin wide and red: how far light creeps round, for red, green and blue. */
const CREEP = 'vec3(0.46, 0.17, 0.1)';

/** Skin brighter than this is held back. */
const GLARE = '0.42';

/** Duller than this is wool, felt or tight curls. Under it is combed hair. */
const DULL = '0.83';

/** Shinier than this is glass, plastic, beads or a tongue, with no thread in it at all. */
const SMOOTH = '0.385';

/** Works out which stuff a point is made of. Sets flesh, legs and fluff. */
const WHERE = {
  flesh: 'gFlesh = 1.0;',
  head: `gFlesh = step(0.002, distance(vMapUv, vec2(${NOT_SKIN[0]}, ${NOT_SKIN[1]})));
      gLegs = step(${DULL}, vFinish);
      gWoven = step(${SMOOTH}, vFinish);`,
  stuff: `gLegs = step(${DULL}, vFinish);
      gWoven = step(${SMOOTH}, vFinish);`,
  body: `gFlesh = step(${(SHEET.bare[0] - 0.012).toFixed(3)}, vMapUv.x) * step(vMapUv.y, ${(SHEET.bare[1] + 0.02).toFixed(3)});
      gLegs = step(vMapUv.y, 0.5) * step(vMapUv.x, 0.5);`,
} as const;

const TOOLS = `
uniform vec3 uRim;
varying float vFinish;
varying vec3 vRest;
varying vec3 vRestN;
float gFlesh = 0.0;
float gLegs = 0.0;
float gFluff = 0.0;
float gWoven = 1.0;
#ifndef DULLED
#define DULLED 0.0
#endif
#ifdef NAP
uniform sampler2D uTop;
uniform sampler2D uLegs;
uniform sampler2D uSkin;
uniform vec4 uFeel[3];
vec2 gNap = vec2(0.5);
vec3 gSlope = vec3(0.0);
// From the side, from above and from the front, mixed by the way the surface faces. Slopes come out in meters for each meter.
void napOf(sampler2D tile, vec4 feel, vec3 w, vec3 dx, vec3 dy) {
  vec3 p = vRest / feel.x;
  dx /= feel.x;
  dy /= feel.x;
  vec4 a = textureGrad(tile, p.zy, dx.zy, dy.zy) * w.x;
  vec4 b = textureGrad(tile, p.xz, dx.xz, dy.xz) * w.y;
  vec4 c = textureGrad(tile, p.xy, dx.xy, dy.xy) * w.z;
  gNap = a.zw + b.zw + c.zw;
  gSlope = (vec3(b.x + c.x, a.y + c.y, a.x + b.y) - 0.5 * vec3(w.y + w.z, w.x + w.z, w.x + w.y)) * feel.y * NAP / feel.x;
}
// The rest pose knows the slope, the screen knows where the rest pose went.
vec3 napBump(vec3 at, vec3 n, float side) {
  vec3 sx = dFdx(at);
  vec3 sy = dFdy(at);
  vec3 r1 = cross(sy, n);
  vec3 r2 = cross(n, sx);
  float det = dot(sx, r1) * side;
  vec3 grad = sign(det) * (dot(gSlope, dFdx(vRest)) * r1 + dot(gSlope, dFdy(vRest)) * r2);
  return normalize(abs(det) * n - grad);
}
#endif
`;

/** A weave fades out between these many texels to a dot. */
const SEEN = [7, 12] as const;

const LAY = `
  {
    vec3 napW = pow(abs(normalize(vRestN)), vec3(5.0));
    napW /= napW.x + napW.y + napW.z;
    vec3 napX = dFdx(vRest);
    vec3 napY = dFdy(vRest);
    vec4 feel = gFlesh > 0.5 ? uFeel[2] : gLegs > 0.5 ? uFeel[1] : uFeel[0];
    // Texels under one dot of the screen. Past a dozen there is only an even gray left, which needs no looking up.
    float crowd = max(length(napX), length(napY)) * 256.0 / feel.x;
    float seen = 1.0 - smoothstep(${SEEN[0].toFixed(1)}, ${SEEN[1].toFixed(1)}, crowd);
    if (seen <= 0.0) gNap = vec2(0.5);
    else if (gFlesh > 0.5) napOf(uSkin, feel, napW, napX, napY);
    #ifdef CLOTH
    else if (gLegs > 0.5) napOf(uLegs, feel, napW, napX, napY);
    else napOf(uTop, feel, napW, napX, napY);
    #else
    else feel = vec4(1.0, 0.0, 0.0, 0.0);
    #endif
    gNap = mix(vec2(0.5), gNap, seen);
    gSlope *= seen;
    gFluff = feel.w * gWoven;
    if (gFlesh < 0.5) {
      gNap = mix(vec2(0.5), gNap, gWoven);
      gSlope *= gWoven;
    }
    float tint = (gNap.x - 0.5) * 2.0 * feel.z;
    // Thin places in skin are redder, not grayer.
    diffuseColor.rgb *= gFlesh > 0.5 ? vec3(1.0) + tint * vec3(0.12, 0.42, 0.5) : vec3(1.0 + tint);
  }
`;

/** Tinted by what it falls on, so it never turns a crease or a dark curl gray. */
const FINISH = `
      // Skin and thread give back less of a lamp than plastic does.
      outgoingLight -= reflectedLight.directSpecular * (gFlesh > 0.5 ? 0.45 : gWoven > 0.5 ? DULLED : 0.0);
      // A lamp this close bleaches pale skin. Real film rolls off before that.
      if (gFlesh > 0.5) outgoingLight /= 1.0 + max(0.0, max(outgoingLight.r, max(outgoingLight.g, outgoingLight.b)) - ${GLARE}) * 0.75;
      float rimEdge = pow(1.0 - saturate(dot(normalize(vViewPosition), normal)), 2.6);
      outgoingLight += uRim * rimEdge * 1.6 * (0.25 + 0.75 * saturate(normal.y + 0.4)) * (diffuseColor.rgb * 0.9 + 0.035);
      outgoingLight += gFluff * pow(1.0 - saturate(dot(normalize(vViewPosition), normal)), 1.8) * (reflectedLight.directDiffuse + reflectedLight.indirectDiffuse) * 1.4;
      #ifdef GLITTER
      if (gFlesh < 0.5) {
        vec3 fleck = floor(vRest * 95.0);
        float round = smoothstep(0.42, 0.3, length(fract(vRest * 95.0) - 0.5));
        float luck = fract(sin(dot(fleck, vec3(12.99, 78.23, 37.72))) * 43758.55);
        float turn = sin(dot(normalize(vNormal), vec3(31.0, 47.0, 23.0)) + luck * 63.0);
        float size = max(fwidth(vRest.x), fwidth(vRest.y)) * 95.0;
        outgoingLight += GLITTER * round * smoothstep(0.86, 1.0, turn) * step(0.55, luck) * smoothstep(3.0, 0.8, size) * (reflectedLight.directDiffuse * 3.0 + diffuseColor.rgb * 0.15 + dot(reflectedLight.directDiffuse, vec3(0.8)));
      }
      #endif
      #include <opaque_fragment>`;

const CREEPING = `vec3 irradiance = dotNL * directLight.color;
  if (gFlesh > 0.5) irradiance = saturate((dot(geometryNormal, directLight.direction) + ${CREEP}) / (1.0 + ${CREEP})) * directLight.color;`;

/** Halfway down, a lid that moves in a straight line cuts through the ball under it. This keeps it on the outside. */
const LIDS = `#include <morphtarget_vertex>
  {
    vec3 eye = vec3(sign(transformed.x) * uEye.x, uEye.yz);
    vec3 out_ = transformed - eye;
    float far = length(out_);
    if (far < uEye.w && out_.z > 0.0) transformed = eye + out_ * (uEye.w / far);
  }`;

/** Rewrites a standard material for sculpted things. fine also lays the tiles, which a phone cannot show or afford. */
export function sew(mat: THREE.MeshStandardMaterial, made: Made, fine: boolean, rim: THREE.IUniform, lights: string): void {
  const nap = fine && made.of !== 'plain';
  const where = made.of === 'plain' ? '' : WHERE[made.of];
  mat.defines = {
    ...mat.defines,
    ...(nap ? { NAP: SLOPE.toFixed(1) } : {}),
    ...(made.of === 'flesh' ? {} : { CLOTH: 1 }),
    ...(made.of === 'plain' ? {} : { DULLED: '0.4' }),
    ...(nap && made.of === 'body' && made.glitter > 0 ? { GLITTER: made.glitter.toFixed(2) } : {}),
  };
  const [top, legs]: [Stuff, Stuff] = made.of === 'body' || made.of === 'stuff' ? [made.top, made.legs] : ['strand', 'felt'];
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uRim = rim;
    if (made.of === 'head') {
      shader.uniforms.uEye = { value: made.lids };
      shader.vertexShader = `uniform vec4 uEye;\n${shader.vertexShader.replace('#include <morphtarget_vertex>', LIDS)}`;
    }
    if (nap) {
      shader.uniforms.uTop = { value: tileOf(top) };
      shader.uniforms.uLegs = { value: tileOf(legs) };
      shader.uniforms.uSkin = { value: tileOf('skin') };
      shader.uniforms.uFeel = { value: [top, legs, 'skin' as const].flatMap((s) => FEEL[s]) };
    }
    shader.vertexShader = `attribute float finish;\nvarying float vFinish;\nvarying vec3 vRest;\nvarying vec3 vRestN;\n${shader.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\nvFinish = finish;\nvRest = position;\nvRestN = normal;',
    )}`;
    shader.fragmentShader = `${shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${TOOLS}`)
      .replace('#include <lights_physical_pars_fragment>', lights.replace('vec3 irradiance = dotNL * directLight.color;', CREEPING))
      .replace('#include <color_fragment>', `#include <color_fragment>\n${where}\n${nap ? LAY : ''}`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor = clamp(vFinish${nap ? ' + (gNap.y - 0.5) * 0.7' : ''}, 0.12, 1.0);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${nap ? 'normal = napBump(-vViewPosition, normal, faceDirection);' : ''}`)
      .replace('#include <opaque_fragment>', FINISH)}`;
    letStare(shader);
  };
  mat.customProgramCacheKey = () => `clay-${made.of}`;
}
