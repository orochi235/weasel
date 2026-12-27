import { describe, expect, it } from 'vitest';
import { polynomialRoots01 } from './polyRoots';

/** `(t − a)² (t² + 1) + lift`, in ascending powers. */
const touching = (a: number, lift = 0) => [a * a + lift, -2 * a, 1 + a * a, -2 * a, 1];

describe('polynomialRoots01', () => {
  it('finds a root that touches zero without crossing it, once, where no double holds the root', () => {
    for (const a of [13 / 23, 1 / 3, 0.1, 0.9]) {
      const roots = polynomialRoots01(touching(a));
      expect(roots).toHaveLength(1);
      expect(roots[0]).toBeCloseTo(a, 7);
    }
  });

  it('finds a double root at either end', () => {
    expect(polynomialRoots01(touching(0))).toEqual([0]);
    expect(polynomialRoots01(touching(1))).toEqual([1]);
  });

  it('finds none where the polynomial clears zero by more than rounding', () => {
    expect(polynomialRoots01(touching(13 / 23, 1e-13))).toEqual([]);
    expect(polynomialRoots01(touching(0, 1e-13))).toEqual([]);
  });

  it('finds roots it crosses, however many', () => {
    // (t − 0.25)(t − 0.5)(t − 0.75)
    const roots = polynomialRoots01([-0.09375, 0.6875, -1.5, 1]);
    expect(roots).toHaveLength(3);
    [0.25, 0.5, 0.75].forEach((t, i) => { expect(roots[i]).toBeCloseTo(t, 12); });
  });
});
