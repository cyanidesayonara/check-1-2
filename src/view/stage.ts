// The Damp Cellar stage, drum riser, wings, lights, haze and raked foreground crowd.

import * as THREE from 'three';
import { GEAR, KINDS, STRIPS, type BandIdentity, type GearKind } from '../sim/roster.ts';
import { CATERING, WING_CASES } from '../sim/types.ts';
import type { VenueId } from '../sim/venues.ts';
import { bake } from './bake.ts';
import { contactShadow } from './body.ts';
import { Crowd } from './crowd.ts';
import { BeamRig, buildGearRig, CableRig, type GearRig, type StripRig } from './gear.ts';
import { buildKit } from './kit.ts';
import {
  box, cyl, glowSprite, HAZE_TEX, labelMesh, M, makeTexture, paintBanner, paintDrumhead, SOFT_GLOW, std,
} from './materials.ts';
import { flightCaseMesh } from './roadie.ts';
import type { FuseBox } from './props.ts';
import { drawFolds, plankSurface } from './textures.ts';
import { buildVenueShells, VENUE_LOOKS } from './venues.ts';

export interface BuiltStage {
  applyVenue: (id: VenueId) => void;
  paintLogos: (band: BandIdentity) => void;
  backdropMat: THREE.MeshBasicMaterial;
  cymbals: THREE.Mesh[];
  gearRigs: Record<GearKind, GearRig>;
  cables: Record<GearKind, CableRig>;
  stripRigs: StripRig[];
  crowd: Crowd;
  hemi: THREE.HemisphereLight;
  keyLight: THREE.SpotLight;
  wingLights: THREE.PointLight[];
  crowdRim: THREE.DirectionalLight;
  movers: { beam: BeamRig; light: THREE.SpotLight; x: number; z: number }[];
  pars: BeamRig[];
  haze: THREE.Sprite[];
  fuses: FuseBox;
}

/** A floor monitor, facing the band. Low enough to see every foot behind it. */
function wedge(x: number): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, 0, 2.98);
  const cab = box(0.62, 0.24, 0.26, M.tolex, 0, 0.13, 0);
  cab.rotation.x = 0.42;
  const back = box(0.5, 0.05, 0.02, M.metal, 0, 0.13, 0.15, false);
  back.rotation.x = 0.42;
  g.add(cab, back);
  return g;
}

export function buildClubStage(scene: THREE.Scene): BuiltStage {
  const bgColor = new THREE.Color(VENUE_LOOKS.cellar.bg);
  const fog = new THREE.Fog(VENUE_LOOKS.cellar.bg, VENUE_LOOKS.cellar.fogNear, VENUE_LOOKS.cellar.fogFar);
  scene.background = bgColor;
  scene.fog = fog;

  const floorMat = new THREE.MeshStandardMaterial({ ...plankSurface(), bumpScale: 2.2, roughness: 0.52 });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(21.6, 8.0), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, -0.9);
  floor.receiveShadow = true;
  // The lip of the stage: a skirt, a worn metal edge and wedges beyond where anyone can walk.
  const lip = new THREE.Group();
  lip.add(box(21.6, 1.3, 0.32, M.black, 0, -0.66, 3.1), box(21.6, 0.045, 0.05, M.metal, 0, -0.01, 3.255, false));
  for (const x of [-4.6, -1.45, 1.05, 4.2]) lip.add(wedge(x));
  scene.add(floor, bake(lip));

  const pit = new THREE.Mesh(new THREE.PlaneGeometry(44, 18), std(0x110e15, 0.92));
  pit.rotation.x = -Math.PI / 2;
  pit.position.set(0, -1.25, 10);
  scene.add(pit);

  const { shells: venueShells, fuses } = buildVenueShells(scene);

  const bannerTex = makeTexture(1536, 630, () => {});
  const headTex = makeTexture(512, 512, () => {});
  const paintLogos = (band: BandIdentity) => {
    const bImg = bannerTex.image as HTMLCanvasElement;
    const hImg = headTex.image as HTMLCanvasElement;
    // Both painters think in their first sizes, 1024 by 420 and 256 square.
    const onCanvas = (img: HTMLCanvasElement, w: number, paint: (g: CanvasRenderingContext2D) => void) => {
      const g = img.getContext('2d')!;
      g.setTransform(img.width / w, 0, 0, img.width / w, 0, 0);
      paint(g);
    };
    onCanvas(bImg, 1024, (g) => { paintBanner(g, 1024, 420, band); drawFolds(g, 1024, 420, 9, 0.42); });
    onCanvas(hImg, 256, (g) => paintDrumhead(g, 256, 256, band));
    bannerTex.needsUpdate = true;
    headTex.needsUpdate = true;
  };
  const backdropMat = new THREE.MeshBasicMaterial({ map: bannerTex, color: 0x888888 });
  const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(9.2, 3.78), backdropMat);
  backdrop.position.set(0, 3.65, -4.75);
  const rail = cyl(0.035, 0.035, 9.7, M.metal, 0, 5.58, -4.72, 12);
  rail.rotation.z = Math.PI / 2;
  scene.add(backdrop, rail);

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
  scene.add(bake(truss));

  const riser = new THREE.Group();
  riser.add(box(3.4, 0.36, 2.0, M.black, 0, 0.18, -3.7), box(3.44, 0.05, 2.04, M.metal, 0, 0.36, -3.7), box(3.36, 0.03, 1.96, M.cloth, 0, 0.385, -3.7));
  scene.add(bake(riser), contactShadow(SOFT_GLOW, 4.6, 3.2, 0.8).translateY(-3.7));
  const { group: kit, cymbals } = buildKit(headTex);
  kit.position.set(0, 0.4, -3.45);
  scene.add(kit);

  const catering = new THREE.Group();
  catering.position.set(CATERING.x, 0, CATERING.z);
  for (const x of [-0.88, 0.88]) for (const z of [-0.33, 0.33]) catering.add(cyl(0.025, 0.025, 0.84, M.metal, x, 0.42, z, 8));
  const sSign = labelMesh('Crew sandwich (1)', 1.3, 0.24);
  sSign.position.set(0, 0.55, 0.42);
  catering.add(box(1.9, 0.06, 0.8, M.wood, 0, 0.85, 0), cyl(0.2, 0.2, 0.03, M.white, -0.25, 0.9, 0.05), box(0.22, 0.09, 0.16, std(0xd9b46c), -0.25, 0.95, 0.05), sSign);
  scene.add(bake(catering));
  const dockSign = labelMesh('LOADING DOCK', 2.2, 0.34);
  dockSign.position.set(-8.5, 3.0, -4.8);
  scene.add(dockSign, box(2.1, 2.6, 0.06, std(0x504c58, 0.6, { metalness: 0.4 }), -8.5, 1.3, -4.82));
  for (const { x, z, scale, turn } of WING_CASES) {
    const fc = flightCaseMesh(scale);
    fc.position.set(x, 0, z);
    fc.rotation.y = turn;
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
    scene.add(bake(group));
    return { group, lampMat, halo };
  });

  const crowd = new Crowd(scene);

  const hemi = new THREE.HemisphereLight(0xb9a8d8, 0x2a1e24, 0.52);
  const keyLight = new THREE.SpotLight(0xfff1d8, 120, 26, 0.52, 0.7, 1.05);
  keyLight.position.set(1.8, 8.2, 10.8);
  keyLight.castShadow = true;
  const shadowSize = window.innerWidth < 820 ? 1024 : 2048;
  keyLight.shadow.mapSize.set(shadowSize, shadowSize);
  keyLight.shadow.bias = -0.0008;
  keyLight.shadow.normalBias = 0.02;
  keyLight.shadow.radius = 3;
  keyLight.shadow.camera.near = 4;
  keyLight.shadow.camera.far = 22;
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

  const movers = ([[-3.6, -2.2], [0, 1.65], [3.6, -2.2], [-1.8, 1.65], [1.8, -2.2]] as const).map(([x, z]) => {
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

  const applyVenue = (id: VenueId) => {
    const look = VENUE_LOOKS[id];
    bgColor.setHex(look.bg);
    fog.color.setHex(look.bg);
    fog.near = look.fogNear;
    fog.far = look.fogFar;
    floorMat.color.setHex(look.floorTint);
    hemi.color.setHex(look.hemiSky);
    hemi.groundColor.setHex(look.hemiGround);
    for (const [k, grp] of Object.entries(venueShells) as [VenueId, THREE.Group][]) {
      grp.visible = k === id;
    }
  };

  return {
    applyVenue, paintLogos, backdropMat, cymbals, gearRigs, cables, stripRigs,
    crowd,
    hemi, keyLight, wingLights, crowdRim, movers, pars, haze, fuses,
  };
}
