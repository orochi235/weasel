import { describe, expect, it } from 'vitest';
import { cubicPointAt, splitCubicPoints, type Point } from './cubicMath';
import { fitCubicThroughDeletion } from './spanFit';
import type { PenAnchor } from './anchors';

/** Largest distance from `r` of any point on the cubic, from a circle at the origin. */
function worstRadialError(p0: Point, p1: Point, p2: Point, p3: Point, r: number): number {
  let worst = 0;
  for (let i = 0; i <= 64; i++) {
    const q = cubicPointAt(p0, p1, p2, p3, i / 64);
    worst = Math.max(worst, Math.abs(Math.hypot(q.x, q.y) - r));
  }
  return worst;
}

describe('fitCubicThroughDeletion', () => {
  it('gives back the original cubic when the anchor came from splitting it', () => {
    const p0 = { x: 0, y: 0 }, p1 = { x: 10, y: 40 }, p2 = { x: 70, y: 50 }, p3 = { x: 100, y: 0 };
    const { left, right } = splitCubicPoints(p0, p1, p2, p3, 0.4);
    const { c1, c2 } = fitCubicThroughDeletion(
      { ...p0, outHandle: left[1] },
      { ...left[3], inHandle: left[2], outHandle: right[1] },
      { ...p3, inHandle: right[2] },
    );
    expect(c1.x).toBeCloseTo(p1.x, 1);
    expect(c1.y).toBeCloseTo(p1.y, 1);
    expect(c2.x).toBeCloseTo(p2.x, 1);
    expect(c2.y).toBeCloseTo(p2.y, 1);
  });

  it('gives back the original cubic when the split was near either end', () => {
    const p0 = { x: 0, y: 0 }, p1 = { x: 10, y: 40 }, p2 = { x: 70, y: 50 }, p3 = { x: 100, y: 0 };
    for (const t of [0.01, 0.99]) {
      const { left, right } = splitCubicPoints(p0, p1, p2, p3, t);
      const { c1, c2 } = fitCubicThroughDeletion(
        { ...p0, outHandle: left[1] },
        { ...left[3], inHandle: left[2], outHandle: right[1] },
        { ...p3, inHandle: right[2] },
      );
      expect(Math.hypot(c1.x - p1.x, c1.y - p1.y)).toBeLessThan(0.01);
      expect(Math.hypot(c2.x - p2.x, c2.y - p2.y)).toBeLessThan(0.01);
    }
  });

  it('gives back the original cubic when it was split at a cusp near either end', () => {
    // (3(64t - 1)^2, (64t - 1)^3) / 1024: the derivative is zero at t = 1/64, so both handles there sit on the anchor.
    const cusp: [Point, Point, Point, Point] = [
      { x: 3 / 1024, y: -1 / 1024 }, { x: -125 / 1024, y: 63 / 1024 }, { x: 3843 / 1024, y: -3969 / 1024 }, { x: 11907 / 1024, y: 250047 / 1024 },
    ];
    for (const [[p0, p1, p2, p3], t] of [[cusp, 1 / 64], [[cusp[3], cusp[2], cusp[1], cusp[0]], 63 / 64]] as const) {
      const { left, right } = splitCubicPoints(p0, p1, p2, p3, t);
      const { c1, c2 } = fitCubicThroughDeletion(
        { ...p0, outHandle: left[1] },
        { ...left[3], inHandle: left[2], outHandle: right[1] },
        { ...p3, inHandle: right[2] },
      );
      expect(Math.hypot(c1.x - p1.x, c1.y - p1.y)).toBeLessThan(1e-6);
      expect(Math.hypot(c2.x - p2.x, c2.y - p2.y)).toBeLessThan(1e-6);
    }
  });

  it('gives back the original cubic when a handle sat on its end', () => {
    const p0 = { x: 0, y: 0 }, p1 = { x: 0, y: 0 }, p2 = { x: 0, y: 10 }, p3 = { x: 10, y: 10 };
    const { left, right } = splitCubicPoints(p0, p1, p2, p3, 0.5);
    const { c1, c2 } = fitCubicThroughDeletion(
      { ...p0, outHandle: left[1] },
      { ...left[3], inHandle: left[2], outHandle: right[1] },
      { ...p3, inHandle: right[2] },
    );
    expect(Math.hypot(c1.x - p1.x, c1.y - p1.y)).toBeLessThan(1e-9);
    expect(Math.hypot(c2.x - p2.x, c2.y - p2.y)).toBeLessThan(1e-6);
  });

  it('keeps a half circle round when its middle anchor goes', () => {
    // Two quarter arcs of a radius-100 circle, from (100, 0) through (0, 100) to (-100, 0).
    const k = 100 * 0.5523;
    const prev: PenAnchor = { x: 100, y: 0, outHandle: { x: 100, y: k } };
    const removed: PenAnchor = { x: 0, y: 100, inHandle: { x: k, y: 100 }, outHandle: { x: -k, y: 100 } };
    const next: PenAnchor = { x: -100, y: 0, inHandle: { x: -100, y: k } };
    const { c1, c2 } = fitCubicThroughDeletion(prev, removed, next);
    expect(worstRadialError(prev, c1, c2, next, 100)).toBeLessThan(10);
  });

  it('keeps the directions the curve leaves and arrives with', () => {
    const { c1, c2 } = fitCubicThroughDeletion(
      { x: 0, y: 0, outHandle: { x: 0, y: 5 } },
      { x: 50, y: 30, inHandle: { x: 30, y: 30 }, outHandle: { x: 70, y: 30 } },
      { x: 100, y: 0, inHandle: { x: 100, y: 5 } },
    );
    expect(c1.x).toBeCloseTo(0, 6);
    expect(c1.y).toBeGreaterThan(5);
    expect(c2.x).toBeCloseTo(100, 6);
    expect(c2.y).toBeGreaterThan(5);
  });
});

it('recovers a split cubic whose nonzero handle is short relative to its chord', () => {
  const p0 = { x: 0, y: 0 }, p1 = { x: 0, y: 0.01 }, p2 = { x: 50000, y: 5000 }, p3 = { x: 100000, y: 0 };
  const { left, right } = splitCubicPoints(p0, p1, p2, p3, 0.5);
  const { c1, c2 } = fitCubicThroughDeletion(
    { ...p0, outHandle: left[1] },
    { ...left[3], inHandle: left[2], outHandle: right[1] },
    { ...p3, inHandle: right[2] },
  );
  expect(c1.y).toBeCloseTo(p1.y, 8);
  expect(c2).toEqual(p2);
});
