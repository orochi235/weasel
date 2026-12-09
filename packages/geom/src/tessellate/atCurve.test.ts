import { describe, it, expect } from 'vitest';
import type { LengthRun } from '../along/lengthTable';
import { polylineAtCurve } from './atCurve';
import type { Polyline } from './polyline';

describe('polylineAtCurve', () => {
  it('places onto a one-point flattening of a run closed by a curve', () => {
    const run: LengthRun = { points: [0, 0], closed: true, controls: [[0.4, 0]] };
    const pl: Polyline = { points: [0, 0], closed: true };
    expect(polylineAtCurve(pl, 0, 0.5, run)).toEqual({ length: 0, x: 0.2, y: 0 });
  });

  it('carries a curve\'s controls with a flattening moved off its run', () => {
    const run: LengthRun = { points: [0, 0, 10, 0], closed: false, controls: [[5, 10]] };
    const pl: Polyline = {
      points: [100, 0, 105, 5, 110, 0], closed: false,
      anchorA: Uint32Array.of(0, 0, 1), anchorB: Uint32Array.of(0, 1, 1), anchorT: Float32Array.of(0, 0.5, 0),
    };
    const at = polylineAtCurve(pl, 0, 0.5, run);
    expect(at.x).toBeCloseTo(105);
    expect(at.y).toBeCloseTo(5);
    expect(at.length).toBeCloseTo(Math.hypot(5, 5));
  });
});
