import { expect, it } from 'vitest';
import { solveConstraints } from './solve';

const p = (x: number, y: number) => ({ x, y });

it('keeps the stronger still priority when an anchor is also held', () => {
  const r = solveConstraints([p(0, 0), p(20, 10)], [{ kind: 'horizontal', segment: [0, 1] }], { held: [0, 1], still: [0] });
  expect(r.converged).toBe(true);
  expect(r.points[0]).toEqual(p(0, 0));
});
