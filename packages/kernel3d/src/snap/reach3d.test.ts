/**
 * A 3D reach takes in everywhere its gesture can carry a probe within reach on screen, under a perspective camera and
 * a parallel one alike, checked against projecting random points; and it stays near that, so it culls.
 */
import { describe, expect, it } from 'vitest';
import type { SnapProbeAt, SnapReach } from '@weasel-js/core';
import { add, cross, multiply, normalize, scale, type Mat4, type Vec3 } from '@weasel-js/geom/3d';
import { cameraView, createCamera, type Camera3d } from '../orbit/camera';
import { projectThrough, viewProjectionOf } from '../projection/project';
import { createSnapReach3d, type Lens3d } from './reach3d';

const PANE = { x: 0, y: 0, width: 800, height: 600 };
const PX = 8;

function perspectiveLens(camera: Camera3d): Lens3d {
  return { viewProjection: viewProjectionOf({ camera, ...PANE }), rect: PANE };
}

/** The same view with every ray parallel, `halfHeight` world units from the pane's middle to its top. */
function parallelLens(camera: Camera3d, halfHeight = 12): Lens3d {
  const { near, far } = camera;
  const halfWidth = halfHeight * (PANE.width / PANE.height);
  const project: Mat4 = [
    1 / halfWidth, 0, 0, 0,
    0, 1 / halfHeight, 0, 0,
    0, 0, -2 / (far - near), 0,
    0, 0, -(far + near) / (far - near), 1,
  ];
  return { viewProjection: multiply(project, cameraView(camera)), rect: PANE };
}

const LENSES = { perspective: perspectiveLens, parallel: (c: Camera3d) => parallelLens(c) };

const probeAt = (at: Vec3): SnapProbeAt<Vec3> => ({ id: 'p', at, role: 'pointer' });

function pixels(lens: Lens3d, a: Vec3, b: Vec3): number {
  const p = projectThrough(a, lens.viewProjection, lens.rect);
  const q = projectThrough(b, lens.viewProjection, lens.rect);
  return p && q ? Math.hypot(p.x - q.x, p.y - q.y) : NaN;
}

function inBounds(reach: SnapReach<Vec3>, probe: SnapProbeAt<Vec3>, v: Vec3): boolean {
  const { min, max } = reach.reachBounds(probe);
  return (['x', 'y', 'z'] as const).every((k) => v[k] >= min[k] && v[k] <= max[k]);
}

function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a * 1664525 + 1013904223) >>> 0;
    return a / 4294967296;
  };
}

const GROUND: readonly Vec3[] = [{ x: 1, y: 0, z: 0 }, { x: 0, y: 0, z: 1 }];
const LOW = createCamera({ distance: 30, pitch: 0.05 });

describe.each(Object.entries(LENSES))('createSnapReach3d under a %s camera', (_kind, lensOf) => {
  it('reaches a point farther along the view that draws within reach', () => {
    const lens = lensOf(LOW);
    const reach = createSnapReach3d(lens, GROUND, PX);
    const probe = probeAt({ x: 0.5, y: 0, z: 0.5 });
    for (const z of [2, 1.5, -0.5, -1.5]) {
      const target = { x: 0.5, y: 0, z };
      expect(pixels(lens, probe.at, target)).toBeLessThanOrEqual(PX);
      expect(reach.inReach(probe, target)).toBe(true);
      expect(inBounds(reach, probe, target)).toBe(true);
    }
  });

  it('leaves out a point as far off across the view, and one off the plane the gesture keeps to', () => {
    const reach = createSnapReach3d(lensOf(LOW), GROUND, PX);
    const probe = probeAt({ x: 0.5, y: 0, z: 0.5 });
    expect(reach.inReach(probe, { x: 1.5, y: 0, z: 0.5 })).toBe(false);
    expect(reach.inReach(probe, { x: 0.5, y: 0.1, z: 0.5 })).toBe(false);
  });

  it('reaches a box that straddles its edge, or that holds the probe, and an unbounded one', () => {
    const reach = createSnapReach3d(lensOf(LOW), GROUND, PX);
    const probe = probeAt({ x: 0.5, y: 0, z: 0.5 });
    expect(reach.inReach(probe, { min: { x: 0.52, y: -1, z: 0 }, max: { x: 9, y: 1, z: 1 } })).toBe(true);
    expect(reach.inReach(probe, { min: { x: -5, y: -5, z: -5 }, max: { x: 5, y: 5, z: 5 } })).toBe(true);
    expect(reach.inReach(probe, { min: { x: -Infinity, y: -0.1, z: -Infinity }, max: { x: Infinity, y: 0, z: Infinity } })).toBe(true);
    expect(reach.inReach(probe, { min: { x: 1.5, y: -1, z: 0 }, max: { x: 9, y: 1, z: 1 } })).toBe(false);
  });

  it('drops nothing a gesture could land within reach, over random cameras, planes and lines', () => {
    const r = rng(7);
    const span = (k: number) => (r() - 0.5) * 2 * k;
    const dir = () => normalize({ x: span(1), y: span(1), z: span(1) });
    let met = 0;
    let ended = 0;
    for (let i = 0; i < 1500; i++) {
      const camera = createCamera({
        target: { x: span(5), y: span(5), z: span(5) }, yaw: span(3), pitch: span(1.5), distance: 1 + r() * 60, fov: 0.3 + r(),
      });
      const lens = lensOf(camera);
      const u = i % 5 === 0 ? { x: 1, y: 0, z: 0 } : dir();
      const v = i % 5 === 0 ? { x: 0, y: 0, z: 1 } : normalize(cross(u, dir()));
      const dirs = i % 3 === 0 ? [u] : [u, v];
      const probe = probeAt({ x: span(10), y: span(10), z: span(10) });
      const reach = createSnapReach3d(lens, dirs, PX);
      if (Number.isFinite(reach.reachBounds(probe).min.x)) ended++;
      for (let k = 0; k < 40; k++) {
        const far = 10 ** (r() * 5 - 3);
        const target = dirs.reduce((p, d) => add(p, scale(d, span(far))), probe.at);
        if (!(pixels(lens, probe.at, target) <= PX)) continue;
        met++;
        expect(reach.inReach(probe, target)).toBe(true);
        expect(inBounds(reach, probe, target)).toBe(true);
      }
    }
    expect(met).toBeGreaterThan(2000);
    expect(ended).toBeGreaterThan(500);
  });

  it('bounds the reach no wider than the pixels it stands for', () => {
    const lens = lensOf(createCamera({ distance: 30, pitch: 0.6, yaw: 0.4 }));
    const probe = probeAt({ x: 1, y: 0, z: -2 });
    const { min, max } = createSnapReach3d(lens, GROUND, PX).reachBounds(probe);
    // Each side of the box touches the edge of reach somewhere: the least that does is 8 px off.
    for (const x of [min.x, max.x]) {
      let least = Infinity;
      for (let z = min.z; z <= max.z; z += (max.z - min.z) / 4000) least = Math.min(least, pixels(lens, probe.at, { x, y: 0, z }));
      expect(least).toBeCloseTo(PX, 2);
    }
  });

  it('stops at the near and far planes, however far it reaches on screen', () => {
    const camera = createCamera({ distance: 10, near: 1, far: 20 });
    for (const px of [PX, Infinity]) {
      const reach = createSnapReach3d(lensOf(camera), [{ x: 0, y: 0, z: 1 }, { x: 1, y: 0, z: 0 }], px);
      const probe = probeAt({ x: 0, y: 0, z: 0 });
      expect(reach.inReach(probe, { x: 0, y: 0, z: 8.9 })).toBe(true);
      expect(reach.inReach(probe, { x: 0, y: 0, z: 9.1 })).toBe(false);
      expect(reach.inReach(probe, { x: 0, y: 0, z: 11 })).toBe(false);
      expect(reach.inReach(probe, { x: 0, y: 0, z: -9.9 })).toBe(true);
      expect(reach.inReach(probe, { x: 0, y: 0, z: -10.1 })).toBe(false);
      const past = probeAt({ x: 0, y: 0, z: -10.1 });
      expect(reach.inReach(past, past.at)).toBe(false);
      // A long target the planes cut through still has a part to land on.
      expect(reach.inReach(probe, { min: { x: 0, y: 0, z: -500 }, max: { x: 0, y: 0, z: 500 } })).toBe(true);
    }
  });

  it('reaches nothing from a probe nearer than the near plane, and nothing behind the camera', () => {
    const camera = createCamera({ distance: 10, near: 1 });
    const reach = createSnapReach3d(lensOf(camera), GROUND, PX);
    const behind = probeAt({ x: 0, y: 0, z: 12 });
    expect(reach.inReach(behind, behind.at)).toBe(false);
    expect(reach.reachBounds(behind).min.x).toBeGreaterThan(reach.reachBounds(behind).max.x);
  });
});

describe('createSnapReach3d near the horizon', () => {
  it('has no end where the ground runs to the horizon within reach, and still culls across the view', () => {
    const lens = perspectiveLens(createCamera({ distance: 10, pitch: 0.02 }));
    const reach = createSnapReach3d(lens, GROUND, PX);
    const probe = probeAt({ x: 0, y: 0, z: -40 });
    expect(reach.reachBounds(probe).min.z).toBe(-Infinity);
    expect(reach.reachBounds(probe).min.y).toBeCloseTo(0, 4);
    expect(reach.inReach(probe, { x: 0, y: 0, z: -500 })).toBe(true);
    expect(reach.inReach(probe, { x: 60, y: 0, z: -500 })).toBe(false);
    // Behind the camera, on the same ground.
    expect(reach.inReach(probe, { x: 0, y: 0, z: 40 })).toBe(false);
  });

  it('answers for probes at different depths each on its own', () => {
    const reach = createSnapReach3d(perspectiveLens(LOW), GROUND, PX);
    const width = (z: number) => {
      const { min, max } = reach.reachBounds(probeAt({ x: 0, y: 0, z }));
      return max.x - min.x;
    };
    expect(width(-30)).toBeGreaterThan(width(0) * 1.9);
  });

  it('takes in everywhere under an unlimited reach', () => {
    const reach = createSnapReach3d(perspectiveLens(LOW), GROUND, Infinity);
    const probe = probeAt({ x: 0, y: 0, z: 0 });
    expect(reach.inReach(probe, { x: 900, y: 0, z: -900 })).toBe(true);
  });
});
