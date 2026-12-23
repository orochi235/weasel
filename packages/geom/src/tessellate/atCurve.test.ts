import { describe, it, expect } from 'vitest';
import type { LengthRun } from '../along/lengthTable';
import { polylineAtCurve } from './atCurve';
import { pathLengthTable } from '../along/pathTable';
import { pathFromD } from '../paths/pathFromD';
import { extractPolylines, type Polyline } from './polyline';

describe('polylineAtCurve', () => {
  it('places onto a one-point flattening of a run closed by a curve', () => {
    const run: LengthRun = { points: [0, 0], closed: true, controls: [[0.4, 0]] };
    const pl: Polyline = { points: [0, 0], closed: true };
    expect(polylineAtCurve(pl, 0, 0.5, run)).toEqual({ length: 0, x: 0.2, y: 0 });
  });

  it('places a segment the flattening has no part of at its end', () => {
    const path = pathFromD('M0 0 L100 0 L0 0 C0 .25 .25 .25 0 0 Z');
    const [pl] = extractPolylines(path);
    const [run] = pathLengthTable(path).runs;
    expect(polylineAtCurve(pl, 1, 0.5, run)).toEqual({ length: 150, x: 50, y: 0 });
    expect(polylineAtCurve(pl, 2, 0.5, run)).toEqual({ length: 200, x: 0, y: 0 });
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
