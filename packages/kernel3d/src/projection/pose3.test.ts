import { describe, expect, it } from 'vitest';
import { loadScene } from '@weasel-js/core';
import { quatFromAxisAngle, type Aabb } from '@weasel-js/geom/3d';
import { aabbOfPose, pose3, UNIT_CUBE, withAabb, type Pose3 } from './pose3';
import { createTestScene, type TestData, type TestLayer } from '../testScene';

describe('aabbOfPose', () => {
  it('carries a unit primitive to where its pose puts it', () => {
    const box = aabbOfPose(pose3({ x: 3, y: 1, z: -2 }));
    expect(box.min).toEqual({ x: 2.5, y: 0.5, z: -2.5 });
    expect(box.max).toEqual({ x: 3.5, y: 1.5, z: -1.5 });
  });

  it('scales before translating', () => {
    const box = aabbOfPose(pose3({ x: 10, y: 2, z: 0 }, { x: 4, y: 1, z: 1 }));
    expect(box.min).toEqual({ x: 8, y: 1.5, z: -0.5 });
    expect(box.max).toEqual({ x: 12, y: 2.5, z: 0.5 });
  });

  it('widens under rotation — an AABB cannot be oriented', () => {
    const spun = aabbOfPose(
      pose3(
        { x: 0, y: 0, z: 0 },
        { x: 1, y: 1, z: 1 },
        quatFromAxisAngle({ x: 0, y: 0, z: 1 }, Math.PI / 4),
      ),
    );
    expect(spun.max.x).toBeCloseTo(Math.SQRT1_2, 9);
  });

  it('takes the local box it is given', () => {
    const tall = aabbOfPose(pose3({ x: 0, y: 0, z: 0 }), {
      min: { x: -0.5, y: -3, z: -0.5 },
      max: { x: 0.5, y: 3, z: 0.5 },
    });
    expect(tall.max.y - tall.min.y).toBeCloseTo(6, 9);
    expect(UNIT_CUBE.max.y - UNIT_CUBE.min.y).toBe(1);
  });
});

describe('a quaternion pose in core Scene', () => {
  it('round-trips through setPose and undo', () => {
    const scene = createTestScene();
    const id = [...scene.renderOrder()][0];
    const before = scene.get(id)!.pose;
    const after = pose3(
      { x: 9, y: 9, z: 9 },
      { x: 2, y: 2, z: 2 },
      quatFromAxisAngle({ x: 0, y: 1, z: 0 }, 1),
    );

    scene.setPose(id, after);
    expect(scene.get(id)!.pose).toEqual(after);
    scene.undo();
    expect(scene.get(id)!.pose).toEqual(before);
  });

  /**
   * The claim that `Scene` is dimension-neutral was only ever run against
   * `setPose` and undo. Serialization is where a pose is most likely to be
   * special-cased, and nothing asserted this until now.
   */
  it('survives toJSON and loadScene with its quaternion intact', () => {
    const scene = createTestScene();
    const id = [...scene.renderOrder()][0];
    const turned = pose3(
      { x: 1.5, y: 0.5, z: -3 },
      { x: 2, y: 0.5, z: 1 },
      quatFromAxisAngle({ x: 0.3, y: 1, z: 0 }, 0.9),
    );
    scene.setPose(id, turned);

    const json = JSON.parse(JSON.stringify(scene.toJSON()));
    const reloaded = loadScene<TestData, TestLayer, Pose3>(json);
    const pose = reloaded.get([...reloaded.renderOrder()][0])!.pose;

    expect(pose.position).toEqual(turned.position);
    expect(pose.scale).toEqual(turned.scale);
    expect(pose.rotation).toEqual(turned.rotation);
    // Arrays, not class instances: `structuredClone` keeps a class's data and
    // drops its prototype without throwing, so a `Vector3` here would come back
    // as a bare object whose first method call fails far from the cause.
    expect(Array.isArray(pose.rotation)).toBe(true);
  });
});

describe('withAabb', () => {
  it('moves and scales an unrotated pose onto a box exactly', () => {
    const pose = pose3({ x: 3, y: 1, z: -2 }, { x: 2, y: 4, z: 6 });
    const box = { min: { x: 10, y: 20, z: 30 }, max: { x: 14, y: 21, z: 33 } };
    const to = withAabb(pose, box);
    expect(aabbOfPose(to)).toEqual(box);
    expect(to.rotation).toBe(pose.rotation);
  });

  it('keeps the scale exactly when the box only moves, rotated or not', () => {
    const pose = { ...pose3({ x: 3, y: 1, z: -2 }, { x: 2, y: 4, z: 6 }), rotation: quatFromAxisAngle({ x: 0, y: 1, z: 0 }, 0.4) };
    const now = aabbOfPose(pose);
    const d = { x: 5, y: -2, z: 7 };
    const to = withAabb(pose, {
      min: { x: now.min.x + d.x, y: now.min.y + d.y, z: now.min.z + d.z },
      max: { x: now.max.x + d.x, y: now.max.y + d.y, z: now.max.z + d.z },
    });
    expect(to.scale).toBe(pose.scale);
    for (const axis of ['x', 'y', 'z'] as const) expect(to.position[axis]).toBeCloseTo(pose.position[axis] + d[axis], 9);
  });

  it('resizes the local axis that lies along the world axis asked, under a right-angle turn', () => {
    const pose = { ...pose3({ x: 0, y: 0, z: 0 }, { x: 1, y: 3, z: 1 }), rotation: quatFromAxisAngle({ x: 0, y: 0, z: 1 }, Math.PI / 2) };
    const now = aabbOfPose(pose);
    const box = { min: { ...now.min, x: now.min.x - 1.5 }, max: { ...now.max, x: now.max.x + 1.5 } };
    const got = aabbOfPose(withAabb(pose, box));
    for (const axis of ['x', 'y', 'z'] as const) {
      expect(got.min[axis]).toBeCloseTo(box.min[axis], 9);
      expect(got.max[axis]).toBeCloseTo(box.max[axis], 9);
    }
  });

  it('resizes an axis whose scale is zero to the extent asked', () => {
    const pose = pose3({ x: 1, y: 2, z: 3 }, { x: 2, y: 0, z: 4 });
    const box = { min: { x: 0, y: 1, z: 1 }, max: { x: 2, y: 4, z: 5 } };
    const to = withAabb(pose, box, { min: { x: -0.5, y: 0, z: -0.5 }, max: { x: 0.5, y: 2, z: 0.5 } });
    expect(to.scale).toEqual({ x: 2, y: 1.5, z: 4 });
    expect(aabbOfPose(to, { min: { x: -0.5, y: 0, z: -0.5 }, max: { x: 0.5, y: 2, z: 0.5 } })).toEqual(box);
  });

  it.each([
    ['x', { x: 1, y: 0, z: 0 }], ['y', { x: 0, y: 1, z: 0 }], ['z', { x: 0, y: 0, z: 1 }],
  ] as const)('resizes a zero scale turned a quarter about %s to the extent asked, near the origin and far', (_name, about) => {
    for (const quarter of [Math.PI / 2, -Math.PI / 2, Math.PI]) {
      for (const position of [{ x: 0, y: 0, z: 0 }, { x: 1e6 + 0.3, y: -3e5, z: 7e5 }]) {
        for (const flat of ['x', 'y', 'z'] as const) {
          const full = { ...pose3(position, { x: 2, y: 3, z: 4 }), rotation: quatFromAxisAngle(about, quarter) };
          const want = aabbOfPose(full);
          const got = withAabb({ ...full, scale: { ...full.scale, [flat]: 0 } }, want);
          for (const axis of ['x', 'y', 'z'] as const) expect(got.scale[axis]).toBeCloseTo(full.scale[axis], 8);
        }
      }
    }
  });

  it('scales a turned box that is thin but not flat by its ratio', () => {
    const thin = { ...pose3({ x: 0, y: 0, z: 0 }, { x: 1e-9, y: 1, z: 1 }), rotation: quatFromAxisAngle({ x: 0, y: 0, z: 1 }, Math.PI / 2) };
    const now = aabbOfPose(thin);
    const got = withAabb(thin, { min: { ...now.min, y: now.min.y * 2 }, max: { ...now.max, y: now.max.y * 2 } });
    expect(got.scale.x / thin.scale.x).toBeCloseTo(2, 6);
  });

  it('keeps the scale exactly when a box far from the origin only moves', () => {
    const pose = pose3({ x: 1048575.5, y: -1048575.5, z: 7e5 });
    let moved = pose;
    for (let i = 0; i < 20; i++) {
      const now = aabbOfPose(moved);
      const d = 0.1 + i * 0.37;
      moved = withAabb(moved, {
        min: { x: now.min.x + d, y: now.min.y - d, z: now.min.z + d },
        max: { x: now.max.x + d, y: now.max.y - d, z: now.max.z + d },
      });
      expect(moved.scale).toBe(pose.scale);
    }
  });

  describe('with an unbounded side', () => {
    const INF = Infinity;
    const floor: Aabb = { min: { x: -INF, y: -0.5, z: -INF }, max: { x: INF, y: 0.5, z: INF } };
    const at = pose3({ x: 3, y: 1, z: -2 }, { x: 1, y: 2, z: 1 });
    const lifted = (b: Aabb, by: number): Aabb => ({ min: { ...b.min, y: b.min.y + by }, max: { ...b.max, y: b.max.y + by } });

    it('keeps the pose for its own box, and moves it with the finite sides', () => {
      expect(withAabb(at, aabbOfPose(at, floor), floor)).toEqual(at);
      expect(withAabb(at, lifted(aabbOfPose(at, floor), 1), floor)).toEqual({ ...at, position: { x: 3, y: 2, z: -2 } });
    });

    it('scales the bounded axis alone when made thicker', () => {
      const out = withAabb(at, { min: { ...floor.min, y: 0 }, max: { ...floor.max, y: 4 } }, floor);
      expect(out).toEqual(pose3({ x: 3, y: 2, z: -2 }, { x: 1, y: 4, z: 1 }));
    });

    it('moves by the finite end of a box unbounded on one side, while its other axes scale', () => {
      const column: Aabb = { min: { x: -0.5, y: 0.25, z: -0.5 }, max: { x: 0.5, y: INF, z: 0.5 } };
      const want: Aabb = { min: { x: 0, y: 5, z: 0 }, max: { x: 2, y: INF, z: 1 } };
      const out = withAabb(at, want, column);
      expect(aabbOfPose(out, column)).toEqual(want);
      expect(out.scale).toEqual({ x: 2, y: 2, z: 1 });
    });

    it('scales and moves a wall turned by a right angle along the axis it is bounded on', () => {
      const wall = { ...at, rotation: quatFromAxisAngle({ x: 1, y: 0, z: 0 }, Math.PI / 2) };
      const now = aabbOfPose(wall, floor);
      expect([now.min.z, now.max.z].map((v) => Math.round(v * 1e9) / 1e9)).toEqual([-3, -1]);
      const out = withAabb(wall, { min: { ...now.min, z: 0 }, max: { ...now.max, z: 4 } }, floor);
      expect(out.position.x).toBe(3);
      expect(out.position.y).toBe(1);
      expect(out.position.z).toBeCloseTo(2, 12);
      expect(out.scale.y).toBeCloseTo(4, 12);
      expect(out.scale.x).toBeCloseTo(1, 12);
    });
  });
});
