import { describe, expect, it } from 'vitest';
import { dot, normalize, type Aabb, type Vec3 } from '@weasel-js/geom/3d';
import { cameraBasis, createCamera } from '../orbit/camera';
import { groundAxes } from '../world/ground';
import { aabbOfPose, pose3, type Pose3 } from './pose3';
import { rectOf, viewProjectionOf } from './project';
import { projectAabbToScreen, type ScreenRect } from './screen';
import { draggedOnLevel, heldInReach, inReach, poseFromBounds, remappedPose } from './screenPose';
import type { Viewport3d } from './project';

const screenOf = (vp: Viewport3d, box: Aabb): ScreenRect => projectAabbToScreen(box, viewProjectionOf(vp), rectOf(vp))!;

describe('draggedOnLevel', () => {
  it('casts from the visible level section of an off-center box', () => {
    const vp = { camera: createCamera({ distance: 0.75, near: 1, far: 10 }), width: 800, height: 600 };
    const up = { x: 0, y: 1, z: 0 };
    const pose = pose3(up);
    const box = { min: { x: -0.5, y: -1, z: -0.5 }, max: { x: 0.5, y: 1, z: 0.5 } };
    const moved = draggedOnLevel(vp, box, pose, { x: 40, y: 0 }, up, 'y');
    expect(moved.position.x).toBeGreaterThan(0);
    expect(moved.position.y).toBe(1);
  });

  it('keeps the height along a tilted up, moving the whole way across its level plane', () => {
    const up: Vec3 = normalize({ x: 0, y: 1, z: 1 });
    const vp: Viewport3d = { camera: createCamera({ distance: 12, pitch: 0.5, yaw: 0.3 }), width: 800, height: 600, up };
    const pose = pose3({ x: 0.5, y: 1, z: -0.5 });
    const moved = draggedOnLevel(vp, aabbOfPose(pose), pose, { x: 60, y: -45 }, up, groundAxes(up).up);
    expect(moved.position).not.toEqual(pose.position);
    expect(dot(up, moved.position)).toBeCloseTo(dot(up, pose.position), 9);
  });

  it('stops where the camera stops drawing its plane when dragged over the horizon, not back where it began', () => {
    const up: Vec3 = { x: 0, y: 1, z: 0 };
    const vp: Viewport3d = { camera: createCamera({ distance: 12, pitch: 0.15, yaw: 0, far: 100 }), width: 800, height: 600 };
    const pose = pose3({ x: 0, y: 0, z: 0 });
    const over = draggedOnLevel(vp, aabbOfPose(pose), pose, { x: 0, y: -400 }, up, 'y');
    const further = draggedOnLevel(vp, aabbOfPose(pose), pose, { x: 0, y: -2000 }, up, 'y');
    expect(over.position.z).toBeLessThan(-50);
    expect(further.position.z).toBeCloseTo(over.position.z, 1);
    expect(over.position.y).toBe(0);
  });

  it('keeps the height exactly along an axis up', () => {
    const up: Vec3 = { x: 0, y: 1, z: 0 };
    const vp: Viewport3d = { camera: createCamera({ distance: 12, pitch: 0.5, yaw: 0.3 }), width: 800, height: 600 };
    const pose = pose3({ x: 0.5, y: 0.3, z: -0.5 });
    const moved = draggedOnLevel(vp, aabbOfPose(pose), pose, { x: 60, y: -45 }, up, 'y');
    expect(moved.position.y).toBe(0.3);
  });
});

describe('remappedPose', () => {
  it('scales by the one extent a rectangle with no width names', () => {
    const vp: Viewport3d = { camera: createCamera({ distance: 12, pitch: 0.5, yaw: 0.3 }), width: 800, height: 600 };
    const pose = pose3({ x: 0, y: 0, z: 0 }, { x: 1, y: 2, z: 3 });
    const src = screenOf(vp, aabbOfPose(pose));
    const line = { ...src, x: src.x + src.width / 2, width: 0 };
    const out = screenOf(vp, aabbOfPose(remappedPose(vp, aabbOfPose, pose, line, { ...line, height: src.height * 2 })));
    expect(out.height / src.height).toBeCloseTo(2, 6);
  });
});

describe('remappedPose about the box', () => {
  const tall = { min: { x: -0.5, y: 0, z: -0.5 }, max: { x: 0.5, y: 2, z: 0.5 } };
  const boxOf = (p: Pose3) => aabbOfPose(p, tall);

  it('lands a primitive whose box is off its origin on the rectangle it is resized to', () => {
    const vp: Viewport3d = { camera: createCamera({ distance: 12, pitch: 0.5, yaw: 0.3 }), width: 800, height: 600 };
    const pose = pose3({ x: 0.5, y: 0, z: -0.5 });
    const src = screenOf(vp, boxOf(pose));
    const dst = { x: src.x - src.width / 2, y: src.y - src.height / 2, width: src.width * 2, height: src.height * 2 };
    const got = remappedPose(vp, boxOf, pose, src, dst);
    const out = screenOf(vp, boxOf(got));
    expect(out.x + out.width / 2).toBeCloseTo(dst.x + dst.width / 2, 3);
    expect(out.y + out.height / 2).toBeCloseTo(dst.y + dst.height / 2, 3);
    expect(out.width * out.height).toBeCloseTo(dst.width * dst.height, 0);
    const { forward } = cameraBasis(vp.camera);
    expect(dot(forward, got.position)).toBeCloseTo(dot(forward, pose.position), 12);
  });

  it('moves the drawn box as far as the rectangle moves, and doubles it when that doubles', () => {
    const vp: Viewport3d = { camera: createCamera({ distance: 5 }), width: 800, height: 600 };
    const cube = pose3({ x: 0, y: 0, z: 0 }, { x: 2, y: 2, z: 2 });
    const src = screenOf(vp, aabbOfPose(cube));
    const moved = remappedPose(vp, aabbOfPose, cube, src, { ...src, x: src.x + 40 });
    expect(moved.scale).toBe(cube.scale);
    const at = screenOf(vp, aabbOfPose(moved));
    expect(at.x + at.width / 2 - 400).toBeCloseTo(40, 3);
    const dst = { x: src.x - src.width / 2, y: src.y - src.height / 2, width: src.width * 2, height: src.height * 2 };
    const got = screenOf(vp, aabbOfPose(remappedPose(vp, aabbOfPose, cube, src, dst)));
    for (const side of ['x', 'y', 'width', 'height'] as const) expect(got[side]).toBeCloseTo(dst[side], 3);
  });
});

describe('poseFromBounds', () => {
  it('fills a horizontal line at a world axis vanishing point', () => {
    const vp = { camera: createCamera({ distance: 12, yaw: Math.PI / 6, pitch: Math.PI / 6 }), width: 800, height: 600 };
    const { up, forward } = cameraBasis(vp.camera);
    const focal = vp.height / (2 * Math.tan(vp.camera.fov / 2));
    const line = { x: 350, y: 300 - focal * up.x / forward.x, width: 100, height: 0 };
    const pose = poseFromBounds(vp, line, pose3({ x: 0, y: 0, z: 0 }));
    const back = screenOf(vp, aabbOfPose(pose));
    expect(back.width).toBeCloseTo(line.width, 3);
    expect(back.height).toBeCloseTo(0, 3);
  });

  it('builds a box that draws as the rectangle, head on and under a three-quarter view', () => {
    for (const [pitch, yaw] of [[0, 0], [0.6, 0.8]] as const) {
      const vp: Viewport3d = { camera: createCamera({ distance: 12, pitch, yaw }), width: 800, height: 600 };
      for (const bounds of [{ x: 350, y: 250, width: 100, height: 100 }, { x: 460, y: 120, width: 80, height: 160 }]) {
        const back = screenOf(vp, aabbOfPose(poseFromBounds(vp, bounds, pose3({ x: 0, y: 0.5, z: 0 }))));
        for (const side of ['x', 'y', 'width', 'height'] as const) expect(back[side]).toBeCloseTo(bounds[side], 3);
      }
    }
  });

  it('covers a sliver of a rectangle under a view all but square to the axes, with finite extents', () => {
    const vp: Viewport3d = { camera: createCamera({ distance: 0.5, fov: 0.2, pitch: 5.5626846462707855e-297 }), width: 1491, height: 20 };
    const sliver = { x: 0.05000000000000007 * 1491, y: 1, width: (0.05000000000000008 - 0.05000000000000007) * 1491, height: 0.1770431698712676 };
    const pose = poseFromBounds(vp, sliver, pose3({ x: 0, y: 0, z: 0 }));
    const { scale } = pose;
    expect(screenOf(vp, aabbOfPose(pose)).height / sliver.height).toBeCloseTo(1, 4);
    expect(scale.x).toBeLessThan(1e-12);
    expect(Number.isFinite(scale.z)).toBe(true);
  });

  it('fills the height of a rectangle with no width under a tilted view', () => {
    const vp: Viewport3d = { camera: createCamera({ distance: 6, pitch: Math.PI / 6 }), width: 800, height: 600 };
    const line = { x: 400, y: 250, width: 0, height: 100 };
    const pose = poseFromBounds(vp, line, pose3({ x: 0, y: 0, z: 0 }));
    const back = screenOf(vp, aabbOfPose(pose));
    expect(back.width).toBeCloseTo(0, 9);
    expect(back.height / line.height).toBeCloseTo(1, 6);
  });
});

describe('remapping perspective bounds', () => {
  const viewport = (distance: number): Viewport3d => ({
    camera: createCamera({ distance, near: 1, far: 20 }), width: 800, height: 600,
  });
  const cube = pose3({ x: 0, y: 0, z: 0 });
  const center = (r: ScreenRect) => ({ x: r.x + r.width / 2, y: r.y + r.height / 2 });
  const size = (r: ScreenRect) => Math.sqrt(r.width * r.height);

  it.each([0.75, 1.25])('moves a clipped cube at depth %s by the requested screen distance', (depth) => {
    const vp = viewport(depth);
    const src = screenOf(vp, aabbOfPose(cube));
    const moved = remappedPose(vp, aabbOfPose, cube, src, { ...src, x: src.x + 40 });
    expect(center(screenOf(vp, aabbOfPose(moved))).x).toBeCloseTo(center(src).x + 40, 3);
    expect(moved.position.z).toBe(cube.position.z);
    expect(moved.scale).toBe(cube.scale);
  });

  it('resizes a cube that already straddles the near plane', () => {
    const vp = viewport(1.25);
    const src = screenOf(vp, aabbOfPose(cube));
    const dst = { x: src.x - src.width / 4, y: src.y - src.height / 4, width: src.width * 1.5, height: src.height * 1.5 };
    const got = screenOf(vp, aabbOfPose(remappedPose(vp, aabbOfPose, cube, src, dst)));
    expect(size(got)).toBeCloseTo(size(dst), 3);
  });

  it.each([false, true])('moves an unbounded box by the requested screen distance (both ends: %s)', (both) => {
    const vp = viewport(4);
    const boxOf = ({ position: p }: Pose3): Aabb => ({
      min: { x: both ? -Infinity : p.x, y: p.y - 0.25, z: p.z - 0.5 },
      max: { x: Infinity, y: p.y + 0.25, z: p.z + 0.5 },
    });
    const src = screenOf(vp, boxOf(cube));
    const dst = both ? { ...src, y: src.y + 40 } : { ...src, x: src.x + 40 };
    const got = center(screenOf(vp, boxOf(remappedPose(vp, boxOf, cube, src, dst))));
    expect(got.x).toBeCloseTo(center(dst).x, 3);
    expect(got.y).toBeCloseTo(center(dst).y, 3);
  });

  it('preserves the screen area of a resize with reciprocal side factors', () => {
    const vp = viewport(3);
    const pose = pose3({ x: 1, y: 0, z: 0 });
    const src = screenOf(vp, aabbOfPose(pose));
    const dst = { ...src, x: src.x + 40, width: src.width * 2, height: src.height / 2 };
    const got = screenOf(vp, aabbOfPose(remappedPose(vp, aabbOfPose, pose, src, dst)));
    expect(size(got)).toBeCloseTo(size(src), 3);
  });

  it('solves a resize whose initial estimate touches the near plane', () => {
    const vp = viewport(2);
    const src = screenOf(vp, aabbOfPose(cube));
    const dst = { x: src.x - src.width / 2, y: src.y - src.height / 2, width: src.width * 2, height: src.height * 2 };
    expect(remappedPose(vp, aabbOfPose, cube, src, dst).scale.x).toBeCloseTo(1.6, 6);
  });
});

it('clips a constrained line at the near plane while keeping its offset', () => {
  const vp = { camera: createCamera({ distance: 5, near: 1, far: 10 }), width: 800, height: 600 };
  const start = { from: { x: 0, y: 0, z: 0 }, reach: 1 };
  const delta = { x: 3, y: 0, z: 5 };
  expect(inReach(vp, start, delta)).toBe(false);
  for (const x of [0, 3]) {
    const held = heldInReach(vp, start, { ...delta, x }, { at: [x, 0, 0], dirs: [[0, 0, 1]] });
    expect(held.x).toBe(x);
    expect(held.z).toBeCloseTo(4, 6);
    expect(inReach(vp, start, held)).toBe(true);
  }
});
