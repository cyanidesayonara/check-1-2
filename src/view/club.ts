// Three.js club renderer: close face-framing camera, stage lights, haze, crowd and particles.

import * as THREE from 'three';
import { KINDS, PLAYERS, STRIP_CAPACITY, type Cast, type PlayerKind } from '../sim/roster.ts';
import { trackHealth, type ShowState, type VenueId } from '../sim/show.ts';
import { animateBand } from './animate.ts';
import { glowSprite, std } from './materials.ts';
import { RoadieRig, type PersonRig } from './person.ts';
import { buildClubStage, type BuiltStage } from './stage.ts';
import { VENUE_LOOKS } from './venues.ts';
import { mountBand } from './wardrobe.ts';

const SECTION_LOOK: Record<string, readonly [number, number, number]> = {
  Intro: [0x7a3cff, 0xff2f6e, 0.72], Verse: [0xff2f6e, 0x3a4dff, 0.62], Build: [0xffffff, 0xff2f6e, 0.82],
  Chorus: [0xffa01e, 0xff2f6e, 1.0], Solo: [0x2a7bff, 0x20d6d0, 0.88], Break: [0xff3322, 0xff5a2a, 0.72],
  End: [0xffa01e, 0xffffff, 1.0], Start: [0x7a3cff, 0x3a4dff, 0.65], 'Big bit': [0xffa01e, 0xff2f6e, 1.0], 'Quiet bit': [0x3a4dff, 0xff2f6e, 0.6],
};
const STEM_TINT: Record<PlayerKind, number> = {
  vocals: 0xffe2a8, drums: 0xff5a2a, bass: 0x3a5cff, guitar: 0xff2f6e, piano: 0x20d6d0, other: 0x9a4cff,
};
const WHITE = new THREE.Color(0xffffff);
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
interface PuffParticle { mesh: THREE.Mesh; life: number; vx: number }
interface SparkParticle { sprite: THREE.Sprite; life: number; vel: THREE.Vector3 }

export class ClubView {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(38, 1, 0.1, 60);
  private readonly stage: BuiltStage;
  private readonly roadieRig: RoadieRig;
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
  private readonly instMat = new THREE.Matrix4();
  private readonly instScale = new THREE.Vector3();
  private readonly instQuat = new THREE.Quaternion();
  private readonly instPos = new THREE.Vector3();
  private readonly puffs: PuffParticle[] = [];
  private readonly puffGeom = new THREE.SphereGeometry(0.13, 8, 6);
  private readonly sparks: SparkParticle[];
  private readonly tomatoMeshes: THREE.Mesh[];
  private readonly stemGlow: Record<PlayerKind, number> = { vocals: 0, drums: 0, bass: 0, guitar: 0, piano: 0, other: 0 };
  private windSpeed = 0.7;
  private snapCamera = true;
  private readonly reducedMotion = window.matchMedia('(prefers-reduced-motion:reduce)').matches;

  constructor(canvas: HTMLCanvasElement, initialState: ShowState) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;

    this.stage = buildClubStage(this.scene);
    this.lastVenue = initialState.venue;
    this.stage.applyVenue(initialState.venue);
    this.roadieRig = new RoadieRig(this.scene);
    this.lastCastRef = initialState.cast;
    this.bandRigs = mountBand(this.scene, {}, initialState.cast);
    this.stage.paintLogos(initialState.cast.band);

    this.sparks = Array.from({ length: 12 }, () => {
      const sprite = glowSprite(0xffd27a, 0.17, 0);
      this.scene.add(sprite);
      return { sprite, life: 0, vel: new THREE.Vector3() };
    });
    this.tomatoMeshes = Array.from({ length: 5 }, () => {
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), std(0xd8321e, 0.38));
      mesh.visible = false;
      this.scene.add(mesh);
      return mesh;
    });

    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  resize(): void {
    const mobile = window.innerWidth < 820;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobile ? 1.6 : 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);
  }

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

  spawnSpark(x: number, y: number, z: number): void {
    let count = 0;
    for (const s of this.sparks) {
      if (s.life > 0) continue;
      s.sprite.position.set(x, y, z);
      s.vel.set((((count * 73) % 10) / 10 - 0.5) * 3, 1.5 + ((count * 37) % 10) / 5, (((count * 19) % 10) / 10) * 1.8);
      s.life = 0.45;
      if (++count >= 4) break;
    }
  }

  spawnPuff(x: number, y: number, z: number, color = 0xb8b4be): void {
    const mesh = new THREE.Mesh(
      this.puffGeom,
      new THREE.MeshLambertMaterial({ color, transparent: true, opacity: 0.6, depthWrite: false }),
    );
    mesh.position.set(x, y, z);
    this.scene.add(mesh);
    this.puffs.push({ mesh, life: 1, vx: ((this.puffs.length % 5) - 2) * 0.14 });
  }

  stats(): { calls: number; triangles: number } {
    return { calls: this.renderer.info.render.calls, triangles: this.renderer.info.render.triangles };
  }

  render(state: ShowState, dt: number, meterOf: (k: PlayerKind) => number): void {
    if (state.venue !== this.lastVenue) {
      this.lastVenue = state.venue;
      this.stage.applyVenue(state.venue);
    }
    if (state.cast !== this.lastCastRef) {
      this.lastCastRef = state.cast;
      this.bandRigs = mountBand(this.scene, this.bandRigs, state.cast);
      this.stage.paintLogos(state.cast.band);
      this.snapCamera = true;
    }

    const time = state.mode === 'show' ? state.songTime : state.t;
    const beat = ((time - state.song.phase) * state.song.bpm) / 60;
    const pulse = Math.exp(-(beat - Math.floor(beat)) * 4);

    this.syncGearAndCables(state, dt, pulse);
    this.syncLightsAndHaze(state, dt, pulse, beat, meterOf);
    this.roadieRig.sync(dt, state.t, state.roadie, state.watch || state.mode === 'title' || state.mode === 'review');
    animateBand(this.bandRigs, state, dt, beat, this.windSpeed);
    this.syncCrowd(state, beat);
    this.syncParticlesAndTomatoes(state, dt);
    this.syncCamera(state, dt);

    this.renderer.render(this.scene, this.camera);
  }

  private syncGearAndCables(state: ShowState, dt: number, pulse: number): void {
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
      rig.ledMat.color.setHex(ledColor);
      rig.halo.material.color.setHex(ledColor);
      rig.halo.material.opacity = ledColor === 0x333333 ? 0 : 0.7;

      if (k === 'vocals' && rig.stand) {
        rig.stand.rotation.x = g.micTilt;
      }
      if (k === 'other' && rig.lid) {
        const targetRot = state.band.other.there || state.mode === 'title' ? -1.9 : 0;
        rig.lid.rotation.x += (targetRot - rig.lid.rotation.x) * Math.min(1, dt * 5);
      }
      if (k === 'wind' && rig.blades) {
        const windOn = state.mode === 'title' ? 0.75 : g.strip !== null && !tripped ? 1 : 0;
        this.windSpeed += (windOn - this.windSpeed) * Math.min(1, dt * 1.8);
        rig.blades.rotation.z += dt * this.windSpeed * 26;
      }

      this.endA.set(g.x, k === 'vocals' ? 0.06 : 0.16, g.z - (k === 'vocals' || k === 'wind' ? 0.1 : 0.3));
      if (g.strip !== null) {
        const st = state.strips[g.strip]!;
        this.endB.set(st.x - 0.4 + KINDS.indexOf(k) * 0.13, 0.24, st.z);
        cable.setEndpoints(this.endA, this.endB, false);
      } else if (state.roadie.carryingPlug === k) {
        this.endB.set(state.roadie.x + Math.sin(state.roadie.yaw) * 0.4, 0.85, state.roadie.z + Math.cos(state.roadie.yaw) * 0.4);
        cable.setEndpoints(this.endA, this.endB, true);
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
      rig.halo.material.opacity = s.tripped ? 0 : 0.6;
    });

    const drumsOk = trackHealth(state, 'drums') !== 'cut';
    this.stage.cymbals.forEach((cym, idx) => {
      cym.rotation.z = state.mode === 'show' && drumsOk ? Math.sin(state.t * 19 + idx) * 0.09 * pulse : 0;
    });
  }

  private syncLightsAndHaze(state: ShowState, dt: number, pulse: number, beat: number, meterOf: (k: PlayerKind) => number): void {
    const [sec1, sec2, powerBase] = SECTION_LOOK[state.section] ?? SECTION_LOOK.Verse!;
    const vLook = VENUE_LOOKS[state.venue];
    const c1 = state.section === 'Verse' && vLook.c1Override ? vLook.c1Override : sec1;
    const c2 = state.section === 'Verse' && vLook.c2Override ? vLook.c2Override : sec2;
    const dark = state.blackout ? 0.03 : 1;
    const power = (state.mode === 'doors' ? 0.38 : 1) * dark * powerBase;

    this.stage.hemi.intensity = state.mode === 'doors' ? 0.95 : state.venue === 'festival' ? 0.62 : 0.46;
    this.stage.backdropMat.color.setHex(c2).multiplyScalar((0.52 + pulse * 0.48) * dark + 0.04);
    this.stage.crowdRim.color.setHex(c1);
    this.stage.crowdRim.intensity = (0.7 + pulse * 0.55) * dark;
    for (const wl of this.stage.wingLights) wl.intensity = 15;

    const starKind: PlayerKind = state.section === 'Solo' && state.gear.guitar.has ? 'guitar' : state.gear.vocals.has ? 'vocals' : 'drums';
    const star = state.band[starKind];
    this.stage.keyLight.target.position.lerp(this.projVec.set(star.x, 1.15, star.z), Math.min(1, dt * 4.5));
    this.stage.keyLight.intensity = state.blackout ? 18 : 340;

    this.stage.movers.forEach((m, idx) => {
      const pool = state.pools[idx];
      if (!pool) {
        m.beam.aim(m.beam.from.x, 0, m.beam.from.z, 0);
        m.light.intensity = 0;
        return;
      }
      const k = Math.min(1, dt * 6);
      m.x += (pool.x - m.x) * k;
      m.z += (pool.z - m.z) * k;
      const col = idx % 2 === 1 ? c2 : c1;
      m.beam.aim(m.x, 0, m.z, power * 0.96, col);
      m.light.target.position.set(m.x, 0, m.z);
      m.light.color.setHex(col).lerp(WHITE, 0.42);
      m.light.intensity = 225 * power;
    });

    if (state.watch) {
      const ordered = PLAYERS.filter((k) => state.gear[k].has).sort((a, b) => state.band[a].hx - state.band[b].hx);
      for (const k of ordered) {
        const v = trackHealth(state, k) === 'cut' ? 0 : meterOf(k);
        this.stemGlow[k] = Math.max(v, this.stemGlow[k] * 0.86);
      }
      this.stage.pars.forEach((par, idx) => {
        const k = ordered[idx];
        if (!k) { par.aim(par.from.x, 0, -1.3, 0); return; }
        const m = state.band[k];
        par.aim(m.x, 0, m.z, Math.min(1, power * 1.8) * (0.06 + this.stemGlow[k] * 1.1), STEM_TINT[k]);
      });
    } else {
      this.stage.pars.forEach((par, idx) => {
        const lvl = state.bigSection ? 0.58 + pulse * 0.55 : state.section === 'Build' ? (Math.floor(beat) % 2 === idx % 2 ? pulse : 0.08) : 0.34 + pulse * 0.22;
        const aimX = par.from.x * (state.bigSection ? 1.12 + Math.sin(beat * 0.39 + idx) * 0.22 : 1);
        par.aim(aimX, 0, -1.25, power * lvl * 0.62, idx % 2 ? c1 : c2);
      });
    }

    this.stage.haze.forEach((cloud, idx) => {
      cloud.position.x = -8.5 + ((idx * 1.85 + state.t * 0.14) % 17);
      cloud.material.color.setHex(idx % 2 ? c1 : c2);
      cloud.material.opacity = 0.082 * power * (0.72 + pulse * 0.38) + 0.008;
    });
  }

  private syncCrowd(state: ShowState, beat: number): void {
    const energy = state.mode === 'show' ? (state.ego / 100) * (1 - state.booLevel * 0.75) : 0.74;
    const boo = state.booLevel;
    this.stage.crowd.forEach((c, idx) => {
      const bounce = Math.abs(Math.sin((beat + c.phase * 0.22) * Math.PI)) * (0.06 + 0.16 * energy);
      const y = c.baseY + bounce;
      this.instScale.setScalar(c.scale);
      this.instPos.set(c.x, y, c.z);
      this.stage.crowdBody.setMatrixAt(idx, this.instMat.compose(this.instPos, this.instQuat, this.instScale));

      const headShake = boo > 0 ? Math.sin(state.t * 9 + idx) * 0.05 * boo : Math.sin(beat * 0.5 + idx) * 0.025;
      this.instPos.set(c.x + headShake, y + 0.68 * c.scale, c.z);
      this.stage.crowdHead.setMatrixAt(idx, this.instMat.compose(this.instPos, this.instQuat, this.instScale));

      const armUp = c.armChance < (boo > 0 ? boo * 0.55 : Math.max(0.14, (energy - 0.3) * 0.85));
      const armWave = armUp ? Math.sin(state.t * (boo > 0 ? 13 : 7) + idx * 1.7) * 0.09 : 0;
      this.instPos.set(c.x + (idx % 2 ? 0.23 : -0.23), armUp ? y + 0.86 * c.scale + armWave : y - 0.1, c.z);
      this.stage.crowdArm.setMatrixAt(idx, this.instMat.compose(this.instPos, this.instQuat, this.instScale));
    });
    this.stage.crowdBody.instanceMatrix.needsUpdate = true;
    this.stage.crowdHead.instanceMatrix.needsUpdate = true;
    this.stage.crowdArm.instanceMatrix.needsUpdate = true;
  }

  private syncParticlesAndTomatoes(state: ShowState, dt: number): void {
    for (let i = this.puffs.length - 1; i >= 0; i--) {
      const p = this.puffs[i]!;
      p.life -= dt * 0.72;
      p.mesh.position.y += dt * 0.9;
      p.mesh.position.x += p.vx * dt;
      p.mesh.scale.setScalar(2.5 - p.life * 1.5);
      (p.mesh.material as THREE.MeshLambertMaterial).opacity = Math.max(0, p.life * 0.5);
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        (p.mesh.material as THREE.Material).dispose();
        this.puffs.splice(i, 1);
      }
    }
    for (const s of this.sparks) {
      if (s.life <= 0) continue;
      s.life -= dt;
      s.vel.y -= 9 * dt;
      s.sprite.position.addScaledVector(s.vel, dt);
      s.sprite.material.opacity = Math.max(0, s.life * 2.2);
    }
    this.tomatoMeshes.forEach((mesh, idx) => {
      const tom = state.tomatoes[idx];
      if (!tom) { mesh.visible = false; return; }
      mesh.visible = true;
      if (tom.k < 1) {
        mesh.position.set(
          tom.ax + (tom.bx - tom.ax) * tom.k,
          0.45 + (tom.by - 0.45) * tom.k + Math.sin(tom.k * Math.PI) * 2.0,
          tom.az + (tom.bz - tom.az) * tom.k,
        );
        mesh.scale.setScalar(1);
      } else {
        const slide = tom.k - 1;
        mesh.position.set(tom.bx, tom.by - slide * 1.05, tom.bz);
        mesh.scale.set(1.75, Math.max(0.2, 1.75 - slide), 0.4);
      }
    });
  }

  private syncCamera(state: ShowState, dt: number): void {
    const aspect = window.innerWidth / Math.max(1, window.innerHeight);
    const wide = aspect > 1.05;
    const drift = this.reducedMotion ? 0 : Math.sin(state.t * 0.16);

    if (state.watch) {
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
      this.camera.fov = clamp(2 * Math.atan(0.49 / Math.max(0.65, aspect)) * 57.2958, 37, 50);
      const panLimit = Math.max(1.8, 7.6 - aspect * 1.9);
      const followX = clamp(state.roadie.x * 0.74, -panLimit, panLimit);
      this.targetPos.set(followX, 2.75, 9.75);
      this.targetLook.set(followX * 0.82, wide ? 1.12 : 1.04, -0.8);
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
