import { describe, expect, it } from 'vitest';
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
});
