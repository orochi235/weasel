/**
 * A dependency's derived path read from another frame is the one it paints, its
 * own turn applied once, carried by the frame change between the two.
 */
import { describe, expect, it } from 'vitest';
import { linePath, type PoseLinear } from '@weasel-js/geom';
import { RIGID_POSE_COMPOSITION } from './composePose';
import { carryPathBy } from './depFrame';
import { derivedDepOf } from './effectivePose';
import { createScene } from './scene';
import type { DerivedDep, RectPose } from './types';

const rect = (x: number, y: number, transform?: PoseLinear): RectPose =>
  ({ x, y, width: 10, height: 10, ...(transform ? { transform } : {}) });

/** A dependency posed `transform` inside a container at (100, 0), deriving a
 *  line in the container's frame, and a root reader taking its path. */
function framedDependency(transform?: PoseLinear) {
  const scene = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }], composition: RIGID_POSE_COMPOSITION });
  const box = scene.add({ kind: 'group', layer: 'main', pose: rect(100, 0), data: {} });
  const anchor = scene.add({ kind: 'mark', layer: 'main', pose: rect(0, 0), data: {} });
  const dep = scene.add({
    kind: 'mark', layer: 'main', parent: box, pose: rect(0, 0, transform), data: {},
    dependsOn: [anchor], derivePath: () => linePath({ x: 0, y: 0 }, { x: 0, y: 20 }),
  });
  const reader = scene.add({
    kind: 'mark', layer: 'main', pose: rect(0, 0), data: {},
    dependsOn: [dep], derivePath: (_n: never, [d]: readonly (DerivedDep<RectPose> | undefined)[]) => d?.path ?? null,
  });
  return derivedDepOf(scene, reader)!.path;
}

describe('a derived path read across frames', () => {
  it('moves by the container frame alone', () => {
    expect(framedDependency()).toEqual(linePath({ x: 100, y: 0 }, { x: 100, y: 20 }));
  });

  it('takes a transform with no inverse once, about the center of the dependency, as it is painted', () => {
    expect(framedDependency([0, 0, 0, 2])).toEqual(linePath({ x: 105, y: -5 }, { x: 105, y: 35 }));
  });
});

describe('carryPathBy', () => {
  it('keeps one copy per matrix, so readers in two frames each get theirs back', () => {
    const path = linePath({ x: 0, y: 0 }, { x: 10, y: 0 });
    const a = carryPathBy(path, [1, 0, 0, 1, 5, 0]);
    const b = carryPathBy(path, [1, 0, 0, 1, 0, 5]);
    expect(carryPathBy(path, [1, 0, 0, 1, 5, 0])).toBe(a);
    expect(carryPathBy(path, [1, 0, 0, 1, 0, 5])).toBe(b);
  });
});
