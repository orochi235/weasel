import { describe, it, expect } from 'vitest';
import {
  createCamera,
  cameraEye,
  cameraFrame,
  cameraLogDepth,
  cameraView,
  cameraViewProjection,
  orbitBy,
  dollyBy,
  clampCamera,
  dollyToward,
  panBy,
  MAX_PITCH,
  type Camera3d,
} from './camera';
import { normalize, sub, transformPoint4, type Vec3 } from '@weasel-js/geom/3d';
import { viewProjectionOf } from '../projection/project';
import { rayThroughScreenPoint } from '../projection/screen';

const RECT = { x: 0, y: 0, width: 800, height: 600 };

function expectVecClose(a: Vec3, b: Vec3, digits = 6) {
  for (const axis of ['x', 'y', 'z'] as const) expect(a[axis]).toBeCloseTo(b[axis], digits);
}

describe('cameraEye', () => {
  it('sits down +z at yaw zero', () => {
    const cam = createCamera({ distance: 5 });
    expectVecClose(cameraEye(cam), { x: 0, y: 0, z: 5 });
  });

  it('swings to +x at a quarter turn of yaw', () => {
    const cam = createCamera({ distance: 5, yaw: Math.PI / 2 });
    expectVecClose(cameraEye(cam), { x: 5, y: 0, z: 0 }, 5);
  });

  it('rises with pitch', () => {
    const cam = createCamera({ distance: 5, pitch: Math.PI / 6 });
    const eye = cameraEye(cam);
    expect(eye.y).toBeCloseTo(2.5, 5);
    expect(eye.z).toBeCloseTo(5 * Math.cos(Math.PI / 6), 5);
  });

  it('orbits around the target, not the origin', () => {
    const cam = createCamera({ distance: 5, target: { x: 10, y: 0, z: 0 } });
    expectVecClose(cameraEye(cam), { x: 10, y: 0, z: 5 });
  });
});

describe('orbitBy', () => {
  it('adds to yaw and pitch', () => {
    const cam = orbitBy(createCamera({}), 0.5, 0.25);
    expect(cam.yaw).toBeCloseTo(0.5, 6);
    expect(cam.pitch).toBeCloseTo(0.25, 6);
  });

  it('clamps pitch short of the poles in both directions', () => {
    expect(orbitBy(createCamera({}), 0, 10).pitch).toBeCloseTo(MAX_PITCH, 6);
    expect(orbitBy(createCamera({}), 0, -10).pitch).toBeCloseTo(-MAX_PITCH, 6);
    expect(MAX_PITCH).toBeLessThan(Math.PI / 2);
  });

  it('stops the eye short of the up axis at full pitch', () => {
    const eye = cameraEye(orbitBy(createCamera({ distance: 5 }), 0, 10));
    expect(Math.hypot(eye.x, eye.z)).toBeCloseTo(5 * Math.cos(MAX_PITCH), 9);
  });

  it('does not move the target or the distance', () => {
    const before = createCamera({ distance: 7, target: { x: 1, y: 2, z: 3 } });
    const after = orbitBy(before, 1, 0.2);
    expect(after.distance).toBe(7);
    expect(after.target).toEqual({ x: 1, y: 2, z: 3 });
  });
});

describe('orbit and dolly limits', () => {
  it('leave alone the field the gesture does not move', () => {
    expect(orbitBy(createCamera({ distance: 800 }), 0.1, 0.1).distance).toBe(800);
    expect(dollyBy(createCamera({ pitch: 0.8 }), 0.9, { maxPitch: 0.5 }).pitch).toBe(0.8);
  });
});

describe('dollyBy', () => {
  it('scales the distance', () => {
    expect(dollyBy(createCamera({ distance: 10 }), 2).distance).toBeCloseTo(20, 6);
    expect(dollyBy(createCamera({ distance: 10 }), 0.5).distance).toBeCloseTo(5, 6);
  });

  it('clamps to a usable range rather than letting the camera reach the target', () => {
    expect(dollyBy(createCamera({ distance: 10 }), 0.0001).distance).toBe(0.5);
    expect(dollyBy(createCamera({ distance: 10 }), 10000).distance).toBe(500);
  });
});

describe('limits', () => {
  it('hold dolly to a caller range, for scenes in other units', () => {
    const limits = { minDistance: 0.01, maxDistance: 1e5 };
    expect(dollyBy(createCamera({ distance: 10 }), 1e-4, limits).distance).toBeCloseTo(0.01, 9);
    expect(dollyBy(createCamera({ distance: 10 }), 1e3, limits).distance).toBeCloseTo(1e4, 6);
  });

  it('hold pitch to a caller range, but never past the poles', () => {
    expect(orbitBy(createCamera({}), 0, 1, { minPitch: 0, maxPitch: 0.5 }).pitch).toBe(0.5);
    expect(orbitBy(createCamera({}), 0, -1, { minPitch: 0, maxPitch: 0.5 }).pitch).toBe(0);
    expect(orbitBy(createCamera({}), 0, 10, { maxPitch: 10 }).pitch).toBeCloseTo(MAX_PITCH, 9);
  });

  it('clampCamera returns a camera already inside them unchanged', () => {
    const cam = createCamera({ distance: 3 });
    expect(clampCamera(cam)).toBe(cam);
    expect(clampCamera(cam, { minDistance: 5 }).distance).toBe(5);
  });
});

describe('panBy', () => {
  // Where the old target lands on screen after the pan, in a pane of RECT's size.
  function targetOnScreen(before: Camera3d, after: Camera3d): { x: number; y: number } {
    const vp = cameraViewProjection(after, RECT.width / RECT.height);
    const [x, y, , w] = transformPoint4(vp, before.target);
    return { x: ((x / w + 1) / 2) * RECT.width, y: ((1 - y / w) / 2) * RECT.height };
  }

  it('moves the point at the old target with the pointer', () => {
    const cam = createCamera({ distance: 8, yaw: 0.9, pitch: 0.5, target: { x: 1, y: 2, z: 3 } });
    const p = targetOnScreen(cam, panBy(cam, 40, -25, RECT.height));
    expect(p.x).toBeCloseTo(400 + 40, 3);
    expect(p.y).toBeCloseTo(300 - 25, 3);
  });

  it('keeps the angles and the distance', () => {
    const moved = panBy(createCamera({ distance: 8, yaw: 0.9, pitch: 0.5 }), 40, 25, RECT.height);
    expect([moved.yaw, moved.pitch, moved.distance]).toEqual([0.9, 0.5, 8]);
  });
});

describe('dollyToward', () => {
  const PANE = { width: RECT.width, height: RECT.height };
  function onScreen(camera: Camera3d, p: Vec3): { x: number; y: number } {
    const [x, y, , w] = transformPoint4(cameraViewProjection(camera, PANE.width / PANE.height), p);
    return { x: ((x / w + 1) / 2) * PANE.width, y: ((1 - y / w) / 2) * PANE.height };
  }

  it('keeps the point under the pointer where it is, as a 2D wheel zoom does', () => {
    const cam = createCamera({ distance: 10, yaw: 0.7, pitch: 0.4, target: { x: 1, y: 0, z: -2 } });
    const at = { x: 620, y: 180 };
    // The point in the target's plane under `at`: the target, slid there.
    const under = panBy(cam, -(at.x - 400), -(at.y - 300), PANE.height).target;
    expect(onScreen(cam, under).x).toBeCloseTo(at.x, 6);
    const near = dollyToward(cam, 0.5, at, PANE);
    expect(near.distance).toBeCloseTo(5, 9);
    const p = onScreen(near, under);
    expect(p.x).toBeCloseTo(at.x, 6);
    expect(p.y).toBeCloseTo(at.y, 6);
  });

  it('is dollyBy at the middle of the pane, and moves no further than the limits let it', () => {
    const cam = createCamera({ distance: 10, yaw: 0.7, pitch: 0.4 });
    expect(dollyToward(cam, 0.5, { x: 400, y: 300 }, PANE)).toEqual(dollyBy(cam, 0.5));
    const held = dollyToward(cam, 0.5, { x: 700, y: 100 }, PANE, { minDistance: 10 });
    expect(held).toEqual(cam);
  });

  it('keeps the target of a camera sitting on it, and dollies it out to its limit', () => {
    const cam = createCamera({ distance: 0, target: { x: 1, y: 2, z: 3 } });
    const out = dollyToward(cam, 2, { x: 700, y: 100 }, PANE);
    expect(out.target).toEqual(cam.target);
    expect(out.distance).toBe(0.5);
  });
});

describe('cameraViewProjection', () => {
  it('aims the center-screen ray from the eye at the target', () => {
    const cam: Camera3d = createCamera({ distance: 5, yaw: 0.7, pitch: 0.4, target: { x: 1, y: 0, z: -2 } });
    const eye = cameraEye(cam);
    const vp = cameraViewProjection(cam, RECT.width / RECT.height);
    const ray = rayThroughScreenPoint({ x: 400, y: 300 }, RECT, vp)!;
    expectVecClose(normalize(ray.direction), normalize(sub(cam.target, eye)), 4);
  });
});

describe('a camera looking straight down', () => {
  it('casts a ray through the middle of its pane, down onto its target', () => {
    const cam = createCamera({ distance: 5, pitch: Math.PI / 2 });
    const ray = rayThroughScreenPoint({ x: 400, y: 300 }, RECT, cameraViewProjection(cam, RECT.width / RECT.height));
    expectVecClose(normalize(ray!.direction), { x: 0, y: -1, z: 0 }, 9);
  });
});

describe('cameraFrame', () => {
  const R = 6.4e6;
  const cam = createCamera({ distance: 10, yaw: 0.3, pitch: 0.2, target: { x: R, y: 0.5 * R, z: -R } });
  const aspect = RECT.width / RECT.height;
  const clip = (m: Parameters<typeof transformPoint4>[0], p: Vec3) => transformPoint4(m, p);

  it('takes a point less the eye where cameraViewProjection takes the point', () => {
    const frame = cameraFrame(cam, aspect);
    expect(frame.origin).toEqual(cameraEye(cam));
    const p = { x: R + 1, y: 0.5 * R - 2, z: -R + 3 };
    const want = clip(cameraViewProjection(cam, aspect), p);
    const got = clip(frame.viewProjection, sub(p, frame.origin));
    // The absolute matrix carries 1e7-sized terms, so it agrees only to its own rounding.
    for (let i = 0; i < 4; i++) expect(got[i]).toBeCloseTo(want[i], 5);
  });

  it('holds no translation relative to the eye, only the projection’s depth term', () => {
    const m = cameraFrame(cam, aspect).viewProjection;
    expect([m[12], m[13], m[15]]).toEqual([0, 0, 0]);
    expect(Math.abs(m[14])).toBeLessThan(1);
  });

  it('faces the way its yaw says when close to a target far from the world’s origin', () => {
    // Added to the target, the eye's offset rounds to a different heading.
    const near = createCamera({ distance: 0.5, yaw: Math.PI / 6, target: { x: 1e15, y: 0, z: 1e15 } });
    const ray = rayThroughScreenPoint({ x: 400, y: 300 }, RECT, cameraFrame(near, aspect).viewProjection);
    expectVecClose(normalize(ray!.direction), { x: -Math.sin(Math.PI / 6), y: 0, z: -Math.cos(Math.PI / 6) }, 9);
  });

  it('turns every matrix the same way, at any distance from the world’s origin and at the poles', () => {
    const turnOf = (m: readonly number[]) => [0, 1, 2, 4, 5, 6, 8, 9, 10].map((i) => m[i]);
    for (const pitch of [0, Math.PI / 2]) {
      const near = createCamera({ distance: 0.5, yaw: Math.PI / 6, pitch });
      const far = { ...near, target: { x: 1e15, y: 0, z: 1e15 } };
      expect(turnOf(cameraView(far))).toEqual(turnOf(cameraView(near)));
      const relative = turnOf(cameraFrame(far, aspect).viewProjection);
      expect(turnOf(cameraViewProjection(far, aspect))).toEqual(relative);
    }
  });

  it('is cameraViewProjection relative to the world’s origin', () => {
    expect(cameraFrame(cam, aspect, undefined, { x: 0, y: 0, z: 0 }).viewProjection)
      .toEqual(cameraViewProjection(cam, aspect));
  });

  it('carries log depth only for a log camera, with the knee at the mean of near and far', () => {
    expect(cameraFrame(cam, aspect).logDepth).toBeNull();
    expect(createCamera({}).depth).toBe('standard');
    const log = { ...cam, depth: 'log' as const, near: 0.1, far: 1e7 };
    expect(cameraLogDepth(log)).toEqual({ knee: 1000, far: 1e7 });
    expect(cameraFrame(log, aspect).logDepth).toEqual(cameraLogDepth(log));
  });

  it('is what a pane under a pixel tall projects through', () => {
    const pane = { camera: cam, width: 100, height: 0.5 };
    expect(viewProjectionOf(pane)).toEqual(cameraViewProjection(cam, pane.width / pane.height));
  });
});

it('takes an infinite or zero dolly to its distance limit', () => {
  const camera = createCamera({});
  for (const [factor, distance] of [[Infinity, 500], [0, 0.5]] as const) {
    expect(dollyBy(camera, factor).distance).toBe(distance);
    expect(dollyToward(camera, factor, { x: 450, y: 350 }, RECT).distance).toBe(distance);
  }
});
