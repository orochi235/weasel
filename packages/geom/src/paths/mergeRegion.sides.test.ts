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

  it('keeps a curved region thinner than flattening it would show', () => {
    const src = pathFromD('M0 0 Q500 0.00015 1000 0 Z');
    expect(Math.abs(closedSignedArea(mergeRegion(src)))).toBeCloseTo(Math.abs(closedSignedArea(src)), 9);
  });

  it('keeps a thin crescent whose two arcs flatten to one chord', () => {
    const src = pathFromD('M0 0 Q500 0.0003 1000 0 Q500 0.00015 0 0 Z');
    const merged = mergeRegion(src);
    expect(Math.abs(closedSignedArea(merged))).toBeCloseTo(Math.abs(closedSignedArea(src)), 9);
    expect(Math.abs(closedSignedArea(merged))).toBeGreaterThan(0);
  });
});
