// Three.js club renderer: close face-framing camera, stage lights, haze, crowd and particles.

import * as THREE from 'three';
import { KINDS, PLAYERS, STRIP_CAPACITY, type Cast, type PlayerKind } from '../sim/roster.ts';
import { CAMERA_Z, followX, LOOK_SHARE, LOOK_Z } from './framing.ts';
import type { RoadTalk } from '../sim/road.ts';
import { THROW_LANDS_S, trackHealth, type ShowState, type VenueId } from '../sim/show.ts';
import { animateBand, looksHealthy } from './animate.ts';
import { Air } from './air.ts';
import { Director, type Faces } from './director.ts';
import { Dread } from './dread.ts';
import { StageEffects } from './effects.ts';
import { Gaze } from './gaze.ts';
import { applyIntroCamera, sampleIntroVisuals, type IntroState, type IntroVisuals } from './intro.ts';
import { Lights } from './lights.ts';
import { Quality } from './quality.ts';
import { Rain } from './rain.ts';
import { Van } from './van.ts';
import type { PersonRig } from './rig.ts';
import { RoadieRig } from './roadie.ts';
import { buildClubStage, type BuiltStage } from './stage.ts';
import { buildReflections } from './surface.ts';
import { mountPlayer } from './wardrobe.ts';

// Set by eye against pictures of every venue: pale skin keeps its color in the brightest chorus.
const EXPOSURE = 1.12;
/** How much of the dread is there before the singer has turned. */
const DREAD_WARNS = 0.45;
/** The show camera moves in a little for a chorus, and more when the singer looks. */
const LEANS = { chorus: 0.05, look: 0.09 } as const;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

export class ClubView {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(38, 1, 0.1, 60);
  private readonly stage: BuiltStage;
  private readonly roadieRig: RoadieRig;
  private readonly effects: StageEffects;
  private readonly gaze: Gaze;
  private readonly dread: Dread;
  private readonly lights: Lights;
  private readonly air: Air;
  private readonly rain: Rain;
  private bandRigs: Record<PlayerKind, PersonRig>;
  private lastCastRef: Cast;
  private lastVenue: VenueId;
  private readonly camPos = new THREE.Vector3(0, 2.55, 9.2);
  private readonly camLook = new THREE.Vector3(0, 1.35, -0.85);
  private readonly targetPos = new THREE.Vector3();
  private readonly targetLook = new THREE.Vector3();
  private readonly projVec = new THREE.Vector3();
  private readonly endA = new THREE.Vector3();
  private readonly endB = new THREE.Vector3();
  private readonly quality = new Quality();
  private readonly director = new Director();
  /** How far the show camera has leaned in, as a share of its lens. */
  private lean = 0;
  private van: Van | null = null;
  private windSpeed = 0.7;
  private snapCamera = true;
  private readonly reducedMotion = window.matchMedia('(prefers-reduced-motion:reduce)').matches;

  constructor(canvas: HTMLCanvasElement, initialState: ShowState) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = EXPOSURE;
    buildReflections(this.renderer);

    this.stage = buildClubStage(this.scene);
    this.lastVenue = initialState.venue;
    this.stage.applyVenue(initialState.venue);
    this.roadieRig = new RoadieRig(this.scene);
    this.effects = new StageEffects(this.scene);
    this.gaze = new Gaze(this.scene);
    this.dread = new Dread(this.scene);
    this.lights = new Lights(this.stage);
    this.air = new Air(this.scene, this.reducedMotion);
    this.rain = new Rain(this.scene);
    this.lastCastRef = initialState.cast;
    this.bandRigs = Object.fromEntries(PLAYERS.map((k) => [k, mountPlayer(this.scene, k, initialState.cast)])) as Record<PlayerKind, PersonRig>;
    this.stage.paintLogos(initialState.cast.band);
    this.fitMic();

    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  private arriving: PlayerKind[] = [];

  /** The mic sits a little under the singer's mouth, whoever sings: the crowd came to see a face. */
  private fitMic(): void {
    this.stage.gearRigs.vocals.setHeight?.(this.bandRigs.vocals.mouthHeight - 0.15);
    // Taken now, so the first look does not wait for it.
    this.dread.shoot(this.renderer, this.bandRigs.vocals);
  }

  resize(): void {
    const mobile = window.innerWidth < 820;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobile ? 1.6 : 2) * this.quality.scale);
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);
  }

  /** Real seconds since the last frame, before any clamping. */
  noteFrame(dt: number): void {
    if (this.quality.note(dt)) this.resize();
  }

  /** True while the picture is a filmed one and there is nothing to steer. */
  get filming(): boolean { return this.director.filming; }

  snap(): void {
    this.snapCamera = true;
  }

  project(x: number, y: number, z: number): { x: number; y: number } {
    this.projVec.set(x, y, z).project(this.camera);
    return {
      x: ((this.projVec.x + 1) * 0.5) * window.innerWidth,
      y: ((1 - this.projVec.y) * 0.5) * window.innerHeight,
    };
  }

  pickMusicianAt(clientX: number, clientY: number, state: ShowState): PlayerKind | null {
    let best: PlayerKind | null = null;
    let bestDist = Math.max(58, window.innerHeight * 0.15);
    for (const k of PLAYERS) {
      if (!state.gear[k].has) continue;
      const m = state.band[k];
      const screen = this.project(m.x, (k === 'drums' ? 0.4 : 0) + 1.15, m.z);
      const d = Math.hypot(screen.x - clientX, (screen.y - clientY) * 0.65);
      if (d < bestDist) { bestDist = d; best = k; }
    }
    return best;
  }

  spawnSpark(x: number, y: number, z: number): void { this.effects.spawnSpark(x, y, z); }
  spawnPuff(x: number, y: number, z: number, color = 0xb8b4be, scale = 1): void { this.effects.spawnPuff(x, y, z, color, scale); }

  stats(): { calls: number; triangles: number } {
    const { calls, triangles } = this.renderer.info.render;
    return { calls, triangles };
  }

  render(state: ShowState, dt: number, meterOf: (k: PlayerKind) => number, intro?: IntroState): void {
    if (state.venue !== this.lastVenue) {
      this.lastVenue = state.venue;
      this.stage.applyVenue(state.venue);
    }
    this.syncCast(state, state.mode === 'show');

    const activeIntro = intro && intro.phase !== 'done' && state.mode === 'title' ? intro : undefined;
    const introVis = activeIntro ? sampleIntroVisuals(activeIntro, state.t) : undefined;
    const time = state.mode === 'show' ? state.songTime : state.t;
    const beat = ((time - state.song.phase) * state.song.bpm) / 60;
    const pulse = Math.exp(-(beat - Math.floor(beat)) * 4);

    this.syncGearAndCables(state, dt, pulse, introVis);
    this.lights.sync(state, dt, pulse, beat, meterOf, this.dread.power, introVis);
    if (introVis) this.roadieRig.sync(dt, state.t, introVis.roadiePose, !introVis.roadieVisible);
    else this.roadieRig.sync(dt, state.t, state.roadie, state.watch || state.mode === 'title' || state.mode === 'review', state.throwT > THROW_LANDS_S);
    animateBand(this.bandRigs, state, dt, beat, this.windSpeed);
    if (introVis && !introVis.bandVisible) for (const k of PLAYERS) this.bandRigs[k].root.visible = false;
    this.syncCrowd(state, beat, introVis);
    this.effects.sync(state.tomatoes, dt);
    this.air.sync(state, dt, this.lights.near, this.lights.other, this.lights.power);
    const showLive = state.mode === 'show' && !state.watch;
    this.gaze.sync(state, dt, showLive, this.camera.position.x, this.bandRigs.vocals);
    const watched = !showLive || state.blackout ? 0 : state.lookActiveT > 0 ? 1 : state.warnedLook ? DREAD_WARNS : 0;
    this.dread.sync(this.renderer, this.bandRigs.vocals, watched, state.t, dt, this.reducedMotion);
    this.rain.sync(state.t, state.rain);
    this.stage.fuses.sync(dt, state.darkT > 0, state.fuses);
    this.syncCamera(state, beat, dt, activeIntro);

    this.renderer.render(this.scene, this.camera);
  }

  /** A new band walks in one a frame, or the picture would stand still while they all dress. A show waits for nobody. */
  private syncCast(state: ShowState, all: boolean): void {
    if (state.cast !== this.lastCastRef) {
      this.lastCastRef = state.cast;
      this.stage.paintLogos(state.cast.band);
      this.snapCamera = true;
      this.arriving = PLAYERS.filter((k) => k !== 'other');
    }
    while (this.arriving.length) {
      const k = this.arriving.shift()!;
      this.bandRigs[k].dispose();
      this.bandRigs[k] = mountPlayer(this.scene, k, state.cast);
      if (k === 'vocals') this.fitMic();
      if (!all) break;
    }
  }

  /** The drive between two towns, with the same band in the van. */
  renderRoad(state: ShowState, talk: RoadTalk, t: number, dt: number): void {
    this.van ??= new Van(this.scene);
    this.camera.aspect = window.innerWidth / Math.max(1, window.innerHeight);
    this.syncCast(state, true);
    this.van.render(this.renderer, this.camera, this.scene, this.bandRigs, this.roadieRig, state.cast.band, talk, t, dt);
    this.snapCamera = true;
  }

  private syncGearAndCables(state: ShowState, dt: number, pulse: number, introVis?: IntroVisuals): void {
    for (const k of KINDS) {
      const g = state.gear[k];
      const rig = this.stage.gearRigs[k];
      const cable = this.stage.cables[k];
      rig.group.visible = g.has;
      if (!g.has) continue;

      const how = k === 'wind' ? null : trackHealth(state, k);
      const hideFaultLamp = !state.settings.desk && !state.watch && state.mode === 'show';
      const tripped = g.strip !== null && Boolean(state.strips[g.strip]?.tripped);
      const ledColor = g.strip === null
        ? 0x333333
        : hideFaultLamp && !tripped
          ? 0x3dff7a
          : how === 'cut' || tripped
            ? 0xff2a2a
            : how
              ? Math.floor(state.t * 8) % 2 === 0 ? 0xffb020 : 0x553300
              : 0x3dff7a;
      const introDarkGear = Boolean(introVis && !introVis.bandVisible);
      rig.ledMat.color.setHex(introDarkGear && k === 'vocals' ? 0x16141a : ledColor);
      rig.halo.material.color.setHex(ledColor);
      rig.halo.material.opacity = introDarkGear || ledColor === 0x333333 ? 0 : 0.7;

      rig.tape.visible = g.taped;
      const rattle = g.diagnosed && (how === 'crackle' || how === 'dull')
        ? Math.sin(state.t * (how === 'crackle' ? 42 : 24)) * (0.045 + g.fixHits * 0.025)
        : 0;
      rig.group.rotation.z = rattle;
      if (k === 'vocals' && rig.stand) {
        rig.stand.rotation.x = introVis ? introVis.micTilt : g.micTilt;
      }
      if (k === 'other' && rig.lid) {
        const targetRot = state.band.other.there || state.mode === 'title' ? -1.9 : 0;
        rig.lid.rotation.x += (targetRot - rig.lid.rotation.x) * Math.min(1, dt * 5);
      }
      if (k === 'wind' && rig.blades) {
        const windOn = state.mode === 'title' ? (introVis && !introVis.bandVisible ? 0 : 0.75) : g.strip !== null && !tripped ? 1 : 0;
        this.windSpeed += (windOn - this.windSpeed) * Math.min(1, dt * 1.8);
        rig.blades.rotation.z += dt * this.windSpeed * 26;
      }

      this.endA.set(g.x, k === 'vocals' ? 0.06 : 0.16, g.z - (k === 'vocals' || k === 'wind' ? 0.1 : 0.3));
      if (g.strip !== null) {
        const st = state.strips[g.strip]!;
        this.endB.set(st.x - 0.4 + KINDS.indexOf(k) * 0.13, 0.24, st.z);
        cable.setEndpoints(this.endA, this.endB, false);
      } else if (state.roadie.carryingPlug === k) {
        cable.setEndpoints(this.endA, this.roadieRig.grip(this.endB), true, state.roadie.yaw);
      } else {
        this.endB.set(g.px, 0.07, g.pz);
        cable.setEndpoints(this.endA, this.endB, false);
      }
    }

    state.strips.forEach((s, idx) => {
      const rig = this.stage.stripRigs[idx];
      if (!rig) return;
      const col = s.tripped ? 0x330000 : s.load > STRIP_CAPACITY && Math.floor(state.t * 6) % 2 === 0 ? 0xff2a2a : 0xff7a2a;
      rig.lampMat.color.setHex(col);
      rig.halo.material.opacity = s.tripped || Boolean(introVis && !introVis.bandVisible) ? 0 : 0.6;
    });

    const drumsOk = looksHealthy(state, 'drums');
    this.stage.cymbals.forEach((cym, idx) => {
      cym.rotation.z = state.mode === 'show' && drumsOk ? Math.sin(state.t * 19 + idx) * 0.09 * pulse : 0;
    });
  }

  private syncCrowd(state: ShowState, beat: number, introVis?: IntroVisuals): void {
    const empty = state.mode === 'setup' || Boolean(introVis && !introVis.bandVisible);
    const energy = state.mode === 'show' ? (state.ego / 100) * (1 - state.booLevel * 0.75) : 0.74;
    this.stage.crowd.sync(!empty, state.t, beat, energy, state.booLevel);
  }

  private readonly faces: Faces = (k) => {
    const { x, y, z } = this.bandRigs[k].root.position;
    return [x, y + this.bandRigs[k].mouthHeight, z];
  };

  private syncCamera(state: ShowState, beat: number, dt: number, intro?: IntroState): void {
    const aspect = window.innerWidth / Math.max(1, window.innerHeight);
    const wide = aspect > 1.05;
    const drift = this.reducedMotion ? 0 : Math.sin(state.t * 0.16);

    if (intro) {
      this.targetPos.set(wide ? -2.0 + drift * 0.45 : drift * 0.35, wide ? 2.15 : 2.25, wide ? 7.9 : 9.4);
      this.targetLook.set(wide ? -1.35 : 0, wide ? 1.38 : 2.1, -1.3);
      this.camera.fov = applyIntroCamera(intro, state.t, wide, this.camPos, this.camLook, this.targetPos, this.targetLook, this.faces, this.reducedMotion);
      this.camera.position.copy(this.camPos);
      this.camera.aspect = aspect;
      this.camera.updateProjectionMatrix();
      this.camera.lookAt(this.camLook);
      return;
    }

    // Whoever asked for less motion keeps the one steady picture.
    const lens = this.reducedMotion ? null : this.director.sync(state, beat, dt, this.faces, wide, this.targetPos, this.targetLook);
    if (this.director.cut && !this.reducedMotion) this.snapCamera = true;
    if (lens !== null) {
      this.camera.fov = lens;
    } else if (state.watch) {
      const orbit = this.reducedMotion ? 0 : state.songTime * 0.12;
      this.camera.fov = wide ? 41 : 54;
      this.targetPos.set(Math.sin(orbit) * 2.4, 2.35 + Math.sin(orbit * 0.7) * 0.25, wide ? 9.65 : 11.4);
      this.targetLook.set(Math.sin(orbit) * 0.7, 1.15, -0.9);
    } else if (state.mode === 'title' || state.mode === 'review') {
      this.camera.fov = wide ? 41 : 56;
      this.targetPos.set(wide ? -2.0 + drift * 0.45 : drift * 0.35, wide ? 2.15 : 2.25, wide ? 7.9 : 9.4);
      this.targetLook.set(wide ? -1.35 : 0, wide ? 1.38 : 2.1, -1.3);
    } else {
      // Close club-pit camera: faces read clearly on stage, foreground crowd fills the bottom edge.
      this.lean += ((this.reducedMotion ? 0 : Math.max(state.bigSection ? LEANS.chorus : 0, this.dread.power * LEANS.look)) - this.lean) * Math.min(1, dt * 1.6);
      this.camera.fov = clamp(2 * Math.atan(0.49 / Math.max(0.65, aspect)) * 57.2958, 37, 50) * (1 - this.lean);
      const x = followX(state.roadie.x, state.roadie.z, this.camera.fov, aspect);
      this.targetPos.set(x, 2.75, CAMERA_Z);
      this.targetLook.set(x * LOOK_SHARE, wide ? 1.12 : 1.04, LOOK_Z);
    }

    const blend = this.snapCamera ? 1 : 1 - Math.exp(-dt * 5.0);
    this.snapCamera = false;
    this.camPos.lerp(this.targetPos, blend);
    this.camLook.lerp(this.targetLook, blend);
    this.camera.position.copy(this.camPos);
    if (state.shake > 0 && !this.reducedMotion) {
      this.camera.position.x += Math.sin(state.t * 83) * state.shake * 0.08;
      this.camera.position.y += Math.sin(state.t * 71) * state.shake * 0.08;
    }
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
    this.camera.lookAt(this.camLook);
  }
}
