import { describe, expect, it } from 'vitest';
import { cubicEvalAt } from '../curve';
import { crossingsAmong } from './crossingsAmong';
import { lineSegment, type CubicSegment } from './cubicContours';

/** The parabola `y = f(x)` from `x0` to `x1`, `x` linear in t, as the cubic its quadratic elevates to. */
function parabola(x0: number, x1: number, f: (x: number) => number, df: (x: number) => number): CubicSegment {
  const xm = (x0 + x1) / 2, y0 = f(x0), y1 = f(x1), ym = y0 + df(x0) * (xm - x0);
  return {
    c: [x0, y0, x0 + (2 / 3) * (xm - x0), y0 + (2 / 3) * (ym - y0), x1 + (2 / 3) * (xm - x1), y1 + (2 / 3) * (ym - y1), x1, y1],
    line: false,
  };
}

describe('crossingsAmong', () => {
  it('finds perpendicular crossings even when both parameters are close to distinct endpoints', () => {
    const crossings = crossingsAmong([
      lineSegment(-0.5, 0, 9_999_999.5, 0),
      lineSegment(0, -0.5, 0, 9_999_999.5),
    ]);
    expect(crossings).toEqual([{ a: 0, b: 1, s: 5e-8, t: 5e-8 }]);
    expect(crossingsAmong([
      lineSegment(0, 0, 1e-10, 0),
      lineSegment(5e-11, -5e-11, 5e-11, 5e-11),
    ])).toEqual([{ a: 0, b: 1, s: 0.5, t: 0.5 }]);
  });

  it('keeps both crossings of a shallow or doubling-back cubic', () => {
    const arch: CubicSegment = { c: [0, -1e-5, 33, 1e-5, 67, 1e-5, 100, -1e-5], line: false };
    const doubled: CubicSegment = { c: [0, 0, 10, 0, 10, 0, 1, 0], line: false };
    expect(crossingsAmong([arch, lineSegment(0, 0, 100, 0)])).toHaveLength(2);
    expect(crossingsAmong([doubled, lineSegment(5, -1, 5, 1)])).toHaveLength(2);
  });

  it('finds two crossings that fall between neighboring samples of the curve', () => {
    const dip = parabola(0, 16, (x) => (x - 8.5) ** 2, (x) => 2 * (x - 8.5));
    const xs = crossingsAmong([dip, lineSegment(8, 0.1, 9, 0.1)]).map((x) => x.s * 16);
    expect(xs).toHaveLength(2);
    expect(xs[0]).toBeCloseTo(8.5 - Math.sqrt(0.1), 9);
    expect(xs[1]).toBeCloseTo(8.5 + Math.sqrt(0.1), 9);
  });

  it('reports no crossing between curves that never meet, however their chords cross', () => {
    const lower = parabola(0, 16, (x) => x * x, (x) => 2 * x);
    const upper = parabola(0.5, 16.5, (x) => x * x + 0.1, (x) => 2 * x);
    expect(crossingsAmong([lower, upper])).toEqual([]);
  });

  it('finds where a cubic crosses itself, as a crossing of the segment with itself', () => {
    const [x] = crossingsAmong([{ c: [36, 0, -28, 12, -28, -40, 36, 36], line: false }]);
    expect(x).toMatchObject({ a: 0, b: 0 });
    expect(x!.s).toBeCloseTo(0.25, 9);
    expect(x!.t).toBeCloseTo(0.75, 9);
  });
});

it('excludes an interior touch that stays on the same side of a line', () => {
  expect(crossingsAmong([lineSegment(0, 0, 12, 0), { c: [0, 3, 4, -1, 8, -1, 12, 3], line: false }])).toEqual([]);
});

it('finds shallow crossings against a straight cubic at its own parameter', () => {
  const arch: CubicSegment = { c: [0, -1e-5, 33, 1e-5, 67, 1e-5, 100, -1e-5], line: false };
  const straight: CubicSegment = { c: [0, 0, 25, 0, 75, 0, 100, 0], line: false };
  for (const [a, b] of [[arch, straight], [straight, arch]]) {
    const hits = crossingsAmong([a, b]);
    expect(hits).toHaveLength(2);
    for (const { s, t } of hits) expect(cubicEvalAt(...a.c, s)[0]).toBeCloseTo(cubicEvalAt(...b.c, t)[0], 10);
  }
});
