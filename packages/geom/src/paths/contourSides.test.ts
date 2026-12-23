import { describe, expect, it } from 'vitest';
import { lineSegment, type CubicSegment } from './cubicContours';
import { contourBordersNoFill, outsideSide } from './contourSides';

const square = (s: number): CubicSegment[] =>
  [lineSegment(0, 0, s, 0), lineSegment(s, 0, s, s), lineSegment(s, s, 0, s), lineSegment(0, s, 0, 0)];

describe('outsideSide', () => {
  it('finds the side of a hole drawn as one closed curve', () => {
    const loop: CubicSegment = { c: [50, 30, 90, 90, 10, 90, 50, 30], line: false };
    const back: CubicSegment = { c: [50, 30, 10, 90, 90, 90, 50, 30], line: false };
    const sides = [loop, back].map((seg) => outsideSide([square(100), [seg]], 1));
    expect(sides.filter((s) => s !== null)).toHaveLength(1);
  });

  it('answers null for a contour whose longest segment has no tangent at its middle', () => {
    const cusp: CubicSegment = { c: [0, 0, 10, 0, 10, 0, 0, 0], line: false };
    expect(outsideSide([square(100), [cusp]], 1)).toBeNull();
  });
});

describe('outsideSide beside a nearby boundary', () => {
  it('finds the outside of a hole thinner than its first probe', () => {
    const outer = [lineSegment(0, 0, 2000, 0), lineSegment(2000, 0, 2000, 100), lineSegment(2000, 100, 0, 100), lineSegment(0, 100, 0, 0)];
    const hole = [lineSegment(10, 10, 10, 10.05), lineSegment(10, 10.05, 1010, 10.05), lineSegment(1010, 10.05, 1010, 10), lineSegment(1010, 10, 10, 10)];
    // Its longest edge runs +x along y = 10.05, so the unfilled hole lies to its right ([ty, -tx], toward y = 10).
    expect(outsideSide([outer, hole], 1)).toBe(1);
  });

  it('finds the outside of a thin contour beside a separate one its first probe reaches', () => {
    const thin = [lineSegment(0, 0, 100, 0), lineSegment(100, 0, 100, 0.004), lineSegment(100, 0.004, 0, 0.004), lineSegment(0, 0.004, 0, 0)];
    const other = [lineSegment(40, -0.02, 60, -0.02), lineSegment(60, -0.02, 60, -0.005), lineSegment(60, -0.005, 40, -0.005), lineSegment(40, -0.005, 40, -0.02)];
    // Its longest edge runs +x along y = 0, so its outside lies to the right ([ty, -tx], toward y < 0).
    expect(outsideSide([thin, other], 0)).toBe(1);
  });

  it.each([0.01, 0.008])('finds the outside of a contour %s thick whose far probes all land in its neighbor', (h) => {
    const thin = [lineSegment(0, 0, 1000, 0), lineSegment(1000, 0, 1000, h), lineSegment(1000, h, 0, h), lineSegment(0, h, 0, 0)];
    const other = [lineSegment(400, -0.2, 600, -0.2), lineSegment(600, -0.2, 600, -0.005), lineSegment(600, -0.005, 400, -0.005), lineSegment(400, -0.005, 400, -0.2)];
    expect(outsideSide([thin, other], 0)).toBe(1);
  });
});

describe('contourBordersNoFill', () => {
  it('reads the space beside the contour, not a neighbor a little way off', () => {
    const there = lineSegment(0, 0, 1000, 0), back = lineSegment(1000, 0, 0, 0);
    const other = [lineSegment(400, -0.2, 600, -0.2), lineSegment(600, -0.2, 600, -0.005), lineSegment(600, -0.005, 400, -0.005), lineSegment(400, -0.005, 400, -0.2)];
    expect(contourBordersNoFill([[there, back], other], 0)).toBe(true);
    expect(contourBordersNoFill([square(100), other], 0)).toBe(false);
  });
});
