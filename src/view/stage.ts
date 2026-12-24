// The Damp Cellar stage, drum riser, wings, lights, haze and raked foreground crowd.

import * as THREE from 'three';
import { GEAR, KINDS, STRIPS, type BandIdentity, type GearKind } from '../sim/roster.ts';
import { BeamRig, buildGearRig, CableRig, type GearRig, type StripRig } from './gear.ts';
import {
  box, cyl, glowSprite, HAZE_TEX, labelMesh, M, makeTexture, paintBanner, paintDrumhead, std,
} from './materials.ts';
import { flightCaseMesh } from './person.ts';

export interface CrowdPerson {
  x: number;
  z: number;
  baseY: number;
  phase: number;
  armChance: number;
  scale: number;
}

export interface BuiltStage {
  paintLogos: (band: BandIdentity) => void;
  backdropMat: THREE.MeshBasicMaterial;
  cymbals: THREE.Mesh[];
  gearRigs: Record<GearKind, GearRig>;
  cables: Record<GearKind, CableRig>;
  stripRigs: StripRig[];
  crowd: CrowdPerson[];
  crowdBody: THREE.InstancedMesh;
  crowdHead: THREE.InstancedMesh;
  crowdArm: THREE.InstancedMesh;
  hemi: THREE.HemisphereLight;
  keyLight: THREE.SpotLight;
  wingLights: THREE.PointLight[];
  crowdRim: THREE.DirectionalLight;
  movers: { beam: BeamRig; light: THREE.SpotLight; x: number; z: number }[];
  pars: BeamRig[];
  haze: THREE.Sprite[];
}

export function buildClubStage(scene: THREE.Scene): BuiltStage {
  scene.background = new THREE.Color(0x09070c);
  scene.fog = new THREE.Fog(0x09070c, 15, 34);

  const plankTex = makeTexture(512, 512, (g) => {
    for (let i = 0; i < 8; i++) {
      const v = 38 + ((i * 37) % 16);
      g.fillStyle = `rgb(${v + 10},${v},${v - 4})`;
      g.fillRect(0, i * 64, 512, 63);
      g.fillStyle = 'rgba(0,0,0,0.68)';
      g.fillRect(0, i * 64 + 62, 512, 2);
      g.fillRect((i * 173) % 512, i * 64, 2, 64);
    }
  });
  plankTex.wrapS = THREE.RepeatWrapping;
  plankTex.wrapT = THREE.RepeatWrapping;
  plankTex.repeat.set(4, 2);

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(21.6, 8.0), new THREE.MeshStandardMaterial({ map: plankTex, roughness: 0.6 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, -0.9);
  floor.receiveShadow = true;
  scene.add(floor, box(21.6, 1.3, 0.32, M.black, 0, -0.66, 3.1));

  const pit = new THREE.Mesh(new THREE.PlaneGeometry(44, 18), std(0x110e15, 0.92));
  pit.rotation.x = -Math.PI / 2;
  pit.position.set(0, -1.25, 10);
  scene.add(pit);

  const brickTex = makeTexture(512, 256, (g) => {
    g.fillStyle = '#1b1619';
    g.fillRect(0, 0, 512, 256);
    for (let r = 0; r < 16; r++) {
      for (let c = -1; c < 11; c++) {
        const v = (r * 31 + c * 17) % 13;
        g.fillStyle = `rgb(${64 + v * 2},${40 + v},${39 + v})`;
        g.fillRect(c * 50 + (r % 2) * 25 + 1, r * 16 + 1, 47, 13);
      }
    }
  });
  brickTex.wrapS = THREE.RepeatWrapping;
  brickTex.wrapT = THREE.RepeatWrapping;
  brickTex.repeat.set(3, 2);
  const backWall = new THREE.Mesh(new THREE.PlaneGeometry(21.6, 8), new THREE.MeshStandardMaterial({ map: brickTex, roughness: 0.95 }));
  backWall.position.set(0, 4, -4.9);
  backWall.receiveShadow = true;
  scene.add(backWall);

  for (const s of [-1, 1]) {
    scene.add(box(0.3, 8, 8.3, std(0x362c31, 0.95), s * 10.9, 4, -0.9));
    for (const [z, depth] of [[-4, 1.2], [-1.35, 0.9]] as const) {
      scene.add(box(0.14, 6.6, depth, M.cloth, s * 6.25, 3.3, z));
    }
  }
  scene.add(box(21.6, 0.4, 0.4, M.black, 0, 7.1, 2.6));

  const bannerTex = makeTexture(1024, 420, () => {});
  const headTex = makeTexture(256, 256, () => {});
  const paintLogos = (band: BandIdentity) => {
    const bImg = bannerTex.image as HTMLCanvasElement;
    const hImg = headTex.image as HTMLCanvasElement;
    paintBanner(bImg.getContext('2d')!, bImg.width, bImg.height, band);
    paintDrumhead(hImg.getContext('2d')!, hImg.width, hImg.height, band);
    bannerTex.needsUpdate = true;
    headTex.needsUpdate = true;
  };
  const backdropMat = new THREE.MeshBasicMaterial({ map: bannerTex, color: 0x888888 });
  const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(9.2, 3.78), backdropMat);
  backdrop.position.set(0, 3.65, -4.75);
  scene.add(backdrop);

  const truss = new THREE.Group();
  for (const [y, z] of [[6.3, -2.2], [6.6, -2.2], [6.3, 1.65], [6.6, 1.65]] as const) {
    truss.add(box(12.2, 0.07, 0.07, M.metal, 0, y, z, false));
  }
  for (let i = 0; i < 24; i++) {
    for (const z of [-2.2, 1.65]) {
      const strut = box(0.04, 0.42, 0.04, M.metal, -5.75 + i * 0.5, 6.45, z, false);
      strut.rotation.z = i % 2 ? 0.9 : -0.9;
      truss.add(strut);
    }
  }
  scene.add(truss);

  scene.add(box(3.4, 0.4, 2.0, M.black, 0, 0.2, -3.7));
  const kit = new THREE.Group();
  kit.position.set(0, 0.4, -3.45);
  const shell = std(0xb01f3c, 0.3, { metalness: 0.3 });
  const kick = cyl(0.42, 0.42, 0.5, shell, 0, 0.44, 0.42, 22);
  kick.rotation.x = Math.PI / 2;
  const frontSkin = new THREE.Mesh(new THREE.CircleGeometry(0.4, 24), new THREE.MeshStandardMaterial({ map: headTex, roughness: 0.6 }));
  frontSkin.position.set(0, 0.44, 0.68);
  kit.add(
    kick, frontSkin,
    cyl(0.2, 0.2, 0.24, shell, -0.27, 0.98, 0.3),
    cyl(0.21, 0.21, 0.26, shell, 0.27, 0.98, 0.3),
    cyl(0.27, 0.27, 0.42, shell, 0.72, 0.45, 0),
    cyl(0.22, 0.22, 0.17, M.chrome, -0.6, 0.62, 0.02),
  );
  const cymbals = ([[-1.05, 0.95, 0.12, 0.27], [-0.72, 1.5, 0.42, 0.36], [0.92, 1.45, 0.38, 0.4]] as const).map(([x, y, z, r]) => {
    const cym = cyl(0.03, r, 0.035, M.brass, x, y, z, 20);
    cym.rotation.x = 0.16;
    kit.add(cym, cyl(0.018, 0.018, y, M.metal, x, y / 2, z, 6));
    return cym;
  });
  scene.add(kit);

  const catering = new THREE.Group();
  catering.position.set(9.0, 0, -3.1);
  const sSign = labelMesh('Crew sandwich (1)', 1.3, 0.24);
  sSign.position.set(0, 0.55, 0.42);
  catering.add(box(1.9, 0.06, 0.8, M.wood, 0, 0.85, 0), cyl(0.2, 0.2, 0.03, M.white, -0.25, 0.9, 0.05), box(0.22, 0.09, 0.16, std(0xd9b46c), -0.25, 0.95, 0.05), sSign);
  scene.add(catering);
  const dockSign = labelMesh('LOADING DOCK', 2.2, 0.34);
  dockSign.position.set(-8.5, 3.0, -4.8);
  scene.add(dockSign, box(2.1, 2.6, 0.06, std(0x504c58, 0.6, { metalness: 0.4 }), -8.5, 1.3, -4.82));
  for (const [x, z, sc, rot] of [[-9.9, -3.8, 0.8, 0.1], [-9.9, 2.0, 0.7, 0.3], [9.95, 1.3, 0.78, 0.2], [9.9, 0.3, 0.62, -0.1]] as const) {
    const fc = flightCaseMesh(sc);
    fc.position.set(x, 0, z);
    fc.rotation.y = rot;
    scene.add(fc);
  }

  const cableColors = [0x17161d, 0x201d2c, 0x131318, 0x3b1b1b, 0x16202e, 0x2c1e36, 0x6e1f1f] as const;
  const gearRigs = {} as Record<GearKind, GearRig>;
  const cables = {} as Record<GearKind, CableRig>;
  KINDS.forEach((k, idx) => {
    const spec = GEAR[k];
    const rig = buildGearRig(k);
    rig.group.position.set(spec.home[0], 0, spec.home[1]);
    rig.group.rotation.y = k === 'guitar' ? -0.22 : k === 'bass' ? 0.22 : 0;
    scene.add(rig.group);
    gearRigs[k] = rig;
    cables[k] = new CableRig(scene, cableColors[idx] ?? 0x17161d, idx * 1.7);
    for (const r of [0.75, -0.75]) {
      const cross = box(0.46, 0.012, 0.07, M.tape, spec.home[0], 0.008, spec.home[1], false);
      cross.rotation.y = r;
      scene.add(cross);
    }
  });

  const stripRigs: StripRig[] = STRIPS.map(([x, z]) => {
    const group = new THREE.Group();
    group.position.set(x, 0, z);
    group.add(box(1.1, 0.12, 0.26, M.white, 0, 0.07, 0));
    for (let i = 0; i < 6; i++) group.add(box(0.1, 0.02, 0.1, M.black, -0.36 + i * 0.145, 0.135, 0, false));
    const lampMat = new THREE.MeshBasicMaterial({ color: 0xff7a2a });
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.05, 0.14), lampMat);
    lamp.position.set(-0.48, 0.14, 0);
    const halo = glowSprite(0xff7a2a, 0.65, 0.6);
    halo.position.copy(lamp.position);
    const tag = labelMesh('BARGAIN VOLTS', 0.8, 0.14);
    tag.position.set(0.05, 0.07, 0.135);
    group.add(lamp, halo, tag);
    scene.add(group);
    return { group, lampMat, halo };
  });

  // Raked 6-row foreground crowd (156 fans) filling the bottom of the club frame.
  const ROWS = 6;
  const COLS = 26;
  const COUNT = ROWS * COLS;
  const crowdBody = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.28, 0.68, 4, 10), std(0xffffff, 0.92), COUNT);
  const crowdHead = new THREE.InstancedMesh(new THREE.SphereGeometry(0.185, 12, 10), std(0xffffff, 0.85), COUNT);
  const crowdArm = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.058, 0.56, 3, 6), std(0xffffff, 0.9), COUNT);
  const jacketPalette = [0x262030, 0x352635, 0x1f2b38, 0x3d2a24, 0x2a2f27, 0x47263a];
  const hairPalette = [0x1c161a, 0x3c271e, 0x5c3824, 0x292433, 0x73492a, 0x17151c];
  const colorTmp = new THREE.Color();
  const crowd: CrowdPerson[] = [];

  for (let i = 0; i < COUNT; i++) {
    const r = Math.floor(i / COLS);
    const c = i % COLS;
    const z = 3.55 + r * 0.68 + Math.sin(i * 3.1) * 0.11;
    const x = -10.2 + c * 0.81 + (r % 2) * 0.4 + Math.sin(i * 7.3) * 0.15;
    const rake = ((z - 3.55) / 3.8) * 0.92;
    const baseY = -0.58 + rake + Math.sin(i * 5.7) * 0.08;
    crowd.push({ x, z, baseY, phase: (i * 0.618) % 1, armChance: (i * 0.377) % 1, scale: 0.96 + ((i * 13) % 7) * 0.02 });
    crowdBody.setColorAt(i, colorTmp.setHex(jacketPalette[i % jacketPalette.length]!));
    crowdHead.setColorAt(i, colorTmp.setHex(hairPalette[(i * 3) % hairPalette.length]!));
    crowdArm.setColorAt(i, colorTmp.setHex(jacketPalette[(i + 2) % jacketPalette.length]!));
  }
  for (const inst of [crowdBody, crowdHead, crowdArm]) {
    inst.frustumCulled = false;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    scene.add(inst);
  }

  const hemi = new THREE.HemisphereLight(0xb9a8d8, 0x2a1e24, 0.52);
  const keyLight = new THREE.SpotLight(0xfff1d8, 320, 26, 0.52, 0.5, 1.05);
  keyLight.position.set(1.8, 8.2, 10.8);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.bias = -0.0015;
  scene.add(hemi, keyLight, keyLight.target);

  const crowdRim = new THREE.DirectionalLight(0xff8a64, 0.95);
  crowdRim.position.set(0, 5.5, -2.5);
  scene.add(crowdRim);

  const wingLights = [-1, 1].map((s) => {
    const pt = new THREE.PointLight(0x4f7dff, 13, 7.5, 1.5);
    pt.position.set(s * 8.5, 3.5, 0.4);
    const bulb = glowSprite(0x5a86ff, 0.68, 0.8);
    bulb.position.copy(pt.position);
    scene.add(pt, bulb);
    return pt;
  });

  const movers = ([[-3.6, -2.2], [0, 1.65], [3.6, -2.2]] as const).map(([x, z]) => {
    const beam = new BeamRig(scene, x, 6.18, z, 0xffffff, 1.35, true);
    const light = new THREE.SpotLight(0xffffff, 220, 22, 0.28, 0.48, 1.1);
    light.position.copy(beam.from);
    scene.add(light, light.target);
    return { beam, light, x: 0, z: 0 };
  });

  const pars = [-5, -3, -1, 1, 3, 5].map((x) => new BeamRig(scene, x, 6.18, -2.2, 0xff3a6a, 0.98, false));

  const haze = Array.from({ length: 10 }, (_, i) => {
    const cloud = glowSprite(0xffffff, 1, 0.045, HAZE_TEX);
    cloud.position.set(-8 + i * 1.8, 1.25 + (i % 3) * 0.85, -2.8 + (i % 3) * 1.6);
    cloud.scale.set(9.5, 3.9, 1);
    scene.add(cloud);
    return cloud;
  });

  return {
    paintLogos, backdropMat, cymbals, gearRigs, cables, stripRigs,
    crowd, crowdBody, crowdHead, crowdArm,
    hemi, keyLight, wingLights, crowdRim, movers, pars, haze,
  };
}
