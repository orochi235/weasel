import { describe, expect, it } from 'vitest';
import { cubicEvalAt } from '../curve';
import { pathFromD } from '../paths/pathFromD';
import { segmentLength, segmentTAtLength } from '../paths/segmentLength';
import { extractPolylines } from '../tessellate/polyline';
import { polylineAtCurve } from '../tessellate/atCurve';
import type { PolygonPath } from '../path';
import { PATH_C, PATH_L } from '../commands';
import { curveSpan, lengthAtCurve } from './curvePosition';
import { lengthAtAnchor, lengthTable } from './lengthTable';
import { pathLengthTable } from './pathTable';
import { pointAtLength } from './positions';

const C = [0, 0, 20, 90, 120, -60, 200, 40];
const CUBIC = pathFromD(`M0 0 C20 90 120 -60 200 40 L260 40`);
const exactAt = (s: number) => cubicEvalAt(C[0], C[1], C[2], C[3], C[4], C[5], C[6], C[7], segmentTAtLength(C, 2, s));

describe('pathLengthTable', () => {
  it('measures curves by exact arc length', () => {
    const t = pathLengthTable(CUBIC);
    expect(t.total).toBeCloseTo(segmentLength(C, 2) + 60, 9);
    expect(lengthAtAnchor(t, 1)).toBeCloseTo(segmentLength(C, 2), 9);
    expect(pathLengthTable(CUBIC)).toBe(t);
  });

  it('answers the exact point at a length', () => {
    const { point } = pointAtLength(pathLengthTable(CUBIC), 90);
    const [x, y] = exactAt(90);
    // Each solve stops within 1e-10 of the segment's length, so two of them agree to about 1e-8.
    expect(point[0]).toBeCloseTo(x, 6);
    expect(point[1]).toBeCloseTo(y, 6);
  });

  it('measures a closed subpath drawn as one curve', () => {
    const drop = pathFromD('M0 0 C100 -50 100 50 0 0 Z');
    const t = pathLengthTable(drop);
    expect(t.total).toBeCloseTo(segmentLength([0, 0, 100, -50, 100, 50, 0, 0], 2), 9);
    expect(t.segments).toBeGreaterThan(0);
  });
});

describe('curve positions', () => {
  it('round-trip a length', () => {
    const t = pathLengthTable(CUBIC);
    const to = segmentLength(C, 2) + 30;
    const span = curveSpan(t, { from: 30, to })!;
    expect(span.from.segment).toBe(0);
    expect(span.to).toEqual({ run: 0, segment: 1, t: 0.5 });
    expect(lengthAtCurve(t, span.from)).toBeCloseTo(30, 9);
    expect(lengthAtCurve(t, span.to)).toBeCloseTo(to, 9);
  });

  it('end on the earlier run and start on the later where runs meet', () => {
    const two = pathFromD('M0 0 L10 0 M0 5 L10 5');
    const t = pathLengthTable(two);
    expect(curveSpan(t, { from: 0, to: 10 })!.to).toEqual({ run: 0, segment: 0, t: 1 });
    expect(curveSpan(t, { from: 10, to: 20 })!.from).toEqual({ run: 1, segment: 0, t: 0 });
    expect(curveSpan(t, { from: 5, to: 5 })).toBeNull();
  });

  it('land on the exact point of every flattening', () => {
    const t = pathLengthTable(CUBIC);
    const { from } = curveSpan(t, { from: 137, to: 200 })!;
    const [x, y] = exactAt(137);
    for (const tol of [4, 0.5, 0.001]) {
      const [pl] = extractPolylines(CUBIC as PolygonPath, { flattenTolerance: tol });
      const place = polylineAtCurve(pl, from.segment, from.t, t.runs[0]);
      expect(Math.hypot(place.x - x, place.y - y)).toBeLessThan(1e-9);
      // The polyline's own length there, which a dash phase reads.
      expect(place.length).toBeGreaterThan(130);
      expect(place.length).toBeLessThan(137 + 1e-9);
    }
  });
});

describe('the end of a curve far along the path', () => {
  const at = (length: number, points: number[], control: number[]) => lengthTable([
    { points: [0, 0, length, 0], closed: false },
    { points, closed: false, controls: [control] },
  ], 2);

  it('is at parameter 1 at the last station of the table', () => {
    const t = at(1024, [0, 0, 0.3, 0], [0.15, 0]);
    expect(curveSpan(t, { from: 0, to: t.total })!.to).toEqual({ run: 1, segment: 0, t: 1 });
  });

  it('is at parameter 1 at a station inside the table, and that position answers the station', () => {
    const t = at(1024, [0, 0, 0.3, 0, 0.3, 5], [0.15, 0]);
    const station = lengthAtCurve(t, { run: 1, segment: 0, t: 1 });
    expect(curveSpan(t, { from: 0, to: station })!.to).toEqual({ run: 1, segment: 0, t: 1 });
    expect(curveSpan(t, { from: station, to: t.total })!.from).toEqual({ run: 1, segment: 1, t: 0 });
  });

  it("is the curve's own endpoint, headed as its retracted handle arrives", () => {
    const t = at(1e8, [0, 0, 0, 0.1], [0, 0]);
    expect(pointAtLength(t, t.total).point).toEqual([0, 0.1, 0]);
    const back = at(1024, [0, 0, 0.3, 0], [0.1, 0.2, 0.3, 0]);
    const { point, tangent } = pointAtLength(back, back.total);
    expect(point).toEqual([0.3, 0, 0]);
    expect(tangent[0]).toBeCloseTo(Math.SQRT1_2, 12);
    expect(tangent[1]).toBeCloseTo(-Math.SQRT1_2, 12);
  });
});

describe('the tangent at a cusp inside a curve', () => {
  const at = (points: number[], control: number[], cusp: number) => {
    const t = lengthTable([{ points, closed: false, controls: [control] }], 2);
    return pointAtLength(t, lengthAtCurve(t, { run: 0, segment: 0, t: cusp })).tangent;
  };

  it('is the direction the curve arrives in', () => {
    expect(at([0, 0, 2, 0], [2, 2, 0, 2], 0.5)).toEqual([0, 1, 0]);
  });

  it('is that direction where the cusp is at no round parameter', () => {
    // x' = 20 (t - c), y' = 30 (t - c)(t - 0.9)
    for (const c of [0.3, 1 / 3, 0.61]) {
      const [x, y] = at([0, 0, 10 - 20 * c, 10 - 15 * (c + 0.9) + 27 * c],
        [(-20 * c) / 3, 9 * c, 10 / 3 - (40 * c) / 3, 18 * c - 5 * (c + 0.9)], c);
      const l = Math.hypot(20, 30 * (c - 0.9));
      expect(x).toBeCloseTo(-20 / l, 9);
      expect(y).toBeCloseTo((-30 * (c - 0.9)) / l, 9);
    }
  });
});

describe('a path that opens with a curve and no M', () => {
  // The same drawing as CUBIC, its implicit start at (0, 0) standing in for the M.
  const opened: PolygonPath = {
    kind: 'polygon',
    commands: Uint8Array.of(PATH_C, PATH_L),
    coords: Float32Array.of(20, 90, 120, -60, 200, 40, 260, 40),
    fillRule: 'nonzero',
  };

  it('measures and places along its first curve as the path with the M does', () => {
    const t = pathLengthTable(opened);
    expect(t.total).toBeCloseTo(segmentLength(C, 2) + 60, 9);
    expect(lengthAtAnchor(t, 0)).toBeCloseTo(segmentLength(C, 2), 9);
    const { from } = curveSpan(t, { from: 137, to: 200 })!;
    const [x, y] = exactAt(137);
    const [pl] = extractPolylines(opened, { flattenTolerance: 0.5 });
    const place = polylineAtCurve(pl, from.segment, from.t, t.runs[0]);
    expect(Math.hypot(place.x - x, place.y - y)).toBeLessThan(1e-9);
  });
});

it('answers the direction on each side of a reversal', () => {
  for (const lead of [0, 1e6]) {
    const t = lengthTable([{ points: [0, 0, lead, 0], closed: false }, {
      points: [0, 0, 0, 0], closed: false, controls: [[100, 0]],
    }], 2);
    const station = lengthAtCurve(t, { run: 1, segment: 0, t: 0.5 });
    expect(pointAtLength(t, station - 1e-8).tangent).toEqual([1, 0, 0]);
    expect(pointAtLength(t, station).tangent).toEqual([1, 0, 0]);
    expect(pointAtLength(t, station + 1e-8).tangent).toEqual([-1, 0, 0]);
  }
});

it('answers a smooth hairpin at the dip with its actual derivative', () => {
  const t = lengthTable([{ points: [0, 0, 0, 1e-7], closed: false, controls: [[100, 0]] }], 2);
  const station = lengthAtCurve(t, { run: 0, segment: 0, t: 0.5 });
  expect(pointAtLength(t, station).point[0]).toBe(50);
  expect(pointAtLength(t, station).tangent).toEqual([0, 1, 0]);
});

it('keeps the heading at a stationary point with no second derivative', () => {
  const t = lengthTable([{ points: [-1, 0, 1, 0], closed: false, controls: [[1, 0, -1, 0]] }], 2);
  const station = lengthAtCurve(t, { run: 0, segment: 0, t: 0.5 });
  expect(pointAtLength(t, station).tangent).toEqual([1, 0, 0]);
});
