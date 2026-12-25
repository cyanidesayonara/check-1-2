import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { BOUNDS, createShow, startGig, stepShow, WING_OBSTACLES } from '../src/sim/show.ts';
import { CAMERA_Z, followX, LOOK_SHARE, LOOK_Z } from '../src/view/framing.ts';

describe('the show camera', () => {
  it('keeps the roadie in the picture everywhere they can walk, on every shape of screen', () => {
    for (const aspect of [390 / 844, 768 / 1024, 4 / 3, 16 / 9, 844 / 390, 21 / 9]) {
      for (const fov of [37, 50]) {
        for (let x = BOUNDS.minX; x <= BOUNDS.maxX; x += 0.4) {
          for (const z of [BOUNDS.minZ, -1, BOUNDS.maxZ]) {
            const cam = new THREE.PerspectiveCamera(fov, aspect);
            const at = followX(x, z, fov, aspect);
            cam.position.set(at, 2.75, CAMERA_Z);
            cam.lookAt(at * LOOK_SHARE, 1.1, LOOK_Z);
            cam.updateMatrixWorld();
            expect(Math.abs(new THREE.Vector3(x, 1.2, z).project(cam).x)).toBeLessThan(0.95);
          }
        }
      }
    }
  });
});

describe('the wings', () => {
  it('have solid furniture nobody can get stuck in', () => {
    const s = createShow(51);
    startGig(s, 'show');
    for (const o of WING_OBSTACLES) {
      for (const [mx, mz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        s.setupT = 60;
        const [x, z] = [o.x - mx * 1.2, o.z - mz * 1.2];
        // Nobody walks in from outside the stage or from inside the next case.
        if (Math.abs(x) > BOUNDS.maxX || z < BOUNDS.minZ || z > BOUNDS.maxZ) continue;
        if (WING_OBSTACLES.some((b) => b !== o && Math.hypot(b.x - x, b.z - z) < b.r)) continue;
        [s.roadie.x, s.roadie.z] = [x, z];
        for (let i = 0; i < 90; i++) {
          stepShow(s, { moveX: mx, moveY: -mz, useDown: false, usePressed: false, crouchDown: false }, 1 / 60);
          expect(Math.hypot(s.roadie.x - o.x, s.roadie.z - o.z)).toBeGreaterThan(o.r - 0.12);
        }
      }
    }
  });
});
