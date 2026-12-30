import { describe, expect, it } from 'vitest';
import { conflictingConstraints } from './conflicts';
import { solveConstraints } from './solve';
import type { ConstraintPoint } from './points';
import type { PathConstraint } from './types';

const P = (x: number, y: number): ConstraintPoint => ({ x, y });
/** A quadrilateral with no edge on an axis, so turning one onto an axis never has to collapse it. */
const QUAD = [P(0, 0), P(100, 30), P(110, 120), P(-10, 100)];

describe('conflictingConstraints', () => {
  it('is empty when every constraint can hold at once, held or not yet', () => {
    const constraints: PathConstraint[] = [
      { kind: 'horizontal', segment: [0, 1] },
      { kind: 'length', segment: [0, 1], length: 60 },
    ];
    expect(conflictingConstraints(QUAD, constraints)).toEqual([]);
  });

  it('finds no conflict in a lone constraint that holds once an axis-aligned or parallel edge turns', () => {
    expect(conflictingConstraints([P(0, 0), P(0, 10)], [{ kind: 'horizontal', segment: [0, 1] }])).toEqual([]);
    const square = [P(0, 0), P(10, 0), P(0, 10), P(10, 10)];
    expect(conflictingConstraints(square, [{ kind: 'perpendicular', segments: [[0, 1], [2, 3]] }])).toEqual([]);
  });

  it('names every member of the conflict, not only the one left failing', () => {
    const constraints: PathConstraint[] = [
      { kind: 'fixed', anchor: 0 },
      { kind: 'fixed', anchor: 1 },
      { kind: 'horizontal', segment: [2, 3] },
      { kind: 'vertical', segment: [0, 1] },
    ];
    expect(conflictingConstraints(QUAD, constraints)).toEqual([0, 1, 3]);
  });

  it('leaves out a constraint the conflict does not need', () => {
    const constraints: PathConstraint[] = [
      { kind: 'parallel', segments: [[0, 1], [3, 2]] },
      { kind: 'horizontal', segment: [0, 1] },
      { kind: 'fixed', anchor: 0 },
      { kind: 'vertical', segment: [0, 1] },
    ];
    expect(conflictingConstraints(QUAD, constraints)).toEqual([1, 3]);
  });

  it('keeps the later of two constraints that conflict the same way with a third', () => {
    const constraints: PathConstraint[] = [
      { kind: 'horizontal', segment: [0, 1] },
      { kind: 'horizontal', segment: [0, 1] },
      { kind: 'vertical', segment: [0, 1] },
    ];
    expect(conflictingConstraints(QUAD, constraints)).toEqual([1, 2]);
  });

  it('finds one set in each group of constraints that shares no anchor with another', () => {
    const constraints: PathConstraint[] = [
      { kind: 'horizontal', segment: [0, 1] },
      { kind: 'vertical', segment: [0, 1] },
      { kind: 'horizontal', segment: [2, 3] },
      { kind: 'vertical', segment: [2, 3] },
    ];
    expect(conflictingConstraints(QUAD, constraints)).toEqual([0, 1, 2, 3]);
  });

  it('names a constraint that cannot apply on its own', () => {
    const constraints: PathConstraint[] = [{ kind: 'tangent', anchor: 0 }, { kind: 'horizontal', segment: [0, 9] }];
    expect(conflictingConstraints(QUAD, constraints)).toEqual([0, 1]);
  });

  it('agrees with the solve when groups of very different sizes each hold', () => {
    // A group spanning thousands of units beside one spanning a tenth of a unit: each solves alone.
    const points = [
      P(-4846.149217265728, 770.1054149168107),
      P(3161.7085068308324, -1165.1256942027833),
      P(-2267.542466180186, -586.2290903861772),
      P(-2752.322120476664, 1722.1211487064702),
      P(0.03690146309644984, 0.0028902620323422615),
      P(-0.02336602242354584, -0.012738872534939494),
      P(-0.002230694728079574, 0.008713705166575358),
      P(-0.04875726536789782, 0.03664096174139574),
    ];
    const constraints: PathConstraint[] = [
      { kind: 'length', segment: [3, 0], length: 7453.1174998046445 },
      { kind: 'length', segment: [0, 2], length: 9948.601694753674 },
      { kind: 'parallel', segments: [[0, 2], [2, 3]] },
      { kind: 'parallel', segments: [[6, 7], [5, 6]] },
      { kind: 'equalLength', segments: [[4, 5], [5, 4]] },
      { kind: 'horizontal', segment: [6, 5] },
    ];
    expect(solveConstraints(points, constraints).converged).toBe(true);
    expect(conflictingConstraints(points, constraints)).toEqual([]);
  });

  it('drops a member that removing a later one made unneeded', () => {
    const constraints: PathConstraint[] = [
      { kind: 'length', segment: [0, 1], length: 10 },
      { kind: 'coincident', anchors: [0, 1] },
      { kind: 'horizontal', segment: [0, 1] },
      { kind: 'vertical', segment: [0, 1] },
    ];
    expect(conflictingConstraints([P(0, 0), P(10, 10)], constraints)).toEqual([2, 3]);
  });

  it('answers a set minimal by inclusion, keeping later members, not the one with fewest members', () => {
    // The two lengths alone already conflict, but the filter tries the first one first, and without it the
    // two fixed anchors and the later length still cannot hold: the answer keeps the later constraints.
    const constraints: PathConstraint[] = [
      { kind: 'length', segment: [0, 1], length: 20 },
      { kind: 'fixed', anchor: 0 },
      { kind: 'fixed', anchor: 1 },
      { kind: 'length', segment: [0, 1], length: 15 },
    ];
    expect(conflictingConstraints([P(0, 0), P(10, 0)], constraints)).toEqual([1, 2, 3]);
  });

  it('finds no conflict where a solve stops at a stationary point that a restart gets past', () => {
    const equal: PathConstraint[] = [
      { kind: 'fixed', anchor: 0 },
      { kind: 'fixed', anchor: 1 },
      { kind: 'equalLength', segments: [[0, 2], [1, 2]] },
    ];
    expect(conflictingConstraints([P(0, 0), P(100, 0), P(150, 0)], equal)).toEqual([]);
    const opened: PathConstraint[] = [
      { kind: 'fixed', anchor: 0 },
      { kind: 'fixed', anchor: 2 },
      { kind: 'fixed', anchor: 3 },
      { kind: 'length', segment: [0, 1], length: 100 },
      { kind: 'perpendicular', segments: [[0, 1], [2, 3]] },
    ];
    expect(conflictingConstraints([P(0, 0), P(0, 0), P(50, 0), P(60, 10)], opened)).toEqual([]);
  });
});

it('diagnoses a projected constraint in the same frame as the solver', () => {
  expect(conflictingConstraints([P(0, 0)], [{ kind: 'coincident', anchors: [0, 0] }], {
    projections: [[undefined, { scale: P(1, 1), offset: P(10, 0) }]],
  })).toEqual([0]);
});
