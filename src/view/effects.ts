// Stage particles (sparks, dust puffs) and flying tomatoes rendered over the club stage.

import * as THREE from 'three';
import type { TomatoArc } from '../sim/types.ts';
import { glowSprite, SOFT_GLOW, std } from './materials.ts';

/** Meters across a fresh cloud of dust, and how bright it is next to its own color. */
const PUFF = 0.5;
const PUFF_DIM = 0.45;

interface PuffParticle { mesh: THREE.Sprite; life: number; vx: number; scale: number }
interface SparkParticle { sprite: THREE.Sprite; life: number; vel: THREE.Vector3 }

export class StageEffects {
  private readonly scene: THREE.Scene;
  private readonly puffs: PuffParticle[] = [];
  private readonly sparks: SparkParticle[];
  private readonly tomatoMeshes: THREE.Mesh[];

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.sparks = Array.from({ length: 12 }, () => {
      const sprite = glowSprite(0xffd27a, 0.17, 0);
      scene.add(sprite);
      return { sprite, life: 0, vel: new THREE.Vector3() };
    });
    this.tomatoMeshes = Array.from({ length: 5 }, () => {
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), std(0xd8321e, 0.38));
      mesh.visible = false;
      scene.add(mesh);
      return mesh;
    });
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

  spawnPuff(x: number, y: number, z: number, color = 0xb8b4be, scale = 1): void {
    // Unlit, so it is toned down, or dust would glow in a dark room.
    const mesh = new THREE.Sprite(new THREE.SpriteMaterial({ map: SOFT_GLOW, color, transparent: true, opacity: 0.5, depthWrite: false, rotation: this.puffs.length }));
    mesh.material.color.multiplyScalar(PUFF_DIM);
    mesh.position.set(x, y, z);
    mesh.scale.setScalar(scale * PUFF);
    this.scene.add(mesh);
    this.puffs.push({ mesh, life: 1, vx: ((this.puffs.length % 5) - 2) * 0.14, scale });
  }

  sync(tomatoes: readonly TomatoArc[], dt: number): void {
    for (let i = this.puffs.length - 1; i >= 0; i--) {
      const p = this.puffs[i]!;
      p.life -= dt * 0.72;
      p.mesh.position.y += dt * 0.9;
      p.mesh.position.x += p.vx * dt;
      p.mesh.scale.setScalar((2.5 - p.life * 1.5) * p.scale * PUFF);
      p.mesh.material.opacity = Math.max(0, p.life * 0.5);
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        p.mesh.material.dispose();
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
      const tom = tomatoes[idx];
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
}
