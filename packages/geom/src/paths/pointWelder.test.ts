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

  it('answers a point the same weld every time, even once a nearer cell holds another match', () => {
    const at = welder(0.001);
    const a = at([0.0024, 0.0005]);
    expect(at([0.0015, 0.0005])).toBe(a);
    expect(at([0.0007, 0.0005])).not.toBe(a);
    expect(at([0.0015, 0.0005])).toBe(a);
  });

  it('welds onto the first point given among several in reach', () => {
    const at = welder(0.001);
    const first = at([0.0024, 0.0005]);
    at([0.0007, 0.0005]);
    expect(at([0.0016, 0.0005])).toBe(first);
  });
});
