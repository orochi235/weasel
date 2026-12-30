import { describe, expect, it } from 'vitest';
import { PathBuilder, polygonFromPoints } from '../paths/builder';
import type { PolygonPath } from '../path';
import { unsatisfiedConstraints } from './check';
import { constrainPathsEdit } from './pathsEdit';
import { pathAnchorPoints } from './pathConstraints';
import { conflictingPathConstraints, constraintFitsPaths, unsatisfiedPathConstraints } from './pathsCheck';
import type { PathConstraint } from './types';

const square = () => polygonFromPoints([{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }, { x: 0, y: 100 }]) as PolygonPath;
const segment = (x: number, y: number, dx: number, dy: number) =>
  new PathBuilder().moveTo(x, y).lineTo(x + dx, y + dy).build() as PolygonPath;

describe('unsatisfiedPathConstraints', () => {
  it('fails an onPath whose two anchors no segment joins, though its anchor sits between them', () => {
    const at = segment(50, 50, 10, 0);
    const diagonal: PathConstraint = { kind: 'onPath', anchor: 0, segment: [2, 4] };
    expect(unsatisfiedPathConstraints([at, square()], [diagonal])).toEqual([0]);
    expect(constraintFitsPaths([at, square()], diagonal)).toBe(false);
    const onEdge = segment(50, 0, 0, -10);
    // The bottom edge named either way round, and the closing edge.
    expect(unsatisfiedPathConstraints([onEdge, square()], [
      { kind: 'onPath', anchor: 0, segment: [2, 3] }, { kind: 'onPath', anchor: 0, segment: [3, 2] },
    ])).toEqual([]);
    expect(constraintFitsPaths([onEdge, square()], { kind: 'onPath', anchor: 0, segment: [5, 2] })).toBe(true);
    // The end of one path and the start of the next are numbered together, but nothing joins them.
    expect(constraintFitsPaths([onEdge, square()], { kind: 'onPath', anchor: 0, segment: [1, 2] })).toBe(false);
  });

  it('sizes the rounding it allows from what each path stores, not from where it lies', () => {
    const far = segment(1e8, 0, 20, 0);
    expect(far.origin).toBeDefined();
    expect(unsatisfiedPathConstraints([far], [{ kind: 'length', segment: [0, 1], length: 21 }])).toEqual([0]);
    expect(unsatisfiedPathConstraints([far], [{ kind: 'length', segment: [0, 1], length: 20 }])).toEqual([]);
  });

  /** An open cubic from anchor 0 to anchor 1 with handles of different heights, and an anchor 2 to put on it. */
  const cubic = (x: number, y: number) =>
    new PathBuilder().moveTo(0, 0).curveTo(10, -60, 70, -20, 100, 0).moveTo(x, y).lineTo(x, y - 30).build() as PolygonPath;

  it('measures an onPath named against the run on the curve drawn, its handles read the way the path runs', () => {
    // (42.5, -30) is the cubic at t = 0.5; the chord, which reading the handles the wrong way gives, misses it.
    expect(unsatisfiedPathConstraints([cubic(42.5, -30)], [{ kind: 'onPath', anchor: 2, segment: [1, 0] }])).toEqual([]);
    expect(unsatisfiedPathConstraints([cubic(42.5, -30)], [{ kind: 'onPath', anchor: 2, segment: [0, 1] }])).toEqual([]);
    expect(unsatisfiedPathConstraints([cubic(50, 0)], [{ kind: 'onPath', anchor: 2, segment: [1, 0] }])).toEqual([0]);
  });

  it('swaps the segment ends\' projections with the ends themselves', () => {
    // Anchor 0 read 8 lower: the drawn curve at t = 0.25 is then at (15.625, -21.375).
    const lower = { scale: { x: 1, y: 1 }, offset: { x: 0, y: 8 } };
    const path = cubic(15.625, -21.375);
    expect(unsatisfiedPathConstraints([path], [{ kind: 'onPath', anchor: 2, segment: [1, 0] }], { projections: [[null, null, lower]] }))
      .toEqual([]);
    expect(unsatisfiedPathConstraints([path], [{ kind: 'onPath', anchor: 2, segment: [0, 1] }], { projections: [[null, lower, null]] }))
      .toEqual([]);
    // Reading anchor 1 lower instead draws another curve, which misses the anchor.
    expect(unsatisfiedConstraints(pathAnchorPoints(path), [{ kind: 'onPath', anchor: 2, segment: [0, 1] }], { projections: [[null, null, lower]] }))
      .toEqual([0]);
  });
});

it('diagnoses a stored path using its rounding, projections, and drawn segment direction', () => {
  const path = new PathBuilder().setOrigin(0, 0).moveTo(40000, 0).lineTo(40003.1, 0)
    .moveTo(0, 0).curveTo(10, -60, 70, -20, 100, 0).moveTo(42.5, -30).build() as PolygonPath;
  expect(conflictingPathConstraints([path], [
    { kind: 'fixed', anchor: 0 },
    { kind: 'fixed', anchor: 1 },
    { kind: 'length', segment: [0, 1], length: 3.1 },
    { kind: 'fixed', anchor: 4 },
    { kind: 'onPath', anchor: 4, segment: [3, 2] },
    { kind: 'onPath', anchor: 4, segment: [1, 2] },
    { kind: 'fixed', anchor: 2 },
    { kind: 'fixed', anchor: 3 },
    { kind: 'coincident', anchors: [4, 4] },
  ], { projections: [undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, [
    undefined, { scale: { x: 1, y: 1 }, offset: { x: 10, y: 0 } },
  ]] })).toEqual([5, 8]);
});

it('counts rounding once when two views read the same stored coordinate', () => {
  const path = new PathBuilder().setOrigin(0, 0).moveTo(0, 1e6).lineTo(10, 1e6).build() as PolygonPath;
  const constraints: PathConstraint[] = [{ kind: 'coincident', anchors: [0, 2] }];
  const projection = { scale: { x: 1, y: 1 }, offset: { x: 0, y: 0.05 } };
  const opts = { projections: [[undefined, projection]] };
  expect(unsatisfiedPathConstraints([path, path], constraints, opts)).toEqual([0]);
  expect(unsatisfiedPathConstraints([path, { ...path }], constraints, opts)).toEqual([]);
  const result = constrainPathsEdit([{ before: path, after: path, constraints: [], locked: true }], [
    { paths: [0, 0], constraint: constraints[0], projections: [null, projection] },
  ]);
  expect(result.links[0].satisfied).toBe(false);
});

it('finds the on-path parameter allowed by anisotropic storage rounding', () => {
  const path = (x: number, y: number) => new PathBuilder().setOrigin(0, 0)
    .moveTo(99999, -1).lineTo(100001, 1).moveTo(x, y).lineTo(x, y + 1).build() as PolygonPath;
  const onPath: PathConstraint = { kind: 'onPath', anchor: 2, segment: [0, 1] };
  expect(unsatisfiedPathConstraints([path(100000.0035, 0.0035)], [onPath])).toEqual([]);
  expect(unsatisfiedPathConstraints([path(100000, 0.03)], [onPath])).toEqual([0]);
  expect(unsatisfiedPathConstraints([path(100000, 1.02)], [onPath])).toEqual([0]);
});

it('accounts for rounding that collapses or nearly collapses a stored segment', () => {
  const center = 65536.0078125;
  const path = new PathBuilder().setOrigin(0, 0)
    .moveTo(center - 0.0035, 0).lineTo(center + 0.0035, 0).build() as PolygonPath;
  const length = (value: number): PathConstraint => ({ kind: 'length', segment: [0, 1], length: value });
  expect(unsatisfiedPathConstraints([path], [length(0.007), length(0.02)])).toEqual([1]);
  const tiny = [{ x: center, y: 0 }, { x: center, y: 1e-8 }];
  expect(unsatisfiedConstraints(tiny, [length(0.007), length(0.02)], { float32: true })).toEqual([1]);
});
