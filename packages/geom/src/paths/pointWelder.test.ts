import { describe, it, expect } from 'vitest';
import { welder } from './pointWelder';

describe('welder', () => {
  it('returns where a coordinate is too large for its grid to step between cells', () => {
    const big = welder(1e-5);
    const p = big([1e12, 0]);
    expect(big([1e12, 1e-6])).toBe(p);
    const fine = welder(1e-18);
    const q = fine([1, 0]);
    expect(fine([1, 0])).toBe(q);
  });
});
