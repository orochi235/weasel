import { describe, expect, it } from 'vitest';
import { nurbs } from './nurbs';

describe('nurbs curvature at the ends', () => {
  // Four anchors on clamped knots are one cubic Bezier, whose end curvature is
  // (2/3) * |(P1 - P0) x (P2 - P1)| / |P1 - P0|³ = (2/3) * 9 / 27 = 2/9.
  const anchors = [{ x: 0, y: 0 }, { x: 3, y: 0 }, { x: 3, y: 3 }, { x: 0, y: 3 }];

  it('matches the Bezier end curvature at t = 0 and t = 1', () => {
    expect(nurbs.curvatureAt(anchors, 0)).toBeCloseTo(2 / 9, 12);
    expect(nurbs.curvatureAt(anchors, 1)).toBeCloseTo(2 / 9, 12);
  });
});

describe('nurbs curvature with uneven weights', () => {
  const anchors = [{ x: 0, y: 0 }, { x: 0, y: 100, weight: 0.001 }, { x: 100, y: 100 }, { x: 100, y: 0 }];

  it('is the curvature at the end itself', () => {
    expect(nurbs.curvatureAt(anchors, 0)).toBeCloseTo(-600 / 0.09, 6);
    expect(nurbs.curvatureAt([...anchors].reverse(), 1)).toBeCloseTo(600 / 0.09, 6);
  });

  it('agrees with a fine difference inside, at any count of anchors', () => {
    const pts = [[0, 0], [30, 90], [120, 80], [150, -20], [260, 10], [300, 120]];
    for (let n = 3; n <= pts.length; n++) {
      const curve = pts.slice(0, n).map(([x, y], i) => ({ x, y, weight: [1, 3, 0.4][i % 3] }));
      for (const t of [0.1, 0.37, 0.61, 0.9]) {
        const h = 1e-4;
        const [a, b, c] = [t - h, t, t + h].map((u) => nurbs.evaluate(curve, u));
        const dx = (c.x - a.x) / (2 * h), dy = (c.y - a.y) / (2 * h);
        const ddx = (c.x - 2 * b.x + a.x) / (h * h), ddy = (c.y - 2 * b.y + a.y) / (h * h);
        expect(nurbs.curvatureAt(curve, t)).toBeCloseTo((dx * ddy - dy * ddx) / Math.hypot(dx, dy) ** 3, 4);
      }
    }
    expect(nurbs.curvatureAt([{ x: 0, y: 0, weight: 3 }, { x: 50, y: 70 }], 0.3)).toBeCloseTo(0, 12);
  });
});

it('measures curvature against the active knot span', () => {
  const anchors = [[0, 0], [0.01, 0], [0.02, 0.01], [0.03, 0.02], [0.04, 0.03], [0.05, 0.04], [0.06, 0.05]]
    .map(([x, y]) => ({ x, y }));
  const far = [...anchors.slice(0, -1), { x: 1e6, y: 0 }];
  expect(nurbs.curvatureAt(far, 0)).toBeCloseTo(100 / 3, 10);
  expect(nurbs.curvatureAt(far, 0)).toBe(nurbs.curvatureAt(anchors, 0));
});

it('preserves the same rational curve under a common weight scale', () => {
  const anchors = [
    { x: 0, y: 0, weight: 1 },
    { x: 20, y: 30, weight: 2 },
    { x: 80, y: 0, weight: 4 },
  ];
  const baseline = nurbs.prepare(anchors);
  const path = nurbs.toPath(anchors);
  for (const scale of [2 ** -30, 2 ** 30]) {
    const scaled = anchors.map((anchor) => ({ ...anchor, weight: anchor.weight * scale }));
    const curve = nurbs.prepare(scaled);
    expect(curve.pointAt(0.5)).toEqual(baseline.pointAt(0.5));
    expect(curve.tangentAt(0.5)).toEqual(baseline.tangentAt(0.5));
    expect(curve.curvatureAt(0.5)).toEqual(baseline.curvatureAt(0.5));
    expect(nurbs.toPath(scaled)).toEqual(path);
  }
});
