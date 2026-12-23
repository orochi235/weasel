import { describe, expect, it } from 'vitest';
import { dot, normalize, type Vec3 } from '@weasel-js/geom/3d';
import { createCamera } from './camera';
import { groundAxes } from './ground';
import { aabbOfPose, pose3 } from './pose3';
import { viewProjectionOf } from './project';
import { projectAabbToScreen } from './screen';
import { draggedOnLevel, poseFromBounds, remappedPose } from './screenPose';
import type { Viewport3d } from './project';

describe('draggedOnLevel', () => {
  it('keeps the height along a tilted up, moving the whole way across its level plane', () => {
    const up: Vec3 = normalize({ x: 0, y: 1, z: 1 });
    const vp: Viewport3d = { camera: createCamera({ distance: 12, pitch: 0.5, yaw: 0.3 }), width: 800, height: 600, up };
    const pose = pose3({ x: 0.5, y: 1, z: -0.5 });
    const box = { x: 380, y: 280, width: 40, height: 40 };
    const moved = draggedOnLevel(vp, box, pose, { x: 60, y: -45 }, up, groundAxes(up).up);
    expect(moved.position).not.toEqual(pose.position);
    expect(dot(up, moved.position)).toBeCloseTo(dot(up, pose.position), 9);
  });

  it('stops where the camera stops drawing its plane when dragged over the horizon, not back where it began', () => {
    const up: Vec3 = { x: 0, y: 1, z: 0 };
    const vp: Viewport3d = { camera: createCamera({ distance: 12, pitch: 0.15, yaw: 0, far: 100 }), width: 800, height: 600 };
    const pose = pose3({ x: 0, y: 0, z: 0 });
    const box = projectAabbToScreen(aabbOfPose(pose), viewProjectionOf(vp), { x: 0, y: 0, width: 800, height: 600 })!;
    const over = draggedOnLevel(vp, box, pose, { x: 0, y: -400 }, up, 'y');
    const further = draggedOnLevel(vp, box, pose, { x: 0, y: -2000 }, up, 'y');
    expect(over.position.z).toBeLessThan(-50);
    expect(further.position.z).toBeCloseTo(over.position.z, 1);
    expect(over.position.y).toBe(0);
  });

  it('keeps the height exactly along an axis up', () => {
    const up: Vec3 = { x: 0, y: 1, z: 0 };
    const vp: Viewport3d = { camera: createCamera({ distance: 12, pitch: 0.5, yaw: 0.3 }), width: 800, height: 600 };
    const pose = pose3({ x: 0.5, y: 0.3, z: -0.5 });
    const box = { x: 380, y: 280, width: 40, height: 40 };
    const moved = draggedOnLevel(vp, box, pose, { x: 60, y: -45 }, up, 'y');
    expect(moved.position.y).toBe(0.3);
  });
});

describe('remappedPose', () => {
  it('scales by the one extent a rectangle with no width names', () => {
    const vp: Viewport3d = { camera: createCamera({ distance: 12, pitch: 0.5, yaw: 0.3 }), width: 800, height: 600 };
    const pose = pose3({ x: 0, y: 0, z: 0 }, { x: 1, y: 2, z: 3 });
    const box = { x: 400, y: 280, width: 0, height: 40 };
    const out = remappedPose(vp, aabbOfPose(pose), box, pose, box, { ...box, height: 80 });
    expect(out.scale).toEqual({ x: 2, y: 4, z: 6 });
  });
});

describe('remappedPose about the box', () => {
  it('lands a primitive whose box is off its origin on the rectangle it is resized to', () => {
    const vp: Viewport3d = { camera: createCamera({ distance: 12, pitch: 0.5, yaw: 0.3 }), width: 800, height: 600 };
    const base = { min: { x: -0.5, y: 0, z: -0.5 }, max: { x: 0.5, y: 2, z: 0.5 } };
    const pose = pose3({ x: 0.5, y: 0, z: -0.5 });
    const screenOf = (p: typeof pose) => projectAabbToScreen(aabbOfPose(p, base), viewProjectionOf(vp), { x: 0, y: 0, width: 800, height: 600 })!;
    const src = screenOf(pose);
    const dst = { x: src.x - src.width / 2, y: src.y - src.height / 2, width: src.width * 2, height: src.height * 2 };
    const out = screenOf(remappedPose(vp, aabbOfPose(pose, base), src, pose, src, dst));
    expect(Math.abs(out.x + out.width / 2 - (dst.x + dst.width / 2))).toBeLessThan(5);
    expect(Math.abs(out.y + out.height / 2 - (dst.y + dst.height / 2))).toBeLessThan(5);
  });
});

describe('poseFromBounds', () => {
  it('builds a box whose outline is the rectangle under a three-quarter view', () => {
    const vp: Viewport3d = { camera: createCamera({ distance: 12, pitch: 0.6, yaw: 0.8 }), width: 800, height: 600 };
    const rect = { x: 0, y: 0, width: 800, height: 600 };
    for (const bounds of [{ x: 350, y: 250, width: 100, height: 100 }, { x: 360, y: 220, width: 80, height: 160 }]) {
      const pose = poseFromBounds(vp, bounds, pose3({ x: 0, y: 0.5, z: 0 }));
      const back = projectAabbToScreen(aabbOfPose(pose), viewProjectionOf(vp), rect)!;
      // Within the perspective a box's depth adds, not the half again an outline of a slab adds.
      expect(Math.abs(back.width / bounds.width - 1)).toBeLessThan(0.12);
      expect(Math.abs(back.height / bounds.height - 1)).toBeLessThan(0.12);
    }
  });

  it('covers a sliver of a rectangle under a view all but square to the axes, with finite extents', () => {
    const vp: Viewport3d = { camera: createCamera({ distance: 0.5, fov: 0.2, pitch: 5.5626846462707855e-297 }), width: 1491, height: 20 };
    const sliver = { x: 0.05000000000000007 * 1491, y: 1, width: (0.05000000000000008 - 0.05000000000000007) * 1491, height: 0.1770431698712676 };
    const { scale } = poseFromBounds(vp, sliver, pose3({ x: 0, y: 0, z: 0 }));
    const tall = poseFromBounds(vp, { ...sliver, width: 1 }, pose3({ x: 0, y: 0, z: 0 })).scale.y;
    expect(scale.y / tall).toBeCloseTo(1, 6);
    expect(scale.x).toBeLessThan(1e-12);
    expect(Number.isFinite(scale.z)).toBe(true);
  });

  it('fills the height of a rectangle with no width under a tilted view', () => {
    const vp: Viewport3d = { camera: createCamera({ distance: 1000, fov: 0.01, pitch: Math.PI / 6, far: 5000 }), width: 800, height: 600 };
    const line = { x: 400, y: 250, width: 0, height: 100 };
    const pose = poseFromBounds(vp, line, pose3({ x: 0, y: 0, z: 0 }));
    const back = projectAabbToScreen(aabbOfPose(pose), viewProjectionOf(vp), { x: 0, y: 0, width: 800, height: 600 })!;
    expect(back.width).toBeCloseTo(0, 9);
    expect(back.height / line.height).toBeCloseTo(1, 3);
  });
});
