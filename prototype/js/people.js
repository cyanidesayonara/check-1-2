// How a person is put together, and the roadie, who does everything. The band gets dressed in cast.js.
import * as THREE from 'three';
import { box, cyl, std, M, label, flightCase, glow } from './world.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);
export const cap = (r, l, m) => { const c = new THREE.Mesh(new THREE.CapsuleGeometry(r, l, 5, 12), m); c.castShadow = true; return c; };

export class Person {
  constructor(scene, o) {
    const g = this.root = new THREE.Group(); scene.add(g); g.scale.setScalar(o.scale || 1); this.o = o; const shirt = std(o.shirt, o.shiny ? 0.35 : 0.85), legs = std(o.legs, o.shiny ? 0.3 : 0.85), skin = std(o.skin, 0.65), hair = std(o.hair, 0.7); this.mats = { shirt, legs, skin, hair };
    this.body = new THREE.Group(); g.add(this.body); const w = o.wide || 1; const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.2 * w, 0.34, 6, 16), shirt); torso.scale.z = o.belly ? 1.05 : 0.78; torso.position.y = 0.33; torso.castShadow = true; this.body.add(torso); const hip = new THREE.Mesh(new THREE.SphereGeometry(0.2 * w, 14, 10), legs); hip.scale.set(1, 0.75, 0.85); this.body.add(hip);
    this.head = new THREE.Group(); this.head.position.y = 0.74; this.body.add(this.head); const f = new THREE.Mesh(new THREE.SphereGeometry(0.155, 20, 16), skin); f.scale.set(0.95, 1.14, 1); f.position.y = 0.12; f.castShadow = true; this.head.add(cyl(0.06, 0.07, 0.12, skin, 0, -0.02, 0, 10), f); const nose = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), skin); nose.position.set(0, 0.11, 0.155); this.head.add(nose);
    this.eyes = [-1, 1].map(s => { const e = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), std(0xffffff, 0.3)), p = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 6), new THREE.MeshBasicMaterial({ color: 0x141216 })); e.position.set(s * 0.058, 0.155, 0.128); p.position.z = 0.02; e.add(p); this.head.add(e); return e; });
    this.mouth = box(0.07, 0.014, 0.02, std(0x4d1a1f), 0, 0.045, 0.148, false); this.head.add(this.mouth);
    const seg = (r, l, m) => { const c = cap(r, l, m); g.add(c); return c; }; const bare = o.sleeves === false ? skin : shirt, shin = o.shorts ? skin : legs;
    this.arms = [-1, 1].map(s => ({ s, len: 0.29, u: seg(0.056 * w, 0.19, shirt), l: seg(0.046, 0.2, bare), end: this.hand(g, skin), at: V(s * 0.3, 0.75, 0), to: V(s * 0.3, 0.75, 0) }));
    this.legs = [-1, 1].map(s => { const f = new THREE.Group(); f.add(box(0.12, 0.09, 0.27, o.boots ? std(o.boots, 0.4) : M.black, 0, 0.045, 0.05)); g.add(f); return { s, len: 0.44, u: seg(0.082 * w, 0.3, legs), l: seg(0.058, 0.32, shin), end: f, at: V(s * 0.12, 0, 0), to: V(s * 0.12, 0, 0) }; });
    this.hip = 0.88; this.yaw = 0; this.phase = Math.random() * 6; this.lean = 0; this.twist = 0; this.pos = g.position;
  }
  hand(g, skin) { const h = new THREE.Mesh(new THREE.SphereGeometry(0.058, 10, 8), skin); h.castShadow = true; g.add(h); return h; }
  // Two-bone limbs: give a hand or foot a place to be and the elbow or knee sorts itself out.
  solve(L, from, to, pole) { const d = to.clone().sub(from); let n = d.length(); const max = L.len * 1.985; if (n > max) { d.multiplyScalar(max / n); n = max; } const dir = d.clone().normalize(); pole.addScaledVector(dir, -pole.dot(dir)).normalize(); const mid = from.clone().addScaledVector(dir, n / 2).addScaledVector(pole, Math.sqrt(Math.max(0, L.len ** 2 - n * n / 4))), end = from.clone().add(d); for (const [m, a, b] of [[L.u, from, mid], [L.l, mid, end]]) { const e = b.clone().sub(a); m.position.copy(a).addScaledVector(e, 0.5); m.quaternion.setFromUnitVectors(UP, e.normalize()); } L.end.position.copy(end); }
  pose(dt) {
    const b = this.body; b.position.y += (this.hip - b.position.y) * Math.min(1, dt * 14); b.rotation.x = this.lean; b.rotation.y = this.twist; this.root.rotation.y = this.yaw; b.updateMatrix(); const k = Math.min(1, dt * 22);
    for (const a of this.arms) { a.at.lerp(a.to, k); this.solve(a, V(a.s * 0.235 * (this.o.wide || 1), 0.52, 0).applyMatrix4(b.matrix), a.at, V(a.s * 0.7, -0.5, -0.6)); }
    for (const l of this.legs) { l.at.lerp(l.to, k); this.solve(l, V(l.s * 0.105, -0.03, 0).applyMatrix4(b.matrix), l.at.clone().add(V(0, 0.08, 0)), V(l.s * 0.25, 0, 1)); l.end.position.y -= 0.08; }
  }
  stand(t, bob = 0.02) { this.legs.forEach(l => l.to.set(l.s * 0.14, 0, l.s * 0.04)); this.hip = 0.86 + Math.sin(t) * bob; }
  walk(dt, speed, crouch) { this.phase += dt * (crouch ? 9 : 5.2 + speed * 1.6); const p = this.phase, r = Math.min(0.34, speed * 0.1); this.legs.forEach((l, i) => { const q = p + i * Math.PI; l.to.set(l.s * 0.11, Math.max(0, Math.sin(q)) * 0.17, Math.cos(q) * r); }); this.hip = (crouch ? 0.52 : 0.86) + Math.abs(Math.sin(p)) * 0.035; }
}

export class Roadie extends Person {
  constructor(scene) {
    super(scene, { shirt: 0x1d1c22, legs: 0x4a4a3a, skin: 0xd49a78, hair: 0x7a3f1f, shorts: true, sleeves: false, belly: true, wide: 1.18, scale: 1.02 }); const h = this.head, hr = this.mats.hair;
    const beard = new THREE.Mesh(new THREE.SphereGeometry(0.15, 16, 12), hr); beard.scale.set(0.98, 0.95, 0.8); beard.position.set(0, -0.01, 0.05); h.add(beard); const pony = cap(0.04, 0.2, hr); pony.position.set(0, 0.02, -0.17); pony.rotation.x = 0.2; h.add(pony); this.mouth.position.set(0, 0.052, 0.166);
    const beanie = new THREE.Mesh(new THREE.SphereGeometry(0.168, 18, 10, 0, 6.3, 0, 1.45), std(0xe8542a, 0.95)); beanie.position.y = 0.165; h.add(beanie, cyl(0.17, 0.17, 0.06, std(0xc8431f, 0.95), 0, 0.19, 0, 20)); const lampy = cyl(0.035, 0.035, 0.05, M.metal, 0, 0.21, 0.18, 10); lampy.rotation.x = Math.PI / 2; this.torch = glow(0xfff0c8, 0.32, 0.8); this.torch.position.set(0, 0.21, 0.22); h.add(lampy, this.torch);
    const crew = label('CREW', 0.3, 0.13, { bg: '', fg: '#f2ecdc' }); crew.position.set(0, 0.42, -0.2); crew.rotation.y = Math.PI; const c2 = label('NOBODY', 0.26, 0.09, { bg: '', fg: '#f2ecdc' }); c2.position.set(0, 0.42, 0.222); this.body.add(crew, c2); const tape = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.032, 8, 18), std(0xc9c9cf, 0.4)); tape.position.set(0.25, -0.02, 0.05); tape.rotation.y = 1.4; this.body.add(tape);
    this.case = flightCase(1); this.case.scale.setScalar(1.02); this.case.visible = false; scene.add(this.case); this.cased = 0; this.x = -8; this.z = 0.6; this.speed = 0;
  }
  update(dt, t, s) { // s: {speed, crouch, carry, reach, cased, plug, scared}
    const m = s.speed > 0.15; if (m) this.walk(dt, s.speed, s.crouch); else { this.stand(t * 2); this.hip = s.crouch ? 0.46 : this.hip; if (s.crouch) this.legs.forEach(l => l.to.set(l.s * 0.17, 0, 0.08)); }
    this.lean = s.crouch ? 0.55 : s.carry ? -0.12 : m ? 0.1 : 0.03; this.head.rotation.x = s.crouch ? -0.45 : 0; this.head.rotation.y = m ? 0 : Math.sin(t * 1.7) * 0.4 * (s.scared ? 1.6 : 1);
    const y = this.hip; this.arms.forEach((a, i) => { const sw = Math.cos(this.phase + (i ? 0 : Math.PI)) * 0.16; if (s.carry) a.to.set(a.s * 0.3, y - 0.05, 0.42); else if (s.reach) a.to.set(a.s * 0.12, y + 0.12 + Math.sin(t * 22 + i * 2) * 0.05, 0.47); else if (s.plug && i) a.to.set(0.24, y + 0.12, 0.34); else if (s.crouch) a.to.set(a.s * 0.26, y - 0.1, 0.3 + (m ? sw : 0)); else a.to.set(a.s * 0.34, y - 0.12, m ? sw : 0.05); });
    this.mouth.scale.y = s.scared ? 3 : 1; this.pos.set(this.x, 0, this.z); this.cased += ((s.cased ? 1 : 0) - this.cased) * Math.min(1, dt * 16); const on = this.cased > 0.05; this.case.visible = on; this.root.visible = this.cased < 0.7; this.case.position.set(this.x, (1 - this.cased) * 1.3 + (s.cased && m ? 0.05 : 0), this.z); this.case.rotation.y = this.yaw * 0; this.pose(dt);
  }
}

export function guitarMesh(c, bass) { const g = new THREE.Group(), m = std(c, 0.25); const b = new THREE.Mesh(new THREE.SphereGeometry(0.17, 18, 12), m); b.scale.set(1.1, 1, 0.24); const b2 = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 10), m); b2.scale.set(1.1, 1.15, 0.27); b2.position.x = 0.17; g.add(b, b2, box(bass ? 0.86 : 0.68, 0.045, 0.03, M.wood, bass ? 0.68 : 0.58, 0, 0.03), box(0.15, 0.085, 0.03, m, bass ? 1.16 : 0.97, 0.01, 0.03), box(0.1, 0.07, 0.015, M.chrome, 0.05, 0, 0.05)); if (!bass) { for (const s of [-1, 1]) { const h = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.22, 8), m); h.position.set(0.25, s * 0.15, 0); h.rotation.z = -Math.PI / 2 + s * 0.5; g.add(h); } } g.traverse(o => { o.castShadow = true; }); return g; }

// The contents of the case.
export function otherAxes() {
  const acc = new THREE.Group(), a = acc.a = box(0.13, 0.42, 0.24, M.red, -0.2, 0, 0), b = acc.b = box(0.13, 0.42, 0.24, M.red, 0.2, 0, 0), bel = acc.bel = new THREE.Group(); for (let i = 0; i < 7; i++) bel.add(box(0.032, i % 2 ? 0.36 : 0.4, i % 2 ? 0.2 : 0.23, i % 2 ? M.black : M.white, -0.13 + i * 0.043, 0, 0)); a.add(box(0.02, 0.36, 0.09, M.white, -0.07, 0, 0.09)); acc.add(a, b, bel); acc.position.set(0, 0.2, 0.3);
  const har = new THREE.Group(); har.add(box(0.2, 0.05, 0.06, M.chrome, 0, 0, 0)); har.position.set(0, 0.79, 0.21);
  const th = new THREE.Group(); th.add(box(0.5, 0.13, 0.26, M.wood, 0, 0.08, 0), cyl(0.012, 0.012, 0.6, M.chrome, 0.22, 0.42, 0, 8), cyl(0.02, 0.025, 0.95, M.metal, 0, -0.42, 0, 8)); const loop = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.012, 8, 20), M.chrome); loop.rotation.x = Math.PI / 2; loop.position.set(-0.34, 0.1, 0); th.add(loop); th.position.set(0, 0.04, 0.42);
  const kt = new THREE.Group(); kt.add(box(0.72, 0.17, 0.05, std(0xf2f0f5, 0.3), 0.02, 0, 0), box(0.6, 0.1, 0.02, M.black, 0.02, -0.02, 0.03), box(0.38, 0.06, 0.05, std(0xff4fa0, 0.3), 0.55, 0.02, 0)); for (let i = 0; i < 14; i++) kt.add(box(0.034, 0.09, 0.012, M.white, -0.25 + i * 0.041, -0.02, 0.042, false)); kt.position.set(-0.05, 0.12, 0.26); kt.rotation.z = 0.28;
  return { accordion: acc, harmonica: har, theremin: th, keytar: kt };
}
