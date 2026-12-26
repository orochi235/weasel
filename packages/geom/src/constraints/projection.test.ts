import { describe, expect, it } from 'vitest';
import type { ConstraintPoint } from './points';
import { unprojectDelta, type ConstraintProjection } from './projection';
import { solveConstraints } from './solve';
import type { PathConstraint } from './types';

const P = (x: number, y: number): ConstraintPoint => ({ x, y });
/** Reads x only: the view flattens y. */
const FLAT_Y: ConstraintProjection = { scale: { x: 1, y: 0 }, offset: { x: 0, y: 0 } };
const finite = (points: readonly ConstraintPoint[]) => points.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y));

describe('unprojectDelta', () => {
  it('divides by the scale, and asks no move along an axis the map flattens', () => {
    expect(unprojectDelta({ scale: { x: 2, y: 4 }, offset: { x: 9, y: 9 } }, 1, 8)).toBe(2);
    expect(unprojectDelta(FLAT_Y, 1, 3)).toBe(0);
    expect(unprojectDelta(null, 0, 3)).toBe(3);
  });
});

describe('solving through a flattened view', () => {
  it('keeps a held on-path anchor where it is when the view already has it on the segment', () => {
    const constraints: PathConstraint[] = [{ kind: 'onPath', anchor: 2, segment: [0, 1] }];
    const r = solveConstraints([P(0, 0), P(10, 0), P(5, 3)], constraints, {
      held: [2], projections: [[FLAT_Y, FLAT_Y, FLAT_Y]],
    });
    expect(finite(r.points)).toBe(true);
    expect(r.converged).toBe(true);
    expect(r.points[2]).toEqual({ x: 5, y: 3 });
  });

  it('turns a segment read through a flattened view without writing a non-finite coordinate', () => {
    // The second segment reads level in the view whatever its world direction, so the first has to turn upright.
    const constraints: PathConstraint[] = [{ kind: 'perpendicular', segments: [[0, 1], [2, 3]] }];
    const r = solveConstraints([P(0, 0), P(10, 0), P(0, 5), P(10, 7)], constraints, {
      projections: [[null, null, FLAT_Y, FLAT_Y]],
    });
    expect(finite(r.points)).toBe(true);
    expect(r.converged).toBe(true);
  });
});
