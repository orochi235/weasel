import { conflictingConstraints } from './conflicts';
import { expect, it } from 'vitest';
import type { PathConstraint } from './types';
import { solveConstraints } from './solve';

const p = (x: number, y: number) => ({ x, y });

it('keeps the stronger still priority when an anchor is also held', () => {
  const r = solveConstraints([p(0, 0), p(20, 10)], [{ kind: 'horizontal', segment: [0, 1] }], { held: [0, 1], still: [0] });
  expect(r.converged).toBe(true);
  expect(r.points[0]).toEqual(p(0, 0));
});

it('judges an onPath by the drawn curve even if the parameter is still catching up', () => {
  const r = solveConstraints([p(0, 0), p(0, 0), p(100, 0), p(25, 0)], [
    { kind: 'onPath', anchor: 0, segment: [1, 2] },
    { kind: 'coincident', anchors: [0, 3] },
  ], { locked: new Set([1, 2, 3]), maxIterations: 1 });
  expect(r.unsatisfied).toEqual([]);
  expect(r.converged).toBe(true);
});

it('counts the work spent sliding a held anchor onto a locked line', () => {
  const r = solveConstraints([p(5, 4), p(0, 0), p(10, 0)], [
    { kind: 'onPath', anchor: 0, segment: [1, 2] },
  ], { held: [0], locked: new Set([1, 2]) });
  expect(r.converged).toBe(true);
  expect(r.iterations).toBeGreaterThan(0);
});

it('keeps a held anchor where dragged if sliding would break another constraint', () => {
  const r = solveConstraints([p(12, 5), p(0, 0), p(10, 0), p(20, 5)], [
    { kind: 'onPath', anchor: 0, segment: [1, 2] },
    { kind: 'horizontal', segment: [0, 3] },
  ], { held: [0], locked: new Set([3]) });
  expect(r.converged).toBe(true);
  expect(r.points[0]).toEqual(p(12, 5));
});

it.each([0, 1])('restarts a tangent seen through a flattened projection on axis %i', (axis) => {
  const points = [{ ...p(0, 0), inHandle: p(10, 5), outHandle: p(10, 5) }];
  const constraints: PathConstraint[] = [{ kind: 'fixed', anchor: 0 }, { kind: 'tangent', anchor: 0 }];
  const projections = [undefined, [{ offset: p(0, 0), scale: p(axis, 1 - axis) }]];
  expect(solveConstraints(points, constraints, { projections }).converged).toBe(true);
  const r = solveConstraints(points, constraints, { projections, heldHandles: [{ anchor: 0, side: 'in' }] });
  expect(r.converged).toBe(true);
  expect(r.points[0].inHandle).toEqual(points[0].inHandle);
  expect(solveConstraints(points, constraints, { projections, locked: new Set([0]) }).converged).toBe(false);
});

it('finds overlapping length tolerances even when least squares misses one', () => {
  const points = [p(0, 0), p(100, 0)];
  const lengths = (last: number): PathConstraint[] => [100, 100, last].map((length) => ({ kind: 'length', segment: [0, 1], length }));
  expect(solveConstraints(points, lengths(100.0018)).converged).toBe(true);
  expect(conflictingConstraints(points, lengths(100.0018))).toEqual([]);
  expect(conflictingConstraints(points, lengths(100.0021))).toEqual([1, 2]);
});
