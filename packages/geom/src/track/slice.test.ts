import { describe, expect, test } from 'vitest';
import type { Point } from '../paths/cubicMath';
import { arcShape } from './arc';
import { ellipseShape } from './ellipse';
import { pathShape } from './path';
import { pathFromD } from '../paths/pathFromD';
import { lineShape, type TrackShape } from './shape';
import { trackShapeD } from './pathData';
import { trackSlice } from './slice';
import { trackRun } from './run';

const close = (p: Point, q: Point) => {
  expect(p.x).toBeCloseTo(q.x);
  expect(p.y).toBeCloseTo(q.y);
};

function expectSlice(shape: TrackShape, from: number, to: number) {
  const part = trackSlice(shape, from, to);
  expect(part.length).toBeCloseTo(shape.length * (to - from), 3);
  for (const g of [0, 0.25, 0.5, 1]) {
    const want = shape.at(from + g * (to - from));
    const got = part.at(g);
    close(got.point, want.point);
    close(got.normal, want.normal);
  }
  return part;
}

describe('trackSlice', () => {
  test('a stretch of an arc is an arc running the same way', () => {
    const cw = arcShape({ center: { x: 100, y: 100 }, radius: 80, start: 300, end: 60 });
    const part = expectSlice(cw, 0.2, 0.7);
    expect(part.kind).toBe('arc');
    expect(trackShapeD(part)).toMatch(/ A /);
    expectSlice(arcShape({ center: { x: 0, y: 0 }, radius: 50, start: 90, end: 270, direction: 'ccw' }), 0.1, 0.4);
  });

  test('a stretch of an ellipse is an ellipse', () => {
    const e = ellipseShape({ center: { x: 0, y: 0 }, radiusX: 120, radiusY: 60, start: 270, end: 90 });
    const part = expectSlice(e, 0.3, 0.9);
    expect(part.kind).toBe('ellipse');
  });

  test('a stretch of a line or a path reads the shape through', () => {
    expect(expectSlice(lineShape({ x: 0, y: 0 }, { x: 100, y: 0 }), 0.25, 0.75).kind).toBe('line');
    const path = pathShape(pathFromD('M 0 0 C 50 -80 150 -80 200 0'))!;
    const part = expectSlice(path, 0.1, 0.6);
    expect(part.nearest(path.at(0.35).point).f).toBeCloseTo(0.5, 2);
  });

  test('a stretch of a path finds its own nearest point when the whole path\'s lies outside it', () => {
    // A U: the slice is the left arm, and the probe sits by the right one.
    const u = pathShape(pathFromD('M 0 0 L 0 100 L 100 100 L 100 0'))!;
    const arm = trackSlice(u, 0, 1 / 3);
    const n = arm.nearest({ x: 90, y: 50 });
    expect(n.distance).toBeCloseTo(90, 3);
    expect(n.f).toBeCloseTo(0.5, 3);
  });

  test('the whole shape is the shape itself, and the ends come in either order', () => {
    const a = arcShape({ center: { x: 0, y: 0 }, radius: 50, start: 0, end: 90 });
    expect(trackSlice(a, 0, 1)).toBe(a);
    close(trackSlice(a, 0.8, 0.2).at(0).point, a.at(0.2).point);
  });

  test("a slice of a path extends its open nearest as its open at does", () => {
    const path = pathShape(pathFromD('M 0 0 L 100 0'))!;
    const part = trackSlice(path, 0.25, 0.75);
    const past = part.at(1.2, { open: true }).point;
    close(past, { x: 85, y: 0 });
    expect(part.nearest(past, { open: true }).f).toBeCloseTo(1.2);
    expect(part.nearest(past).f).toBeCloseTo(1);
  });

  test('an empty stretch of an arc or an ellipse sits at its station on the curve', () => {
    const a = arcShape({ center: { x: 100, y: 100 }, radius: 80, start: 300, end: 60 });
    const e = ellipseShape({ center: { x: 0, y: 0 }, radiusX: 120, radiusY: 60, start: 270, end: 90 });
    for (const shape of [a, e]) {
      const part = trackSlice(shape, 0.3, 0.3);
      expect(part.length).toBe(0);
      expect(part.closed).toBe(false);
      close(part.at(0.5).point, shape.at(0.3).point);
    }
  });

  test('a sliver of an arc or an ellipse is a sliver, not the whole curve, far from the origin too', () => {
    const center = { x: 1e7, y: -3e6 };
    const a = arcShape({ center, radius: 80, start: 300, end: 60 });
    const e = ellipseShape({ center, radiusX: 120, radiusY: 60, start: 270, end: 90 });
    const whole = arcShape({ center, radius: 80, start: 0, end: 0 });
    for (const shape of [a, e, whole]) {
      for (const [lo, hi] of [[0.3, 0.3 + 1e-15], [0.1 + 0.2, 0.3 + 1e-9], [0.4, 0.6]] as const) {
        const part = trackSlice(shape, lo, hi);
        expect(part.closed).toBe(false);
        expect(part.length).toBeCloseTo(shape.length * (hi - lo), 6);
        if (hi - lo > 0.1) expect(part.kind === 'arc' ? 'arc' in part : 'ellipse' in part).toBe(true);
      }
    }
  });
});

test('keeps the station frame of a zero-width line slice', () => {
  const line = lineShape({ x: 0, y: 0 }, { x: 0, y: 100 });
  const slice = trackSlice(line, 0.5, 0.5);
  expect(slice.at(0)).toEqual(line.at(0.5));
});

test('preserves lifts through slices and starts a slice on the landing side', () => {
  const shape = pathShape(pathFromD('M0 0 H10 M100 0 H110'))!;
  const middle = trackSlice(shape, 0.25, 0.75);
  expect(trackShapeD(middle)).toContain('L 10 0 M 100 0');
  expect(trackSlice(shape, 0.5, 0.75).at(0).point.x).toBe(100);
  expect(trackSlice(shape, 0.25, 0.5).at(1).point.x).toBe(10);
});

test('finds a short subpath inside a restricted stretch', () => {
  const shape = pathShape(pathFromD('M0 100 H1000 M31 1 V2 M0 200 H1000 M31 0 V-1'))!;
  const slice = trackSlice(shape, 0, 0.9);
  const foot = slice.nearest({ x: 31, y: 0 });
  expect(foot.distance).toBe(1);
  expect(slice.at(foot.f, foot).point).toEqual({ x: 31, y: 1 });
});

test('an open nearest at either end of a slice reads back through an open at naming its side', () => {
  const shape = pathShape(pathFromD('M0 0 H10 M100 0 H110'))!;
  for (const [from, to, probe, inside] of [
    [0.5, 1, { x: 10, y: 0 }, { x: 100, y: 0 }],
    [0, 0.5, { x: 100, y: 0 }, { x: 10, y: 0 }],
  ] as const) {
    const slice = trackSlice(shape, from, to);
    const n = slice.nearest(probe, { open: true });
    expect(slice.at(n.f, { ...n, open: true }).point).toEqual(probe);
    expect(slice.at(n.f).point).toEqual(inside);
    expect(slice.at(n.f, { open: true }).point).toEqual(inside);
  }
});

test('a restricted projection finds a corner the even grid steps over', () => {
  const shape = pathShape(pathFromD('M0 2 V1000 H1000 V0 H1 V1000 H-1000 V0 H0'))!;
  const slice = trackSlice(shape, 0, 5998 / shape.length);
  const foot = slice.nearest({ x: 0, y: 0 });
  expect(foot.distance).toBeCloseTo(1, 9);
  const at = slice.at(foot.f).point;
  expect(at.x).toBeCloseTo(1, 6);
  expect(at.y).toBeCloseTo(0, 6);
});

test.each([
  ['ltr', {}],
  ['rtl', { direction: 'rtl' }],
  ['flipped', { side: 'flipped' }],
] as const)('a slice of a %s line run keeps the run’s own stations, normals included', (_, options) => {
  const run = trackRun(lineShape({ x: 0, y: 0 }, { x: 100, y: 0 }), 0, 1, options);
  const part = trackSlice(run, 0.25, 0.75);
  expect(part.kind).toBe('line');
  for (const g of [0, 0.5, 1]) {
    const want = run.at(0.25 + g * 0.5);
    const got = part.at(g);
    close(got.point, want.point);
    close(got.normal, want.normal);
    close(got.tangent, want.tangent);
  }
  expect(trackShapeD(part)).toMatch(/^M [\d.-]+ [\d.-]+ L [\d.-]+ [\d.-]+$/);
});
