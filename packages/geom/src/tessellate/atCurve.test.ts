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
});
