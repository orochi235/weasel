import { describe, expect, it } from 'vitest';
import type { ConstraintPoint } from './points';
import { solveConstraints } from './solve';
import type { PathConstraint } from './types';

const P = (x: number, y: number): ConstraintPoint => ({ x, y });

describe('collapsedBy, through solveConstraints', () => {
  it('exempts anchors joined through a chain of coincident constraints', () => {
    const constraints: PathConstraint[] = [
      { kind: 'coincident', anchors: [0, 1] },
      { kind: 'coincident', anchors: [1, 2] },
      { kind: 'horizontal', segment: [0, 2] },
    ];
    const r = solveConstraints([P(0, 0), P(5, 3), P(10, 7)], constraints);
    expect(r.unsatisfied).toEqual([]);
    expect(r.converged).toBe(true);
  });

  it('does not exempt a pair joined only by a skipped coincident', () => {
    const constraints: PathConstraint[] = [
      { kind: 'coincident', anchors: [0, 1] },
      { kind: 'horizontal', segment: [0, 1] },
      { kind: 'vertical', segment: [0, 1] },
    ];
    const r = solveConstraints([P(0, 0), P(10, 7)], constraints, { skip: [0] });
    expect(r.unsatisfied).toEqual(expect.arrayContaining([1, 2]));
    expect(r.converged).toBe(false);
  });
});
