/**
 * A dependency's derived path read from another frame is the one it paints, its
 * own turn applied once, carried by the frame change between the two.
 */
import { describe, expect, it } from 'vitest';
import { linePath, polygonFromPoints, resolveCorners, transformPath, type PoseLinear } from '@weasel-js/geom';
import { RIGID_POSE_COMPOSITION } from '../posing/composePose';
import { carryPathBy } from './depFrame';
import { derivedPartsOf, pathFromParts } from './derivedParts';
import { derivedDepOf } from '../posing/effectivePose';
import { createScene } from '../scene';
import type { DerivedDep, RectPose } from '../types';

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

  it('applies a singular dependency transform once, about its center, before carrying the path across frames', () => {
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

it('reads siblings as stored and outside dependencies in world under a singular frame', () => {
  const scene = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }], composition: RIGID_POSE_COMPOSITION });
  const mark = { kind: 'mark', layer: 'main', data: {} } as const;
  const frame = scene.add({ ...mark, kind: 'group', pose: rect(100, 0, [0, 0, 0, 1]) });
  const outside = scene.add({ ...mark, pose: rect(30, 0) });
  const sibling = scene.add({ ...mark, parent: frame, pose: rect(10, 0) });
  const reader = scene.add({
    ...mark, parent: frame, pose: rect(0, 0), dependsOn: [sibling, outside],
    derivePose: (node, [a, b]) => ({ ...node.pose, x: a!.pose.x, y: b!.pose.x }),
  });
  expect(derivedDepOf(scene, reader)?.pose).toMatchObject({ x: 10, y: 30 });
});

it('reads a derived path with the turn of the node that paints it', () => {
  const scene = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  const mark = { kind: 'mark', layer: 'main', data: {} } as const;
  const anchor = scene.add({ ...mark, pose: rect(0, 0) });
  const line = scene.add({
    ...mark, pose: { ...rect(0, 0), rotation: Math.PI / 2 }, dependsOn: [anchor],
    derivePath: () => linePath({ x: 0, y: 5 }, { x: 10, y: 5 }),
  });
  const path = derivedDepOf(scene, line)?.path;
  expect(path?.kind).toBe('polygon');
  if (path?.kind !== 'polygon') throw new Error('expected a polygon path');
  expect([...path.coords]).toEqual([5, expect.closeTo(0, 6), 5, 10]);
});


it('carries already rounded curves through a nonuniform frame, including parts', () => {
  const corner = { radius: 4, shape: 'round' } as const;
  const rounded = {
    ...polygonFromPoints([{ x: 0, y: 0 }, { x: 20, y: 0 }, { x: 20, y: 20 }, { x: 0, y: 20 }]),
    corners: [corner, corner, corner, corner],
  };
  const frame = [2, 0, 0, 1, 0, 0] as const;
  const expected = transformPath(resolveCorners(rounded), frame);
  expect(carryPathBy(rounded, frame)).toEqual(expected);

  const joined = pathFromParts([{ path: rounded }])!;
  expect(derivedPartsOf(carryPathBy(joined, frame))?.[0]?.path).toEqual(expected);
});

it('rebuilds the transformed override after an in-place coordinate edit and commit', () => {
  const scene = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  const read = { x: 0, y: 0, width: 10, height: 10, rotation: Math.PI / 2 };
  const id = scene.add({ kind: 'mark', layer: 'main', pose: read, data: {} });
  const path = linePath({ x: 0, y: 5 }, { x: 10, y: 5 });
  scene.overrides.set(id, { path });
  const before = derivedDepOf(scene, id)?.path;
  path.coords[2] = 20;
  scene.overrides.commit();
  const after = derivedDepOf(scene, id)?.path;
  expect(after).not.toEqual(before);
  if (after?.kind !== 'polygon') throw new Error('expected a polygon path');
  expect([...after.coords]).toEqual([5, expect.closeTo(0, 6), 5, 20]);
});
