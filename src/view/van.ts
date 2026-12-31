// The tour van at night: four people squeezed behind one window, a singer with a window of their own, OTHER at the wheel and the roadie on the roof.
// The van stands still and the world goes by. The people are the real band, borrowed from the stage.

import * as THREE from 'three';
import type { BandIdentity, PlayerKind } from '../sim/roster.ts';
import { ROAD_AT, type RoadTalk } from '../sim/road.ts';
import { bake } from './bake.ts';
import { box, cyl, DISPLAY_FONT, glowSprite, HAND_FONT, labelMesh, M, makeTexture, std } from './materials.ts';
import { breath } from './life.ts';
import type { PersonRig } from './rig.ts';
import { flightCaseMesh, type RoadieRig } from './roadie.ts';
import { FINE } from './surface.ts';

/** Meters a second the world goes by. */
const SPEED = 13;
const [FLOOR, BELT, ROOF, HALF] = [0.5, 1.3, 2.42, 0.98] as const;
/** Everybody is folded onto a seat. */
const SEAT_HIP = 0.56;
/** Where each head is, along the van, and how far they turn to look out. */
const SEATS: Record<PlayerKind, readonly [number, number, number]> = {
  piano: [-2.3, 0.3, 0.5], drums: [-1.78, -0.12, 0.35], bass: [-1.3, 0.34, 0.2], guitar: [-0.76, 0.02, 0.1], vocals: [0.55, 0.28, 0.35], other: [1.95, 0.22, 1.1],
};
/** Repeats of the scenery along the road, in meters. */
const LOOP = 48;

/** Shots: when each starts, from where to where, what it looks at, and its lens on a wide and an upright screen. */
const SHOTS = [
  { at: 0, from: [-4.6, 1.0, 6.6], to: [2.6, 1.7, 8.2], look: [0, 1.75, 0], lens: [40, 62] },
  { at: ROAD_AT[0], from: [1.5, 1.85, 3.3], to: [0.9, 1.85, 2.75], look: [0.5, 1.74, 0.2], lens: [32, 44] },
  { at: ROAD_AT[1], from: [-2.1, 1.9, 3.9], to: [-1.6, 1.86, 3.5], look: [-1.55, 1.74, 0], lens: [36, 52] },
  { at: ROAD_AT[2], from: [1.7, 3.2, 4.3], to: [0.2, 3.3, 5.0], look: [-0.2, 2.88, 0], lens: [36, 60] },
] as const;

const paint = std(0x2c8a86, 0.42);
const cream = std(0xe9dcbc, 0.5);

function body(): THREE.Group {
  const g = new THREE.Group();
  for (const z of [HALF, -HALF]) {
    g.add(
      box(5.3, BELT - FLOOR, 0.07, paint, -0.15, (BELT + FLOOR) / 2, z), box(5.34, 0.07, 0.1, cream, -0.15, BELT, z),
      box(5.1, 0.24, 0.07, cream, -0.25, ROOF - 0.12, z),
    );
    for (const x of [-2.78, -0.24, 1.32, 2.28]) g.add(box(0.13, ROOF - BELT, 0.08, cream, x, (ROOF + BELT) / 2, z));
    for (const x of [-1.75, 1.85]) {
      const [tire, hub] = [cyl(0.37, 0.37, 0.24, M.black, x, 0.37, z * 0.98, 24), cyl(0.17, 0.17, 0.26, M.metal, x, 0.37, z * 0.98, 18)];
      tire.rotation.x = hub.rotation.x = Math.PI / 2;
      g.add(tire, hub);
    }
  }
  g.add(
    box(5.1, 0.09, HALF * 2, cream, -0.25, ROOF, 0), box(5.3, 0.1, HALF * 2, M.black, -0.15, FLOOR, 0), box(0.08, ROOF - FLOOR, HALF * 2, paint, -2.8, (ROOF + FLOOR) / 2, 0),
    box(0.75, 0.6, HALF * 2 - 0.06, paint, 2.72, 0.8, 0), box(0.12, 0.16, HALF * 2, M.metal, 3.12, 0.56, 0), box(0.1, 0.14, HALF * 2, M.metal, -2.88, 0.56, 0),
    // The sill between the wheels, as low as a ball gown needs.
    box(2.7, 0.42, HALF * 2 - 0.02, std(0x1d5552, 0.6), 0.05, 0.31, 0),
    // Seats, seen dark behind everybody.
    box(2.3, 0.95, 0.1, std(0x4a2630, 0.95), -1.5, 1.2, -0.5), box(1.0, 1.05, 0.1, std(0x7d1f2e, 0.9), 0.5, 1.25, -0.42),
  );
  // A rail around the roof, and all that did not fit inside.
  for (const z of [HALF - 0.08, -HALF + 0.08]) g.add(box(4.5, 0.035, 0.035, M.metal, -0.4, ROOF + 0.2, z));
  for (const x of [-2.6, -1.15, 0.35, 1.8]) for (const z of [HALF - 0.08, -HALF + 0.08]) g.add(box(0.03, 0.2, 0.03, M.metal, x, ROOF + 0.1, z));
  g.add(box(0.8, 0.62, 0.5, std(0x2a2630, 0.9), -2.1, ROOF + 0.36, 0.1), box(0.7, 0.36, 0.46, std(0x8c4a2c, 0.8), 1.2, ROOF + 0.23, 0.05), box(0.5, 0.2, 0.36, std(0xd8a62c, 0.8), 1.15, ROOF + 0.51, 0.05));
  const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.022, 8, 24), M.black);
  wheel.position.set(2.32, 1.42, 0.24);
  wheel.rotation.set(0, Math.PI / 2, 0.35, 'YXZ');
  g.add(wheel);
  return bake(g);
}

const hills = (color: string, seed: number): THREE.CanvasTexture => {
  const t = makeTexture(1024, 128, (g, w, h) => {
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(0, h);
    // Whole waves only, so the end meets the beginning.
    for (let x = 0; x <= w; x += 4) { const a = (x / w) * Math.PI * 2; g.lineTo(x, h * (0.5 - 0.17 * Math.sin(a * 2 + seed) - 0.12 * Math.sin(a * 5 + seed * 3) - 0.04 * Math.sin(a * 17))); }
    g.lineTo(w, h);
    g.fill();
  });
  t.wrapS = THREE.RepeatWrapping;
  t.repeat.x = 1.6;
  return t;
};

/** Throws away a lettered board, its picture included. */
function empty(g: THREE.Group): void {
  for (const m of g.children) if (m instanceof THREE.Mesh && m.material instanceof THREE.Material && 'map' in m.material && m.material.map instanceof THREE.Texture) { m.material.map.dispose(); m.material.dispose(); m.geometry.dispose(); }
  g.clear();
}

export class Van {
  private readonly scene = new THREE.Scene();
  private readonly passing = new THREE.Group();
  private readonly far: readonly [THREE.CanvasTexture, number][];
  private readonly sign = new THREE.Group();
  private readonly pos = new THREE.Vector3();
  private readonly look = new THREE.Vector3();
  private signFor = '';
  private readonly name = new THREE.Group();
  private nameOf = '';

  /** lights are the lamps of the stage. The same number of the same kind here means no shader has to be built again. */
  constructor(stage: THREE.Scene) {
    const night = new THREE.Color(0x0e1230);
    this.scene.background = night;
    this.scene.fog = new THREE.Fog(night, 22, 60);
    this.light(stage);
    this.scene.add(body(), this.passing, this.sign, this.name);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(90, 40).rotateX(-Math.PI / 2), std(0x1b2433, 1));
    const road = new THREE.Mesh(new THREE.PlaneGeometry(90, 5.6).rotateX(-Math.PI / 2), std(0x23222b, 0.9));
    road.position.set(0, 0.01, 0.4);
    this.scene.add(ground, road);
    this.far = ([['#18204a', 1, -24, 7, 0.004], ['#111736', 4, -17, 4.6, 0.011]] as const).map(([color, seed, z, tall, rate]) => {
      const map = hills(color, seed);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(90, tall), new THREE.MeshBasicMaterial({ map, transparent: true, fog: false }));
      m.position.set(0, tall / 2 - 0.4, z);
      this.scene.add(m);
      return [map, rate] as [THREE.CanvasTexture, number];
    });
    const moon = glowSprite(0xfff1cf, 7, 0.5);
    moon.position.set(-9, 11, -30);
    const face = new THREE.Mesh(new THREE.CircleGeometry(1.1, 40), new THREE.MeshBasicMaterial({ color: 0xfff4da, fog: false }));
    face.position.set(-9, 11, -29.8);
    this.scene.add(moon, face);
    for (let x = -LOOP; x < LOOP; x += 4) this.passing.add(box(1.7, 0.012, 0.13, M.white, x, 0.02, 2.2, false));
    for (let x = -LOOP; x < LOOP; x += 16) this.passing.add(cyl(0.07, 0.1, 6, M.black, x, 3, -4.4, 8), box(0.08, 0.08, 1.4, M.black, x, 5.6, -4.4));
    for (let i = 0; i < 20; i++) {
      // Bushes in steps that never line up. The two halves are the same, so the loop does not show.
      const [x, r] = [((i % 10) * 0.618 * LOOP) % LOOP - (i < 10 ? LOOP : 0), 0.5 + ((i % 10) * 0.37) % 0.6];
      const bush = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 7), std(0x18291f, 1));
      bush.position.set(x, r * 0.35, -5.6 - ((i % 10) * 0.71) % 3);
      this.passing.add(bush);
    }
    bake(this.passing);
    for (const z of [-0.62, 0.62]) {
      const lamp = glowSprite(0xffe9b8, 1.1, 0.9);
      lamp.position.set(3.16, 0.88, z);
      const tail = glowSprite(0xff3020, 0.5, 0.8);
      tail.position.set(-2.92, 0.95, z);
      this.scene.add(lamp, tail);
    }
    const cases = flightCaseMesh(0.9);
    cases.position.set(-0.45, ROOF + 0.05, 0.28);
    this.scene.add(cases);
  }

  private light(stage: THREE.Scene): void {
    const [spots, points]: [THREE.SpotLight[], THREE.PointLight[]] = [[], []];
    stage.traverse((o) => {
      if (!(o instanceof THREE.Light)) return;
      const l = o.clone();
      if (l instanceof THREE.HemisphereLight) { l.color.setHex(0x8fa4e8); l.groundColor.setHex(0x3a2c30); l.intensity = 0.75; } else if (l instanceof THREE.DirectionalLight) { l.color.setHex(0xaebcff); l.intensity = 1.5; l.position.set(-6, 9, -7); } else l.intensity = 0;
      if (l instanceof THREE.SpotLight) { spots.push(l); this.scene.add(l.target); }
      if (l instanceof THREE.PointLight) points.push(l);
      this.scene.add(l);
    });
    const [key, front] = spots;
    // A car behind the camera, more or less, and the headlights on the road ahead.
    if (key) { key.color.setHex(0xffe2bd); key.intensity = 95; key.position.set(3.4, 4.6, 7.6); key.target.position.set(-0.4, 1.7, 0); key.angle = 0.5; key.shadow.mapSize.setScalar(FINE ? 2048 : 1024); }
    if (front) { front.color.setHex(0xffe9b8); front.intensity = 60; front.position.set(3.2, 0.9, 0.4); front.target.position.set(11, 0, 0.6); front.angle = 0.5; }
    [-1.5, 0.6].forEach((x, i) => { const p = points[i]; if (p) { p.color.setHex(0xffc982); p.intensity = 3.2; p.distance = 3; p.position.set(x, 2.15, 0.55); } });
  }

  /** The name of whoever is on tour, painted on by hand. */
  private setName(band: BandIdentity): void {
    if (this.nameOf === band.name) return;
    this.nameOf = band.name;
    empty(this.name);
    const m = labelMesh(band.name, 2.5, 0.5, { bg: '', fg: '#f2ecdc', font: band.hand ? HAND_FONT : DISPLAY_FONT });
    m.position.set(0.05, 0.92, HALF + 0.045);
    this.name.add(m);
  }

  private setSign(talk: RoadTalk): void {
    if (this.signFor === talk.sign) return;
    this.signFor = talk.sign;
    empty(this.sign);
    const board = labelMesh(`${talk.sign}  ${talk.km} km`, 2.5, 0.52, { bg: '#1f5f3c', fg: '#f2ecdc' });
    board.position.set(0, 2.0, 0.05);
    this.sign.add(box(2.6, 0.62, 0.05, M.white, 0, 2.0, 0), board, cyl(0.04, 0.04, 2, M.metal, -0.9, 1, 0, 8), cyl(0.04, 0.04, 2, M.metal, 0.9, 1, 0, 8));
    // It goes by too fast for a shadow, which only looks like a hole in the van.
    this.sign.traverse((o) => { o.castShadow = false; });
  }

  /** Draws the drive at this moment. Everybody is back on the stage when it returns. */
  render(renderer: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera, stage: THREE.Scene, band: Record<PlayerKind, PersonRig>, roadie: RoadieRig, name: BandIdentity, talk: RoadTalk, t: number, dt: number): void {
    const gone = t * SPEED;
    this.setSign(talk);
    this.setName(name);
    this.passing.position.x = -(gone % LOOP) + 8;
    this.sign.position.set(15 - gone, 0, 3.5);
    for (const [map, rate] of this.far) map.offset.x = (t * SPEED * rate) % 1;
    // Potholes: small ones all the time and a big one now and then.
    const bump = Math.sin(t * 23) * 0.006 + Math.max(0, Math.sin(t * 2.6)) ** 14 * 0.05;

    const shot = SHOTS.findLast((s) => t >= s.at) ?? SHOTS[0];
    const line = talk.lines[SHOTS.indexOf(shot) - 1];
    for (const [i, [k, rig]] of (Object.entries(band) as [PlayerKind, PersonRig][]).entries()) {
      const [x, z, yaw] = SEATS[k], talks = line?.who === k;
      rig.root.visible = true;
      rig.relax();
      rig.stand(t, 0);
      rig.hip = SEAT_HIP;
      rig.yaw = yaw;
      rig.twist = 0;
      rig.lean = breath(t, i) + 0.03;
      const listens = line && line.who !== 'roof' && !talks ? (SEATS[line.who][0] > x ? 0.35 : -0.35) : Math.sin(t * 0.8 + i * 2) * 0.25;
      rig.head.rotation.set(Math.sin(t * 23 + i) * 0.012 - bump, listens, Math.sin(t * 1.3 + i * 1.7) * 0.06);
      rig.arms.forEach((a) => a.to.set(a.s * 0.2, 0.72, k === 'other' ? 0.42 : 0.2));
      rig.say(talks && t < shot.at + 1.7 ? 0.15 + Math.abs(Math.sin(t * 9)) * 0.6 : 0);
      rig.feel(k === 'vocals' ? { smile: 0.3, up: talks ? 0.7 : 0.2 } : talks ? { frown: 0.3, up: 0.4 } : { down: 0.2, squint: 0.35 });
      if (rig.axe) rig.axe.visible = false;
      for (const a of Object.values(rig.otherAxes ?? {})) a.visible = false;
      rig.pose(dt);
      // The head belongs in the middle of the window, however tall they are.
      rig.root.position.set(x, 1.72 - rig.mouthHeight + bump * 1.6, z);
      this.scene.add(rig.root);
    }
    roadie.sync(dt, t, { x: 0.1, z: 0.25, yaw: 0.5, speed: 0, crouch: true, cased: false, holding: true, carryingPlug: null, scared: true }, false);
    roadie.root.position.y = ROOF + 0.05 + bump * 2.2;
    this.scene.add(roadie.root);

    const aspect = camera.aspect, u = Math.min(1, (t - shot.at) / 3), k = u * (2 - u);
    this.pos.fromArray(shot.from).lerp(new THREE.Vector3().fromArray(shot.to), k);
    camera.position.copy(this.pos);
    camera.fov = shot.lens[aspect > 1.05 ? 0 : 1];
    camera.updateProjectionMatrix();
    camera.lookAt(this.look.fromArray(shot.look));
    renderer.render(this.scene, camera);

    for (const rig of Object.values(band)) {
      if (rig.axe) rig.axe.visible = true;
      stage.add(rig.root);
    }
    stage.add(roadie.root);
  }
}
