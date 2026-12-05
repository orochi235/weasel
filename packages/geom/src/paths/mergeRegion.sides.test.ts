import { describe, it, expect } from 'vitest';
import { mergeRegion } from './mergeRegion';
import { pathFromD } from './pathFromD';
import { closedSignedArea } from './winding';

describe('mergeRegion telling which side is filled', () => {
  it('keeps a region thinner than its side probe', () => {
    const src = pathFromD('M0 0 H10000 L0 1.5 Z');
    const merged = mergeRegion(src, { tolerance: 1000 });
    expect(Math.abs(closedSignedArea(merged))).toBeCloseTo(Math.abs(closedSignedArea(src)), 6);
  });
});
