import { describe, expect, test } from 'vitest';
import { arcShape } from './arc';
import { ellipseShape } from './ellipse';
import { pathFromD } from '../paths/pathFromD';
import { pathShape } from './path';
import { lineShape } from './shape';
import { bendSide, shiftTrack } from './shift';
import { trackShapeD } from './pathData';
import { trackSlice } from './slice';

const center = { x: 100, y: 100 };
const top = arcShape({ center, radius: 80, start: 270, end: 90 });
const topCcw = arcShape({ center, radius: 80, start: 90, end: 270, direction: 'ccw' });
const bottom = arcShape({ center, radius: 80, start: 270, end: 90, direction: 'ccw' });
const dist = (p: { x: number; y: number }) => Math.hypot(p.x - center.x, p.y - center.y);

describe('bendSide', () => {
  test('an arc bends away from its normal, whichever way it runs and wherever it lies', () => {
    expect(bendSide(top)).toBe(-1);
    expect(bendSide(topCcw)).toBe(-1);
    expect(bendSide(bottom)).toBe(-1);
  });

  test('a line does not bend', () => {
    expect(bendSide(lineShape({ x: 0, y: 0 }, { x: 100, y: 0 }))).toBe(0);
  });
  test('the turn across a pen lift is no bend', () => {
    expect(bendSide(pathShape(pathFromD('M0 0 H100 M200 0 V100'))!)).toBe(0);
    // The shallow curve bends away from its normal; the lift to the upward stroke would outweigh it.
    expect(bendSide(pathShape(pathFromD('M0 0 Q50 -10 100 0 M200 0 V-100'))!)).toBe(-1);
  });
  test('a corner within a stroke is a bend', () => {
    // Right, then down: away from the normal, which is up the screen and then to the right.
    expect(bendSide(pathShape(pathFromD('M0 0 H100 V100'))!)).toBe(-1);
  });
});

describe('shiftTrack', () => {
  test('an arc shifted against its normal is the concentric arc that much smaller', () => {
    const inner = shiftTrack(top, -30)!;
    expect(inner.length).toBeCloseTo(Math.PI * 50, 2);
    for (const f of [0, 0.25, 0.5, 0.9, 1]) {
      const s = inner.at(f);
      expect(dist(s.point)).toBeCloseTo(50, 6);
      // Arc length is even along it: a fraction f is f of the way round from 9 o'clock.
      const angle = Math.atan2(s.point.x - center.x, center.y - s.point.y);
      expect(angle).toBeCloseTo(-Math.PI / 2 + f * Math.PI, 3);
      expect(s.normal.x * top.at(f).normal.x + s.normal.y * top.at(f).normal.y).toBeCloseTo(1, 6);
    }
  });

  test('carries on past its ends when asked, as the arc it follows does', () => {
    const inner = shiftTrack(top, -30)!;
    expect(dist(inner.at(1.1, { open: true }).point)).toBeCloseTo(50, 3);
    expect(inner.at(1.1).point.x).toBeCloseTo(inner.at(1).point.x, 9);
  });

  test("nearest answers in the shifted track's own fractions", () => {
    const inner = shiftTrack(bottom, -30)!;
    const p = inner.at(0.3).point;
    // Out along the radius, so the nearest point is the same one.
    const n = inner.nearest({ x: center.x + (p.x - center.x) * 1.2, y: center.y + (p.y - center.y) * 1.2 });
    expect(n.f).toBeCloseTo(0.3, 6);
    expect(n.distance).toBeCloseTo(10, 6);
    expect(inner.nearest(p).distance).toBeCloseTo(0, 6);
  });

  test('a shift that reaches the center of curvature folds the track, and gives null', () => {
    expect(shiftTrack(top, -79)).not.toBeNull();
    expect(shiftTrack(top, -80)).toBeNull();
    expect(shiftTrack(top, -120)).toBeNull();
    // Outward never folds.
    expect(shiftTrack(top, 500)).not.toBeNull();
  });

  test('an ellipse folds once the shift passes its tightest bend, not its smaller radius', () => {
    const e = ellipseShape({ center, radiusX: 90, radiusY: 40, start: 270, end: 90 });
    // The tightest bend is at the ends of the long axis: 40² / 90 ≈ 17.8.
    expect(shiftTrack(e, -15)).not.toBeNull();
    expect(shiftTrack(e, -25)).toBeNull();
  });

  test('a shift of 0 is the shape itself', () => {
    expect(shiftTrack(top, 0)).toBe(top);
  });
});

describe('shiftTrack past a closed shape\'s seam', () => {
  const ring = shiftTrack(ellipseShape({ center, radiusX: 100, radiusY: 50, start: 0, end: 0 }), 20)!;

  test('an open fraction past 1 goes round the shifted track again', () => {
    for (const f of [1.25, 1.5, -0.25]) {
      const past = ring.at(f, { open: true }).point;
      const same = ring.at(f - Math.floor(f)).point;
      expect(past.x).toBeCloseTo(same.x, 6);
      expect(past.y).toBeCloseTo(same.y, 6);
    }
  });

  test('an open nearest past the seam reports the lap it is on', () => {
    const p = ring.at(0.5).point;
    expect(ring.nearest(p, { open: true, about: 1.5 }).f).toBeCloseTo(1.5, 4);
  });
});

describe('shiftTrack open nearest past an end', () => {
  test('measures its distance to the track, not to the track carried on', () => {
    const moved = shiftTrack(lineShape({ x: 0, y: 0 }, { x: 100, y: 0 }), 10)!;
    const n = moved.nearest({ x: 130, y: -50 }, { open: true });
    expect(n.f).toBeCloseTo(1.3);
    expect(n.distance).toBeCloseTo(Math.hypot(30, 40));
  });
});

test('shifts disjoint strokes without counting travel between them', () => {
  for (const x of [0, 200]) {
    const shape = pathShape(pathFromD(`M0 0 H50 M${x} 50 h50`))!;
    const shifted = shiftTrack(shape, 5)!;
    expect(shifted.length).toBeCloseTo(100);
    expect(shifted.at(0.5).point).toEqual({ x: 50, y: -5 });
    expect(shifted.at(0.5, { side: 'after' }).point).toEqual({ x, y: 45 });
  }
});

test('projects onto the closest shifted stroke', () => {
  const shape = pathShape(pathFromD('M0 0 H10 M11 10 H21'))!;
  const shifted = shiftTrack(shape, 4)!;
  const foot = shifted.nearest({ x: 10.5, y: 4 });
  expect(foot.distance).toBeCloseTo(Math.hypot(0.5, 2));
  expect(shifted.at(foot.f, foot).point).toEqual({ x: 11, y: 6 });
});

describe('shiftTrack at corners', () => {
  const near = (p: { x: number; y: number }, q: { x: number; y: number }) => {
    expect(p.x).toBeCloseTo(q.x, 9);
    expect(p.y).toBeCloseTo(q.y, 9);
  };
  // Clockwise on screen, so the normal (left of travel) points out.
  const square = pathShape(pathFromD('M0 0 H100 V100 H0 Z'))!;

  test('a path reports its corners, the seam of a closed one at f = 1', () => {
    expect(square.corners!.map((c) => c.f)).toEqual([0.25, 0.5, 0.75, 1]);
  });

  test('an outward square parts at each corner: lifts that add no length, its ends apart, so it is open', () => {
    const out = shiftTrack(square, 5)!;
    expect(out.length).toBeCloseTo(400, 9);
    expect(out.closed).toBe(false);
    expect(out.lifts!.map((l) => l.f)).toEqual([0.25, 0.5, 0.75].map((f) => expect.closeTo(f, 9)));
    const lift = out.lifts![0]!;
    near(lift.before.point, { x: 100, y: -5 });
    near(lift.after.point, { x: 105, y: 0 });
    near(out.at(0).point, { x: 0, y: -5 });
    near(out.at(1).point, { x: -5, y: 0 });
    // Open, it carries on straight along its own ends rather than round the square.
    const past = out.at(1 + 10 / 400, { open: true }).point;
    expect(past.x).toBeCloseTo(-5, 9);
    expect(past.y).toBeCloseTo(-10, 9);
    const before = out.at(-10 / 400, { open: true }).point;
    expect(before.x).toBeCloseTo(-10, 9);
    expect(before.y).toBeCloseTo(-5, 9);
    expect(out.nearest({ x: -5, y: -10 }, { open: true }).f).toBeCloseTo(1 + 10 / 400, 9);
    // Drawn with no join across a corner.
    expect(trackShapeD(out)).toContain('L 100 -5 M 105 0');
  });

  test('an inward square folds at its corners, and gives null', () => {
    expect(shiftTrack(square, -5)).toBeNull();
  });

  test('an outward corner counts no diagonal as length', () => {
    const l = shiftTrack(pathShape(pathFromD('M0 0 H50 V50'))!, 10)!;
    expect(l.length).toBeCloseTo(100, 9);
    near(l.at(0.25).point, { x: 25, y: -10 });
    near(l.at(0.75).point, { x: 60, y: 25 });
  });

  test('a closed path with a smooth seam stays closed', () => {
    const ring = shiftTrack(pathShape(pathFromD('M0 -50 A50 50 0 0 1 0 50 A50 50 0 0 1 0 -50 Z'))!, 5)!;
    expect(ring.closed).toBe(true);
  });
});

describe('shiftTrack exactly at a center of curvature', () => {
  /** The radius of curvature of an ellipse of radii a by b at the point seen `deg` clockwise from 12 o'clock. */
  const radiusAt = (a: number, b: number, deg: number) => {
    const r = (deg * Math.PI) / 180;
    const t = Math.atan2(b * Math.sin(r), a * Math.cos(r));
    return Math.hypot(a * Math.cos(t), b * Math.sin(t)) ** 3 / (a * b);
  };

  test('an ellipse whose sweep holds its tight vertex folds once the shift reaches b² / a there', () => {
    // 30 to 150 o'clock-degrees passes 3 o'clock, where the radius of curvature is 50² / 100 = 25.
    const e = ellipseShape({ center, radiusX: 100, radiusY: 50, start: 30, end: 150 });
    expect(shiftTrack(e, -24.99)).not.toBeNull();
    expect(shiftTrack(e, -25)).toBeNull();
    expect(shiftTrack(e, -25.01)).toBeNull();
  });

  test('the upper half of an ellipse folds at its ends, exactly at b² / a', () => {
    const e = ellipseShape({ center, radiusX: 100, radiusY: 50, start: 270, end: 90 });
    expect(shiftTrack(e, -24.99)).not.toBeNull();
    expect(shiftTrack(e, -25)).toBeNull();
  });

  test('an ellipse whose sweep misses its tight vertex folds at the tighter of its ends', () => {
    const e = ellipseShape({ center, radiusX: 100, radiusY: 50, start: 300, end: 60 });
    const r = radiusAt(100, 50, 60);
    expect(r).toBeGreaterThan(25);
    expect(shiftTrack(e, -r * (1 - 1e-6))).not.toBeNull();
    expect(shiftTrack(e, -r)).toBeNull();
    expect(shiftTrack(e, -r * (1 + 1e-6))).toBeNull();
  });

  test('a path is held to the radius of curvature of its own curves', () => {
    // A quadratic from (0,0) with its control at (50,-50) to (100,0): tightest at its apex, where the radius is 50.
    const q = pathShape(pathFromD('M0 0 Q50 -50 100 0'))!;
    expect(shiftTrack(q, -49.99)).not.toBeNull();
    expect(shiftTrack(q, -50)).toBeNull();
    // Outward it bends away from the shift, and never folds.
    expect(shiftTrack(q, 500)).not.toBeNull();
  });
});

describe('shiftTrack past the ends of a shape that goes on', () => {
  const span = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);

  test('past a shifted partial ellipse, open stations stay spaced by its own length, and a lap comes back round', () => {
    const quarter = ellipseShape({ center, radiusX: 100, radiusY: 50, start: 0, end: 90 });
    const out = shiftTrack(quarter, 20)!;
    const c = out.continuation!;
    expect(c.kind).toBe('periodic');
    const lap = c.kind === 'periodic' ? c.period : NaN;
    const step = 0.01;
    for (const f of [1, 1.5, 2.2, 3, lap - step]) {
      expect(span(out.at(f, { open: true }).point, out.at(f + step, { open: true }).point)).toBeCloseTo(step * out.length, 1);
    }
    for (const f of [0, 0.4, 1]) {
      const a = out.at(f, { open: true }).point;
      const b = out.at(f + lap, { open: true }).point;
      expect(span(a, b)).toBeLessThan(1e-6);
    }
    // Every station past the end lies 20 out from the ellipse.
    const whole = ellipseShape({ center, radiusX: 100, radiusY: 50, start: 0, end: 0 });
    for (const f of [1.5, 2, 3.5]) expect(whole.nearest(out.at(f, { open: true }).point).distance).toBeCloseTo(20, 3);
  });

  test("a shifted slice carries on along the path it was cut from, and an open nearest finds it there", () => {
    const slice = trackSlice(pathShape(pathFromD('M0 0 H100 M100 200 V300'))!, 0, 0.25);
    const moved = shiftTrack(slice, 5)!;
    const p = moved.at(3, { open: true }).point;
    expect(p.x).toBeCloseTo(105, 6);
    expect(p.y).toBeCloseTo(250, 6);
    const n = moved.nearest({ x: 105, y: 250 }, { open: true });
    expect(n.f).toBeCloseTo(3, 4);
    // Its distance is to the bounded track.
    expect(n.distance).toBeCloseTo(Math.hypot(55, 255), 4);
  });

  test('open at and nearest round-trip on a shifted slice of a cornered path, which holds where it would fold', () => {
    // Right, down (turning away from the shift: a lift), right again (turning toward it: a fold).
    const slice = trackSlice(pathShape(pathFromD('M0 0 H100 V100 H200'))!, 0, 0.2);
    const moved = shiftTrack(slice, 5)!;
    expect(moved.length).toBeCloseTo(60, 9);
    for (const [f, x, y] of [[1.5, 90, -5], [2.5, 105, 50], [3, 105, 80]] as const) {
      const q = moved.at(f, { open: true }).point;
      expect(q.x).toBeCloseTo(x, 6);
      expect(q.y).toBeCloseTo(y, 6);
      expect(moved.nearest(q, { open: true }).f).toBeCloseTo(f, 4);
    }
    const c = moved.continuation!;
    expect(c).toMatchObject({ kind: 'stretch', beyondEnd: 'hold' });
    for (const f of [10 / 3, 4, 9]) {
      const q = moved.at(f, { open: true }).point;
      expect(q.x).toBeCloseTo(105, 6);
      expect(q.y).toBeCloseTo(100, 6);
    }
    expect(moved.nearest({ x: 105, y: 400 }, { open: true }).f).toBeCloseTo(10 / 3, 4);
  });

  test('a shifted narrow arc of an ellipse carries on until it would fold, then holds there', () => {
    // Round the top the radius of curvature is 200; toward either tip it falls to 25, below the shift.
    const top = ellipseShape({ center, radiusX: 100, radiusY: 50, start: 350, end: 10 });
    const inner = shiftTrack(top, -30)!;
    expect(inner).not.toBeNull();
    const c = inner.continuation!;
    expect(c).toMatchObject({ kind: 'stretch', beyondStart: 'hold', beyondEnd: 'hold' });
    const to = c.kind === 'stretch' ? c.to : NaN;
    const from = c.kind === 'stretch' ? c.from : NaN;
    expect(to).toBeGreaterThan(1);
    expect(from).toBeLessThan(0);
    const end = inner.at(to, { open: true }).point;
    for (const f of [to + 0.5, to + 50]) expect(span(inner.at(f, { open: true }).point, end)).toBeLessThan(1e-9);
    // It holds at the center of curvature of the point of the ellipse whose radius of curvature has fallen to 30.
    let best = { t: 0, miss: Infinity };
    for (let i = 0; i < 100_000; i++) {
      const t = (i / 100_000) * 2 * Math.PI;
      const k = Math.hypot(100 * Math.cos(t), 50 * Math.sin(t));
      // The point 30 in from (100 sin t, -50 cos t), along the inward normal.
      const x = center.x + 100 * Math.sin(t) - (30 * 50 * Math.sin(t)) / k;
      const y = center.y - 50 * Math.cos(t) + (30 * 100 * Math.cos(t)) / k;
      const miss = Math.hypot(x - end.x, y - end.y);
      if (miss < best.miss) best = { t, miss };
    }
    expect(best.miss).toBeLessThan(1e-3);
    const radius = Math.hypot(100 * Math.cos(best.t), 50 * Math.sin(best.t)) ** 3 / (100 * 50);
    expect(radius).toBeCloseTo(30, 1);
    expect(inner.nearest({ x: center.x + 500, y: center.y }, { open: true }).f).toBeCloseTo(to, 6);
  });
});
