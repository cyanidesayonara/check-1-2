// The wardrobe: turns every profile in roster.ts into a dressed 3D bandmate on stage.

import * as THREE from 'three';
import { GEAR, PLAYERS, type Cast, type CharacterLook, type PartName, type PlayerKind } from '../sim/roster.ts';
import { guitarMesh } from './axes.ts';
import { live } from './bake.ts';
import { soft, solid, taper } from './body.ts';
import { box, cyl, M, std } from './materials.ts';
import { ball, buildOtherInstruments, cap, cone, dome, PersonRig, ring } from './person.ts';

type PartBuilder = (p: PersonRig, h: THREE.Group, m: THREE.Material, o: CharacterLook, r: number) => void;

/** Gathered at the shoulders and wide at the hem. */
function capeGeometry(): THREE.PlaneGeometry {
  const g = new THREE.PlaneGeometry(0.78, 1.05, 14, 10);
  const p = g.attributes.position!;
  for (let i = 0; i < p.count; i++) {
    const down = 0.5 - p.getY(i) / 1.05;
    p.setX(i, p.getX(i) * (0.52 + down * 0.62));
  }
  return g;
}

/** Rounded where it leaves the chin and drawn out to a point. */
function longBeardMesh(m: THREE.Material): THREE.Mesh {
  const pts = [[0, 0.06], [0.06, 0.05], [0.108, 0.015], [0.128, -0.05], [0.118, -0.15], [0.09, -0.27], [0.052, -0.39], [0.018, -0.47], [0, -0.49]] as const;
  const mesh = solid(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)).reverse(), 28), m, 0, -0.02, 0.11);
  mesh.rotation.x = -0.08;
  mesh.scale.z = 0.72;
  return mesh;
}

/** One side of a big pointed shirt collar, hanging from the neck. */
const LAPEL = (() => {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.lineTo(0.075, 0.035);
  s.lineTo(0.205, -0.09);
  s.lineTo(0.075, -0.185);
  s.closePath();
  return new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 2 });
})();

/** A skirt with pleats that deepen toward the floor. */
function gownGeometry(w: number): THREE.BufferGeometry {
  const pts = [[0.165, 0], [0.178, -0.06], [0.205, -0.16], [0.25, -0.32], [0.31, -0.52], [0.38, -0.74], [0.39, -0.79]] as const;
  const g = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r * w, y)).reverse(), 60);
  const p = g.attributes.position!;
  for (let i = 0; i < p.count; i++) {
    const [x, z] = [p.getX(i), p.getZ(i)];
    const fold = 1 + Math.sin(Math.atan2(x, z) * 11) * 0.085 * Math.min(1, -p.getY(i) / 0.55);
    p.setX(i, x * fold);
    p.setZ(i, z * fold);
  }
  g.computeVertexNormals();
  return g;
}

const PARTS: Record<PartName, PartBuilder> = {
  mane: (p, h, m) => { for (let i = 0; i < 16; i++) { const s = solid(taper(0.014, 0.05, 0.34), m); const g = live(new THREE.Group()); const a = (i / 16) * 4.4 - 2.2; g.position.set(Math.sin(a) * 0.1, 0.24, -Math.cos(a) * 0.09); s.position.y = -0.17; g.add(s); h.add(g); p.hairs.push({ group: g, a }); } h.add(ball(0.175, m, 0, 0.24, -0.025, 1.08, 0.85, 1.05)); },
  beehive: (_p, h, m) => { for (let i = 0; i < 6; i++) h.add(ball(0.185 - i * 0.018, m, Math.sin(i * 2) * 0.012, 0.24 + i * 0.085, -0.045, 1, 0.6, 1)); for (const s of [-1, 1]) h.add(cone(0.035, 0.24, m, s * 0.155, 0.03, 0.02, Math.PI)); },
  pompadour: (_p, h, m) => { h.add(ball(0.17, m, 0, 0.22, -0.04, 1.03, 0.9, 1.05), ball(0.135, m, 0, 0.365, 0.08, 1.1, 0.95, 1.25), ball(0.105, m, 0, 0.405, 0.2, 1.05, 0.8, 1)); },
  perm: (_p, h, m) => { for (let i = 0; i < 24; i++) { const a = i * 2.4; const y = 1 - (i / 23) * 1.35; const q = Math.sqrt(Math.max(0, 1 - y * y)); const z = Math.cos(a) * q; if (z > 0.35 && y < 0.75) continue; h.add(ball(0.078, m, Math.sin(a) * q * 0.195, 0.175 + y * 0.18, z * 0.185 - 0.02)); } h.add(ball(0.17, m, 0, 0.205, -0.045)); },
  spikes: (_p, h, m) => { h.add(ball(0.165, m, 0, 0.175, -0.045)); for (let i = 0; i < 9; i++) { const a = (i - 4) * 0.36; h.add(cone(0.056, 0.28, m, Math.sin(a) * 0.175, 0.205 + Math.cos(a) * 0.175, -0.03, -a)); } },
  afro: (_p, h, m) => { h.add(ball(0.275, m, 0, 0.245, -0.09)); },
  mop: (_p, h, m) => { h.add(ball(0.19, m, 0, 0.205, -0.04, 1.05, 0.85, 1.05)); for (let i = 0; i < 6; i++) h.add(ball(0.052, m, (i - 2.5) * 0.052, 0.26, 0.122)); },
  bun: (_p, h, m) => { h.add(ball(0.17, m, 0, 0.185, -0.045, 1.02, 0.95, 1), ball(0.088, m, 0, 0.39, -0.06)); },
  combover: (_p, h, m) => { for (const s of [-1, 1]) h.add(ball(0.062, m, s * 0.14, 0.135, -0.03, 0.6, 1.2, 1.5)); for (let i = 0; i < 5; i++) { const c = cap(0.008, 0.2, m); c.position.set(0, 0.3 - Math.abs(i - 2) * 0.008, -0.04 + i * 0.025); c.rotation.z = Math.PI / 2 + 0.08; h.add(c); } },
  curtain: (p, h, m) => { h.add(ball(0.175, m, 0, 0.185, -0.03, 1.04, 0.98, 1.02)); for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2; const c = cap(0.036, 0.42, m); c.position.set(Math.sin(a) * 0.155, -0.02, Math.cos(a) * 0.155); c.rotation.x = -Math.cos(a) * 0.08; h.add(c); } p.hideFace(); },
  widow: (_p, h, m) => { h.add(ball(0.17, m, 0, 0.195, -0.045, 1.02, 0.95, 1), cone(0.062, 0.13, m, 0, 0.23, 0.13, Math.PI, 0.35)); },
  braids: (_p, h, m) => { for (const s of [-1, 1]) for (let i = 0; i < 5; i++) h.add(ball(0.046 - i * 0.003, i === 4 ? M.red : m, s * (0.17 + i * 0.008), 0.02 - i * 0.07, 0.04)); },
  sideburns: (_p, h, m) => { for (const s of [-1, 1]) h.add(box(0.03, 0.14, 0.07, m, s * 0.145, 0.09, 0.05)); },
  tophat: (_p, h) => { h.add(cyl(0.3, 0.3, 0.025, M.black, 0, 0.245, 0, 20), cyl(0.17, 0.15, 0.36, M.black, 0, 0.425, 0, 18), cyl(0.158, 0.156, 0.05, M.red, 0, 0.285, 0, 18)); },
  bowler: (_p, h) => { h.add(cyl(0.18, 0.18, 0.018, M.black, 0, 0.28, 0, 20), dome(0.125, M.black, 0.275, 1.57)); },
  fedora: (_p, h, _m, o) => { const c = std(o.hat ?? 0x6a5232, 0.9); h.add(cyl(0.29, 0.29, 0.022, c, 0, 0.245, 0, 20), cyl(0.13, 0.17, 0.17, c, 0, 0.335, 0, 18), cyl(0.172, 0.174, 0.04, M.black, 0, 0.275, 0, 18)); },
  chef: (_p, h) => { h.add(cyl(0.165, 0.16, 0.18, M.white, 0, 0.315, 0, 18), ball(0.135, M.white, 0, 0.495, 0)); for (let i = 0; i < 6; i++) h.add(ball(0.1, M.white, Math.sin(i * 1.047) * 0.11, 0.455, Math.cos(i * 1.047) * 0.11)); },
  wizard: (_p, h, _m, o) => { const c = std(o.hat ?? 0x2b2f86, 0.7); h.add(cyl(0.32, 0.32, 0.02, c, 0, 0.235, 0, 20), cone(0.18, 0.46, c, 0, 0.465, 0), cone(0.075, 0.24, c, 0.06, 0.685, -0.03, -0.55)); for (const [x, y, z] of [[0.05, 0.33, 0.135], [-0.06, 0.4, 0.1], [0.02, 0.5, 0.075]] as const) h.add(ball(0.022, M.brass, x, y, z)); },
  viking: (_p, h, m) => { h.add(dome(0.185, M.metal, 0.175, 1.5), cyl(0.187, 0.187, 0.04, M.brass, 0, 0.185, 0, 18), ball(0.12, m, 0, 0.12, -0.07)); for (const s of [-1, 1]) h.add(cone(0.05, 0.16, M.white, s * 0.235, 0.255, 0, -s * 1.2), cone(0.034, 0.16, M.white, s * 0.305, 0.355, 0, -s * 0.15)); },
  crown: (_p, h) => { h.add(cyl(0.13, 0.12, 0.06, M.brass, 0, 0.375, -0.02, 18)); for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2; h.add(cone(0.026, 0.09, M.brass, Math.sin(a) * 0.12, 0.44, Math.cos(a) * 0.12 - 0.02)); } },
  knight: (p, h, m) => { h.add(cyl(0.18, 0.195, 0.34, M.metal, 0, 0.125, 0, 18), dome(0.18, M.metal, 0.295, 1.57), box(0.24, 0.03, 0.04, M.black, 0, 0.165, 0.18, false), box(0.02, 0.2, 0.03, M.brass, 0, 0.065, 0.188, false)); for (let i = 0; i < 6; i++) h.add(ball(0.055, m, 0, 0.475 - i * i * 0.008, 0.06 - i * 0.055)); p.hideFace(); },
  pigeon: (p, h) => { const sheen = std(0x2f8a6a, 0.25, { metalness: 0.5 }); const collar = ring(0.17, 0.06, sheen, 0, -0.03, 0); collar.rotation.x = Math.PI / 2; h.add(ball(0.275, p.mats.skin, 0, 0.185, 0, 0.95, 1.05, 1), collar, cone(0.085, 0.34, std(0xf0a020, 0.4), 0, 0.105, 0.365, 0, 2.15), ball(0.05, M.white, 0, 0.215, 0.275, 1.4, 0.7, 1)); for (const s of [-1, 1]) h.add(ball(0.072, std(0xf07018, 0.3), s * 0.175, 0.255, 0.175), ball(0.036, M.black, s * 0.195, 0.255, 0.23)); p.hideFace(); },
  snorkel: (p, h) => { const y = std(0xf0c21a, 0.35); const glass = std(0x9adfe8, 0.1, { transparent: true, opacity: 0.55 }); h.add(dome(0.18, y, 0.165, 1.5), box(0.27, 0.13, 0.05, M.black, 0, 0.16, 0.142, false), box(0.23, 0.095, 0.03, glass, 0, 0.16, 0.162, false), cyl(0.018, 0.018, 0.46, y, 0.2, 0.265, 0.03, 8), cyl(0.024, 0.024, 0.06, M.red, 0.2, 0.505, 0.03, 8)); p.face.group.position.z += 0.042; },
  headband: (_p, h, _m, o) => { h.add(cyl(0.185, 0.185, 0.045, std(o.band ?? 0xf2ecdc, 0.8), 0, 0.23, -0.015, 20)); },
  shades: (_p, h) => { h.add(box(0.13, 0.068, 0.03, M.black, -0.07, 0.16, 0.17, false), box(0.13, 0.068, 0.03, M.black, 0.07, 0.16, 0.17, false), box(0.05, 0.015, 0.03, M.black, 0, 0.175, 0.175, false)); },
  glasses: (_p, h) => { for (const s of [-1, 1]) h.add(ring(0.054, 0.009, M.black, s * 0.064, 0.16, 0.176)); h.add(box(0.03, 0.01, 0.01, M.black, 0, 0.165, 0.182, false)); },
  monocle: (_p, h) => { h.add(ring(0.052, 0.009, M.brass, 0.064, 0.16, 0.176)); const chain = cyl(0.004, 0.004, 0.24, M.brass, 0.118, 0.03, 0.155, 5); chain.rotation.z = 0.12; h.add(chain); },
  patch: (p, h) => { h.add(ball(0.05, M.black, 0.062, 0.16, 0.15, 1, 1, 0.75)); const strap = ring(0.165, 0.009, M.black, 0, 0.185, 0); strap.rotation.set(1.57, 0.45, 0); h.add(strap); p.face.eyes[1].visible = false; },
  lashes: (p, h) => { for (const s of [-1, 1]) h.add(box(0.078, 0.022, 0.02, std(0x4a1fa0, 0.4), s * 0.064, 0.202, 0.15, false)); const lips = solid(new THREE.TorusGeometry(0.034, 0.011, 8, 22), std(0xd8204a, 0.3), 0, 0, 0.006); lips.geometry.scale(1.05, 0.32, 0.8); p.mouth.add(lips); },
  moustache: (_p, h, m) => { for (const s of [-1, 1]) { const c = ball(0.052, m, s * 0.046, 0.076, 0.164, 1.15, 0.55, 0.6); c.rotation.z = -s * 0.25; h.add(c); } },
  handlebar: (_p, h, m) => { for (const s of [-1, 1]) { const c = cap(0.014, 0.09, m); const e = cap(0.011, 0.05, m); c.position.set(s * 0.056, 0.078, 0.17); c.rotation.z = Math.PI / 2 - s * 0.2; e.position.set(s * 0.118, 0.108, 0.158); e.rotation.z = -s * 0.35; h.add(c, e); } },
  beard: (p, h, m) => { h.add(ball(0.15, m, 0, -0.01, 0.058, 1, 1.1, 0.8)); p.mouth.position.set(0, 0.056, 0.18); },
  longbeard: (p, h, m, o, r) => { h.add(ball(0.145, m, 0, 0, 0.058, 0.98, 0.9, 0.8), longBeardMesh(m)); PARTS.moustache(p, h, m, o, r); p.mouth.position.set(0, 0.046, 0.188); },
  cape: (p, _h, _m, o) => { const c = new THREE.Mesh(capeGeometry(), soft(o.cape ?? 0x5a1fa0, 0.5, { side: THREE.DoubleSide })); c.position.set(0, 0.03, -0.22); c.castShadow = true; p.body.add(live(c)); p.cape = c; p.capeRest = new Float32Array(c.geometry.attributes.position!.array); },
  belt: (p, _h, _m, _o, r) => { p.body.add(box(0.2, 0.055, 0.03, M.brass, 0, 0.03, r + 0.01, false)); },
  gown: (p, _h, _m, o) => { p.body.add(solid(gownGeometry(o.wide ?? 1), p.mats.shirt, 0, 0.1, 0)); p.legs.forEach((l) => { l.u.visible = false; l.l.visible = false; }); },
  boa: (p, _h, _m, o) => { const c = std(o.boa ?? 0xff5fa8, 0.95); for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; p.body.add(ball(0.065, c, Math.sin(a) * 0.19, 0.6 - Math.cos(a) * 0.05, Math.cos(a) * 0.15)); } for (let i = 0; i < 5; i++) p.body.add(ball(0.055, c, -0.17, 0.5 - i * 0.085, 0.16)); },
  collar: (p, _h, _m, o) => { const c = std(o.collar ?? 0xd8321e, 0.6); for (const s of [-1, 1]) { const q = solid(LAPEL, c, s * 0.035, 0.705, 0.085); q.scale.x = s; q.rotation.set(-0.42, s * 0.42, 0); p.body.add(q); } },
  ruff: (p) => { for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; p.body.add(ball(0.055, M.white, Math.sin(a) * 0.16, 0.67, Math.cos(a) * 0.15, 1, 0.55, 1)); } },
  beads: (p, _h, _m, _o, r) => { const cols = [M.red, M.brass, std(0x20b6c0, 0.4)] as const; for (let i = 0; i < 11; i++) { const a = (i / 10 - 0.5) * 2.4; p.body.add(ball(0.024, cols[i % 3]!, Math.sin(a) * 0.14, 0.62 - Math.cos(a) * 0.15, r * (0.72 + Math.cos(a) * 0.32))); } },
  tie: (p, _h, _m, o, r) => { const c = std(o.tie ?? 0xa3182c, 0.6); p.body.add(box(0.055, 0.3, 0.02, c, 0, 0.4, r + 0.005, false), box(0.05, 0.04, 0.03, c, 0, 0.565, r - 0.005, false)); },
  braces: (p, _h, _m, _o, r) => { for (const s of [-1, 1]) p.body.add(box(0.035, 0.44, 0.02, M.red, s * 0.1, 0.33, r, false)); },
  apron: (p, _h, _m, _o, r) => { p.body.add(box(0.36, 0.62, 0.015, M.white, 0, 0.02, r + 0.02), box(0.14, 0.1, 0.012, M.red, 0.05, 0.05, r + 0.032, false)); },
  secondkid: (p, _h, _m, _o, r) => { for (const s of [-1, 1]) p.body.add(ball(0.03, std(0xffffff, 0.3), s * 0.035, 0.14, r + 0.02), ball(0.014, M.black, s * 0.035, 0.14, r + 0.048)); p.body.add(box(0.13, 0.05, 0.012, M.black, 0, 0.14, r + 0.008, false)); },
};

function dressPerson(scene: THREE.Scene, look: CharacterLook): PersonRig {
  const rig = new PersonRig(scene, look);
  for (const part of look.parts) PARTS[part](rig, rig.head, rig.mats.hair, look, rig.thick);
  return rig;
}

export function mountBand(scene: THREE.Scene, prev: Partial<Record<PlayerKind, PersonRig>>, cast: Cast): Record<PlayerKind, PersonRig> {
  for (const k of PLAYERS) {
    if (k !== 'other' && prev[k]) prev[k]!.dispose();
  }
  const out = { ...prev } as Record<PlayerKind, PersonRig>;
  for (const k of ['vocals', 'guitar', 'bass', 'piano', 'drums'] as const) {
    const rig = dressPerson(scene, cast[k].look);
    const [sx, sz] = GEAR[k].stand;
    rig.root.position.set(sx, k === 'drums' ? 0.4 : 0, sz);
    if (k === 'guitar' || k === 'bass') {
      const axe = guitarMesh(cast[k].look.axe ?? 0xf0c21a, k === 'bass');
      axe.position.set(-0.09, k === 'bass' ? 0.02 : 0.1, Math.max(0.24, rig.thick + 0.06));
      axe.rotation.z = k === 'bass' ? 0.28 : 0.32;
      rig.body.add(axe);
    }
    if (k === 'drums') {
      for (const arm of rig.arms) {
        const stick = cyl(0.012, 0.016, 0.42, M.wood, 0, 0, 0.16, 6);
        stick.rotation.x = Math.PI / 2 - 0.35;
        arm.end.add(stick);
      }
    }
    rig.finish();
    out[k] = rig;
  }
  if (!out.other) {
    const ot = dressPerson(scene, cast.other.look);
    ot.head.add(
      cyl(0.25, 0.25, 0.02, M.black, 0, 0.235, 0, 20),
      dome(0.175, M.black, 0.24, 1.57),
    );
    PARTS.moustache(ot, ot.head, ot.mats.hair, cast.other.look, ot.thick);
    // Dress shirt, two studs and a bow tie. OTHER came prepared.
    const front = box(0.1, 0.27, 0.03, M.white, 0, 0.4, 0.128, false);
    front.rotation.x = -0.08;
    ot.body.add(front, ball(0.016, M.black, 0, 0.55, 0.148));
    for (const s of [-1, 1]) ot.body.add(cone(0.032, 0.065, M.black, s * 0.036, 0.55, 0.146, s * Math.PI / 2), ball(0.007, M.black, 0, 0.39 + s * 0.045, 0.147));
    ot.otherAxes = buildOtherInstruments(ot);
    for (const grp of Object.values(ot.otherAxes)) {
      grp.visible = false;
      ot.body.add(live(grp));
    }
    ot.finish();
    const [ox, oz] = GEAR.other.stand;
    ot.root.position.set(ox, 0, oz);
    out.other = ot;
  }
  return out;
}
