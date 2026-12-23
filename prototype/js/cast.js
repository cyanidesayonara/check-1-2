// The wardrobe. Turns a line in roster.js into somebody you would cross the road to avoid.
import * as THREE from 'three';
import { box, cyl, std, M } from './world.js';
import { Person, cap, guitarMesh, otherAxes } from './people.js';
const ball = (r, m, x, y, z, sx = 1, sy = 1, sz = 1) => { const b = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), m); b.position.set(x, y, z); b.scale.set(sx, sy, sz); b.castShadow = true; return b; };
const ring = (r, t, m, x, y, z) => { const b = new THREE.Mesh(new THREE.TorusGeometry(r, t, 8, 22), m); b.position.set(x, y, z); b.castShadow = true; return b; };
const cone = (r, h, m, x, y, z, rz = 0, rx = 0) => { const c = new THREE.Mesh(new THREE.ConeGeometry(r, h, 12), m); c.position.set(x, y, z); c.rotation.set(rx, 0, rz); c.castShadow = true; return c; };
const dome = (r, m, y, depth = 1.45) => { const d = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 12, 0, 6.3, 0, depth), m); d.position.y = y; d.castShadow = true; return d; };
const gold = std(0xd9a93b, 0.2, { metalness: 0.9 });

// Each gets the person p, their head h, their hair material m, their look o, and how thick the body is, r.
export const PART = {
  // ----- Hair -----
  mane(p, h, m) { p.hairs = []; for (let i = 0; i < 16; i++) { const s = cap(0.045, 0.32, m), g = new THREE.Group(), a = i / 16 * 4.4 - 2.2; g.position.set(Math.sin(a) * 0.1, 0.24, -Math.cos(a) * 0.09); s.position.y = -0.17; g.add(s); g.a = a; h.add(g); p.hairs.push(g); } h.add(ball(0.17, m, 0, 0.235, -0.025, 1.08, 0.85, 1.05)); },
  beehive(p, h, m) { for (let i = 0; i < 6; i++) h.add(ball(0.18 - i * 0.018, m, Math.sin(i * 2) * 0.012, 0.23 + i * 0.085, -0.045, 1, 0.6, 1)); for (const s of [-1, 1]) h.add(cone(0.035, 0.24, m, s * 0.15, 0.03, 0.02, Math.PI)); },
  pompadour(p, h, m) { h.add(ball(0.165, m, 0, 0.215, -0.04, 1.03, 0.9, 1.05), ball(0.13, m, 0, 0.36, 0.08, 1.1, 0.95, 1.25), ball(0.1, m, 0, 0.4, 0.2, 1.05, 0.8, 1)); },
  perm(p, h, m) { for (let i = 0; i < 26; i++) { const a = i * 2.4, y = 1 - i / 25 * 1.35, q = Math.sqrt(Math.max(0, 1 - y * y)), z = Math.cos(a) * q; if (z > 0.35 && y < 0.75) continue; h.add(ball(0.075, m, Math.sin(a) * q * 0.19, 0.17 + y * 0.18, z * 0.18 - 0.02)); } h.add(ball(0.165, m, 0, 0.2, -0.045)); },
  spikes(p, h, m) { h.add(ball(0.158, m, 0, 0.17, -0.045)); for (let i = 0; i < 9; i++) { const a = (i - 4) * 0.36; h.add(cone(0.055, 0.28, m, Math.sin(a) * 0.17, 0.2 + Math.cos(a) * 0.17, -0.03, -a)); } },
  afro(p, h, m) { h.add(ball(0.27, m, 0, 0.24, -0.09)); },
  mop(p, h, m) { h.add(ball(0.185, m, 0, 0.2, -0.04, 1.05, 0.85, 1.05)); for (let i = 0; i < 6; i++) h.add(ball(0.05, m, (i - 2.5) * 0.05, 0.255, 0.115)); },
  bun(p, h, m) { h.add(ball(0.165, m, 0, 0.18, -0.045, 1.02, 0.95, 1), ball(0.085, m, 0, 0.38, -0.06)); },
  combover(p, h, m) { for (const s of [-1, 1]) h.add(ball(0.06, m, s * 0.135, 0.13, -0.03, 0.6, 1.2, 1.5)); for (let i = 0; i < 5; i++) { const c = cap(0.008, 0.2, m); c.position.set(0, 0.292 - Math.abs(i - 2) * 0.008, -0.04 + i * 0.025); c.rotation.z = Math.PI / 2 + 0.08; h.add(c); } },
  curtain(p, h, m) { h.add(ball(0.17, m, 0, 0.18, -0.03, 1.04, 0.98, 1.02)); for (let i = 0; i < 20; i++) { const a = i / 20 * 6.283, c = cap(0.036, 0.42, m); c.position.set(Math.sin(a) * 0.15, -0.02, Math.cos(a) * 0.15); c.rotation.x = -Math.cos(a) * 0.08; h.add(c); } p.eyes.forEach(e => { e.visible = false; }); p.mouth.visible = false; },
  widow(p, h, m) { h.add(ball(0.162, m, 0, 0.19, -0.045, 1.02, 0.95, 1), cone(0.06, 0.13, m, 0, 0.225, 0.125, Math.PI, 0.35)); },
  braids(p, h, m) { for (const s of [-1, 1]) for (let i = 0; i < 5; i++) h.add(ball(0.045 - i * 0.003, i === 4 ? M.red : m, s * (0.165 + i * 0.008), 0.02 - i * 0.07, 0.04)); },
  sideburns(p, h, m) { for (const s of [-1, 1]) h.add(box(0.03, 0.14, 0.07, m, s * 0.138, 0.09, 0.05)); },
  // ----- Hats, and heads worn as hats -----
  tophat(p, h) { h.add(cyl(0.3, 0.3, 0.025, M.black, 0, 0.24, 0, 24), cyl(0.17, 0.15, 0.36, M.black, 0, 0.42, 0, 20), cyl(0.158, 0.156, 0.05, M.red, 0, 0.28, 0, 20)); },
  bowler(p, h) { h.add(cyl(0.17, 0.17, 0.018, M.black, 0, 0.275, 0, 22), dome(0.12, M.black, 0.27, 1.57)); },
  fedora(p, h, m, o) { const c = std(o.hat, 0.9); h.add(cyl(0.29, 0.29, 0.022, c, 0, 0.24, 0, 24), cyl(0.13, 0.17, 0.17, c, 0, 0.33, 0, 20), cyl(0.172, 0.174, 0.04, M.black, 0, 0.27, 0, 20)); },
  chef(p, h) { h.add(cyl(0.16, 0.155, 0.18, M.white, 0, 0.31, 0, 20)); for (let i = 0; i < 6; i++) h.add(ball(0.1, M.white, Math.sin(i * 1.047) * 0.11, 0.45, Math.cos(i * 1.047) * 0.11)); h.add(ball(0.13, M.white, 0, 0.49, 0)); },
  wizard(p, h, m, o) { const c = std(o.hat, 0.7), top = cone(0.075, 0.24, c, 0.06, 0.68, -0.03, -0.55); h.add(cyl(0.32, 0.32, 0.02, c, 0, 0.23, 0, 24), cone(0.18, 0.46, c, 0, 0.46, 0), top); for (const [x, y, z] of [[0.05, 0.33, 0.135], [-0.06, 0.4, 0.1], [0.02, 0.5, 0.075]]) h.add(ball(0.022, gold, x, y, z)); },
  viking(p, h, m) { h.add(dome(0.178, M.metal, 0.17, 1.5), cyl(0.18, 0.18, 0.04, gold, 0, 0.18, 0, 22), ball(0.12, m, 0, 0.12, -0.07)); for (const s of [-1, 1]) { h.add(cone(0.05, 0.16, M.white, s * 0.23, 0.25, 0, -s * 1.2), cone(0.034, 0.16, M.white, s * 0.3, 0.35, 0, -s * 0.15)); } },
  crown(p, h) { h.add(cyl(0.13, 0.12, 0.06, gold, 0, 0.37, -0.02, 20)); for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283; h.add(cone(0.026, 0.09, gold, Math.sin(a) * 0.12, 0.435, Math.cos(a) * 0.12 - 0.02)); } },
  knight(p, h, m) { h.add(cyl(0.175, 0.19, 0.34, M.metal, 0, 0.12, 0, 22), dome(0.175, M.metal, 0.29, 1.57), box(0.24, 0.03, 0.04, M.black, 0, 0.16, 0.175, false), box(0.02, 0.2, 0.03, gold, 0, 0.06, 0.182, false)); for (let i = 0; i < 6; i++) h.add(ball(0.055, m, 0, 0.47 - i * i * 0.008, 0.06 - i * 0.055)); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) h.add(box(0.012, 0.035, 0.02, M.black, s * (0.05 + i * 0.03), 0.03, 0.18, false)); p.eyes.forEach(e => { e.visible = false; }); p.mouth.visible = false; },
  pigeon(p, h, m) { const grey = p.mats.skin, sheen = std(0x2f8a6a, 0.25, { metalness: 0.5 }); h.add(ball(0.27, grey, 0, 0.18, 0, 0.95, 1.05, 1), ring(0.17, 0.06, sheen, 0, -0.03, 0), cone(0.085, 0.34, std(0xf0a020, 0.4), 0, 0.1, 0.36, 0, 2.15), ball(0.05, M.white, 0, 0.21, 0.27, 1.4, 0.7, 1)); h.children.at(-3).rotation.x = Math.PI / 2; for (const s of [-1, 1]) h.add(ball(0.07, std(0xf07018, 0.3), s * 0.17, 0.25, 0.17), ball(0.035, M.black, s * 0.19, 0.25, 0.225)); p.eyes.forEach(e => { e.visible = false; }); p.mouth.visible = false; },
  snorkel(p, h) { const y = std(0xf0c21a, 0.35), g = std(0x9adfe8, 0.1, { transparent: true, opacity: 0.55 }); h.add(dome(0.172, y, 0.16, 1.5), box(0.27, 0.13, 0.05, M.black, 0, 0.155, 0.135, false), box(0.23, 0.095, 0.03, g, 0, 0.155, 0.155, false), cyl(0.018, 0.018, 0.46, y, 0.2, 0.26, 0.03, 8), cyl(0.024, 0.024, 0.06, M.red, 0.2, 0.5, 0.03, 8)); p.eyes.forEach(e => { e.position.z += 0.042; }); },
  headband(p, h, m, o) { h.add(cyl(0.178, 0.178, 0.045, std(o.band, 0.8), 0, 0.225, -0.015, 24)); },
  // ----- Faces -----
  shades(p, h) { h.add(box(0.125, 0.065, 0.03, M.black, -0.068, 0.155, 0.16, false), box(0.125, 0.065, 0.03, M.black, 0.068, 0.155, 0.16, false), box(0.05, 0.015, 0.03, M.black, 0, 0.17, 0.165, false)); },
  glasses(p, h) { for (const s of [-1, 1]) h.add(ring(0.052, 0.009, M.black, s * 0.062, 0.155, 0.168)); h.add(box(0.03, 0.01, 0.01, M.black, 0, 0.16, 0.175, false)); },
  monocle(p, h) { h.add(ring(0.05, 0.009, gold, 0.062, 0.155, 0.168)); const c = cyl(0.004, 0.004, 0.24, gold, 0.115, 0.03, 0.15, 5); c.rotation.z = 0.12; h.add(c); },
  patch(p, h) { h.add(ball(0.045, M.black, 0.058, 0.155, 0.135, 1, 1, 0.6)); const s = ring(0.157, 0.009, M.black, 0, 0.18, 0); s.rotation.set(1.57, 0.45, 0); h.add(s); p.eyes[1].visible = false; },
  lashes(p, h) { for (const s of [-1, 1]) h.add(box(0.075, 0.022, 0.02, std(0x4a1fa0, 0.4), s * 0.06, 0.196, 0.142, false)); p.mouth.material = std(0xd8204a, 0.3); },
  moustache(p, h, m) { for (const s of [-1, 1]) { const c = ball(0.05, m, s * 0.045, 0.074, 0.155, 1.15, 0.55, 0.6); c.rotation.z = -s * 0.25; h.add(c); } },
  handlebar(p, h, m) { for (const s of [-1, 1]) { const c = cap(0.014, 0.09, m), e = cap(0.011, 0.05, m); c.position.set(s * 0.055, 0.076, 0.162); c.rotation.z = Math.PI / 2 - s * 0.2; e.position.set(s * 0.115, 0.105, 0.15); e.rotation.z = -s * 0.35; h.add(c, e); } },
  beard(p, h, m) { h.add(ball(0.145, m, 0, -0.01, 0.055, 1, 1.1, 0.8)); p.mouth.position.set(0, 0.055, 0.172); },
  longbeard(p, h, m) { h.add(ball(0.14, m, 0, 0, 0.055, 0.98, 0.9, 0.8), cone(0.12, 0.5, m, 0, -0.24, 0.13, Math.PI, 0.12)); PART.moustache(p, h, m); p.mouth.position.set(0, 0.045, 0.18); },
  // ----- Clothes -----
  cape(p, h, m, o) { const c = p.cape = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 1.05, 6, 8), std(o.cape, 0.5, { side: THREE.DoubleSide })); c.position.set(0, 0.03, -0.22); c.castShadow = true; p.body.add(c); p.capeRest = c.geometry.attributes.position.array.slice(); },
  belt(p, h, m, o, r) { p.body.add(box(0.2, 0.055, 0.03, gold, 0, 0.03, r + 0.01, false)); },
  gown(p, h, m, o) { const w = o.wide || 1, g = cyl(0.19 * w, 0.4 * w, 0.62, p.mats.shirt, 0, -0.26, 0.02, 22); g.scale.z = 1.2; p.body.add(g); },
  boa(p, h, m, o) { const c = std(o.boa, 0.95); for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283; p.body.add(ball(0.065, c, Math.sin(a) * 0.19, 0.6 - Math.cos(a) * 0.05, Math.cos(a) * 0.15)); } for (let i = 0; i < 5; i++) p.body.add(ball(0.055, c, -0.17, 0.5 - i * 0.085, 0.16)); },
  collar(p, h, m, o) { const c = std(o.collar, 0.6); for (const s of [-1, 1]) { const q = box(0.13, 0.2, 0.02, c, s * 0.12, 0.6, 0.12); q.rotation.set(-0.35, s * 0.5, -s * 0.5); p.body.add(q); } },
  ruff(p) { for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283; p.body.add(ball(0.055, M.white, Math.sin(a) * 0.16, 0.67, Math.cos(a) * 0.15, 1, 0.55, 1)); } },
  beads(p, h, m, o, r) { const c = [M.red, gold, std(0x20b6c0, 0.4)]; for (let i = 0; i < 11; i++) { const a = (i / 10 - 0.5) * 2.4; p.body.add(ball(0.024, c[i % 3], Math.sin(a) * 0.14, 0.62 - Math.cos(a) * 0.15, r * (0.72 + Math.cos(a) * 0.32))); } },
  tie(p, h, m, o, r) { const c = std(o.tie, 0.6); p.body.add(box(0.055, 0.3, 0.02, c, 0, 0.4, r + 0.005, false), box(0.05, 0.04, 0.03, c, 0, 0.565, r - 0.005, false), box(0.09, 0.02, 0.02, M.black, 0.09, 0.45, r - 0.01, false)); },
  braces(p, h, m, o, r) { for (const s of [-1, 1]) p.body.add(box(0.035, 0.44, 0.02, M.red, s * 0.1, 0.33, r, false)); },
  apron(p, h, m, o, r) { p.body.add(box(0.36, 0.62, 0.015, M.white, 0, 0.02, r + 0.02), box(0.14, 0.1, 0.012, M.red, 0.05, 0.05, r + 0.032, false)); },
  secondkid(p, h, m, o, r) { for (const s of [-1, 1]) p.body.add(ball(0.03, std(0xffffff, 0.3), s * 0.035, 0.14, r + 0.02), ball(0.014, M.black, s * 0.035, 0.14, r + 0.048)); p.body.add(box(0.13, 0.05, 0.012, M.black, 0, 0.14, r + 0.008, false)); }, // somebody is looking out between the buttons
};

function drop(p) { p.root.removeFromParent(); const shared = new Set([...Object.values(M), gold]); p.root.traverse(o => { o.geometry?.dispose(); if (o.material && !shared.has(o.material)) { o.material.map?.dispose(); o.material.dispose(); } }); }
function dress(scene, look, x, z) {
  const p = new Person(scene, look), r = 0.2 * (look.wide || 1) * (look.belly ? 1.05 : 0.78); p.hx = p.x = x; p.hz = p.z = z; p.thick = r; for (const part of look.parts) PART[part](p, p.head, p.mats.hair, look, r); return p;
}
const AT = { vocals: [0, 0.95], guitar: [3.0, -0.75], bass: [-2.45, -1.2], keys: [-4.2, -0.85], drums: [0, -4.05], other: [4.75, 0.15] };
function strap(p, bass) { const a = p.axe = guitarMesh(p.o.axe, bass); a.position.set(-0.09, bass ? 0.02 : 0.1, Math.max(0.24, p.thick + 0.06)); a.rotation.z = bass ? 0.28 : 0.32; p.body.add(a); }

/** Sends the old band home and puts this one on stage. `band` keeps its identity, because everybody holds on to it. */
export function putOnStage(scene, band, cast) {
  for (const k of ['vocals', 'guitar', 'bass', 'keys', 'drums']) { if (band[k]) drop(band[k]); band[k] = dress(scene, cast[k].look, ...AT[k]); }
  strap(band.guitar, false); strap(band.bass, true); band.drums.pos.y = 0.4;
  band.drums.sticks = band.drums.arms.map(a => { const s = cyl(0.012, 0.016, 0.42, M.wood, 0, 0.0, 0.16, 6); s.rotation.x = Math.PI / 2 - 0.35; a.end.add(s); return s; });
}
export function makeBand(scene, cast) {
  const band = {}; putOnStage(scene, band, cast);
  // OTHER. Nobody has asked. Nobody will.
  const ot = band.other = dress(scene, { shirt: 0x16151a, legs: 0x16151a, skin: 0xe9d6c6, hair: 0x9a97a0, scale: 1.16, wide: 0.86, parts: [] }, ...AT.other); ot.head.add(cyl(0.25, 0.25, 0.02, M.black, 0, 0.23, 0, 26), dome(0.17, M.black, 0.235, 1.57), box(0.17, 0.035, 0.03, ot.mats.hair, 0, 0.066, 0.156, false), box(0.05, 0.13, 0.02, M.white, 0, -0.1, 0.12, false)); ot.body.add(box(0.09, 0.3, 0.02, M.white, 0, 0.42, 0.155, false), box(0.12, 0.05, 0.03, M.black, 0, 0.54, 0.15, false)); ot.axes = otherAxes(); for (const k in ot.axes) { ot.axes[k].visible = false; ot.body.add(ot.axes[k]); }
  band.wave = (t, wind) => {
    const { hairs = [], cape, capeRest: r } = band.vocals; for (const h of hairs) { h.rotation.z = Math.sin(h.a) * (0.25 + wind * 0.9) + Math.sin(t * 9 + h.a * 3) * 0.12 * (0.3 + wind); h.rotation.x = 0.25 + wind * (0.95 + Math.sin(t * 13 + h.a * 5) * 0.2); }
    if (!cape) return; const p = cape.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const y = (0.525 - r[i * 3 + 1]); p.array[i * 3 + 2] = -y * (0.12 + wind * 0.85) + Math.sin(t * (5 + wind * 6) + y * 4 + r[i * 3] * 3) * 0.05 * y * (1 + wind * 2); } p.needsUpdate = true;
  };
  return band;
}
