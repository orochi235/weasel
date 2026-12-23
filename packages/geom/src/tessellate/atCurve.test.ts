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

  it('places a segment the flattening has no part of on its curve, at the flattening\'s end', () => {
    const path = pathFromD('M0 0 L100 0 L0 0 C0 .25 .25 .25 0 0 Z');
    const [pl] = extractPolylines(path);
    const [run] = pathLengthTable(path).runs;
    expect(polylineAtCurve(pl, 1, 0.5, run)).toEqual({ length: 150, x: 50, y: 0 });
    expect(polylineAtCurve(pl, 2, 0.5, run)).toEqual({ length: 200, x: 0.09375, y: 0.1875 });
  });

  it.each([
    ['one loop', 'M0 0 L10 0 L0 0 Q0 4 0 0 Z'],
    ['two loops', 'M0 0 L10 0 L0 10 L0 0 Q4 0 0 0 Q0 4 0 0 Z'],
    ['loops and a line back', 'M0 0 L10 0 L0 0 Q0 4 0 0 L0 0 Q4 4 0 0 Z'],
    ['loops only', 'M0 0 Q4 0 0 0 Q0 4 0 0 Z'],
  ])('finds every authored segment whatever the flattening keeps: %s', (_name, d) => {
    const path = pathFromD(d);
    const [run] = pathLengthTable(path).runs;
    const count = run.points.length / 2;
    const at = (tolerance: number, k: number, t: number) =>
      polylineAtCurve(extractPolylines(path, { flattenTolerance: tolerance })[0], k, t, run);
    for (let k = 0; k < count; k++) {
      for (const t of [0.25, 0.5, 1]) {
        const { x, y } = at(0.01, k, t);
        const coarse = at(5, k, t);
        expect([coarse.x, coarse.y]).toEqual([x, y]);
      }
    }
  });

  it('counts a dropped loop past a closing sample that ends on the first dropped anchor', () => {
    const path = pathFromD('M0 0 L10 0 L0 10 L0 0 Q0 4 0 0 Z');
    const [pl] = extractPolylines(path, { flattenTolerance: 5 });
    expect(pl.closeAnchors).toEqual([3, 4]);
    const sampled: Polyline = {
      ...pl, points: [...pl.points, 0, 0],
      anchorA: Uint32Array.of(0, 1, 2, 3), anchorB: Uint32Array.of(0, 1, 2, 3), anchorT: new Float32Array(4),
    };
    const [run] = pathLengthTable(path).runs;
    for (const k of [2, 3]) expect(polylineAtCurve(sampled, k, 0.5, run)).toEqual(polylineAtCurve(pl, k, 0.5, run));
    expect(polylineAtCurve(pl, 3, 0.5, run)).toMatchObject({ x: 0, y: 2 });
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
