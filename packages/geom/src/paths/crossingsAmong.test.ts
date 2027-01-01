import { describe, expect, it } from 'vitest';
import { cubicEvalAt } from '../curve';
import { crossingsAmong } from './crossingsAmong';
import { lineSegment, splitSegment, type CubicSegment } from './cubicContours';
import { pathToCubicContours } from './cubicContours';
import { overlapCuts, type Cut } from './straightOverlaps';
import { pathFromD } from './pathFromD';
import { straightRun } from './straightCubic';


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

describe('crossingsAmong on two bent cubics', () => {
  const bent = (...c: CubicSegment['c']): CubicSegment => ({ c, line: false });
  const shifted = ({ c }: CubicSegment, by: number) => bent(...(c.map((v) => v + by) as CubicSegment['c']));
  const reversed = ({ c }: CubicSegment) => bent(c[6], c[7], c[4], c[5], c[2], c[3], c[0], c[1]);
  /** `y = k x³` from x = -1 to 2, which crosses the x axis along it at t = 1/3. */
  const inflecting = (k: number) => bent(-1, -k, 0, 2 * k, 1, -4 * k, 2, 8 * k);

  it('reports none between curves that run along each other', () => {
    const arch = bent(0, 0, 0, 100, 100, 100, 100, 0);
    const lopsided = bent(0, 0, 10, 90, 70, 140, 100, 30);
    for (const c of [arch, lopsided]) {
      expect(crossingsAmong([c, c])).toEqual([]);
      expect(crossingsAmong([c, reversed(c)])).toEqual([]);
    }
  });

  it('reports none between curves that come close without meeting', () => {
    expect(crossingsAmong([
      bent(0, 0, 1000, 0.002, 2000, 0.002, 3000, 0),
      bent(1000, -0.0001, 1300, 0.0002, 1700, -0.0002, 2000, 0.0001),
    ])).toEqual([]);
    const lower = parabola(0, 16, (x) => x * x, (x) => 2 * x);
    const upper = parabola(0.5, 16.5, (x) => x * x + 1e-5, (x) => 2 * x);
    expect(crossingsAmong([lower, upper])).toEqual([]);
  });

  it('finds a crossing on a straight cubic that slows to a stop partway', () => {
    const slowing = bent(0, 0, 100, 0, 0, 0, 100, 0);
    const across = bent(50.001, -50, 60.001, -25, 40.001, 25, 50.001, 50);
    for (const by of [0, 1e6]) {
      const [x, ...rest] = crossingsAmong([shifted(slowing, by), shifted(across, by)]);
      expect(rest).toEqual([]);
      expect(x!.t).toBeCloseTo(0.5, 9);
      expect(cubicEvalAt(...slowing.c, x!.s)[0]).toBeCloseTo(50.001, 6);
    }
  });

  it('tells curves that cross with one tangent from curves that touch', () => {
    for (const by of [0, 1e4]) {
      const [x, ...rest] = crossingsAmong([shifted(inflecting(1), by), shifted(inflecting(-0.5), by)]);
      expect(rest).toEqual([]);
      expect(x!.s).toBeCloseTo(1 / 3, 3);
      expect(x!.t).toBeCloseTo(1 / 3, 3);
      const up = parabola(-1, 2, (v) => v * v, (v) => 2 * v), down = parabola(-1, 2, (v) => -v * v, (v) => -2 * v);
      expect(crossingsAmong([shifted(up, by), shifted(down, by)])).toEqual([]);
    }
  });

  it('finds where one curve ends on the inside of another', () => {
    const arch = bent(0, 0, 0, 100, 100, 100, 100, 0);
    const [ex, ey] = cubicEvalAt(...arch.c, 0.3);
    for (const [x, y] of [[-50, 150], [60, 10]]) {
      const crossings = crossingsAmong([bent(x!, y!, x! + 10, y!, ex + (x! - ex) / 3, ey + 5, ex, ey), arch]);
      expect(crossings).toHaveLength(1);
      expect(crossings[0]!.s).toBeCloseTo(1, 9);
      expect(crossings[0]!.t).toBeCloseTo(0.3, 9);
    }
  });
});

it('classifies rounded line–cubic crossings and tangencies in either direction', () => {
  const cases: { line: [number, number, number, number]; c: CubicSegment['c']; hit: number[] }[] = [
    { line: [0, 0, 6, 8], c: [3, 1, 4, 1, 4, 2, 3, 4], hit: [0.5, 1] },
    { line: [0, 0, 2, 10], c: [1, 5, 1, 6, 2, 14, 4, 23], hit: [0.5, 0] },
    { line: [0, 0, 1, 6], c: [0, 3, 0, 5, 2, 7, 2, 9], hit: [1, 0.5] },
    { line: [0, 0, 3, 0], c: [0, 12, 1, -24, 2, 21, 3, 147], hit: [] },
  ];
  for (const { line: [ax, ay, bx, by], c, hit } of cases) {
    const [x0, y0, x1, y1, x2, y2, x3, y3] = c;
    const reversed: CubicSegment['c'] = [x3, y3, x2, y2, x1, y1, x0, y0];
    for (const flipLine of [false, true]) {
      for (const flipCurve of [false, true]) {
        const line = flipLine ? lineSegment(bx, by, ax, ay) : lineSegment(ax, ay, bx, by);
        const found = crossingsAmong([line, { c: flipCurve ? reversed : c, line: false }]);
        expect(found).toHaveLength(hit.length / 2);
        if (hit.length > 0) {
          expect(found[0].s).toBeCloseTo(flipLine ? 1 - hit[0] : hit[0], 12);
          expect(found[0].t).toBeCloseTo(flipCurve ? 1 - hit[1] : hit[1], 12);
        }
      }
    }
  }
});

it('recognizes straight decimal controls within their storage frame', () => {
  const path = pathFromD('M0 0 C0.1 0.3 0.2 0.6 1 3');
  const segment = pathToCubicContours(path)[0].segs[0];
  expect(straightRun(segment, { x: 0, y: 0 })).not.toBeNull();
  const translated: CubicSegment = {
    ...segment, c: [1e6, 0, 1e6 + 0.1, 0.31, 1e6 + 0.2, 0.6, 1e6 + 1, 3],
  };
  expect(straightRun(translated, { x: 1e6, y: 0 })).toBeNull();
});

it('cuts both passes of a straight cubic at the ends of an overlapping edge', () => {
  const cuts: Cut[][] = [[], []];
  const shared = overlapCuts([
    { line: false, c: [0, 0, 120, 0, 120, 0, 0, 0] },
    lineSegment(20, 0, 40, 0),
  ], cuts, 1e-9);
  expect(shared(0, 1)).toBe(true);
  expect(cuts[0].filter(({ p }) => p[0] === 20)).toHaveLength(2);
  expect(cuts[0].filter(({ p }) => p[0] === 40)).toHaveLength(2);
  expect(cuts[0].some(({ t }) => t === 0.5)).toBe(true);
});

it('cuts the other branch of a loop outside a coincident stretch', () => {
  const loop: CubicSegment = { c: [18, -9, -14, 13, -14, -13, 18, 9], line: false };
  const [half] = splitSegment(loop, 0.5);
  const [a, b, c, d, e, f, g, h] = half.c;
  const reversed: CubicSegment = { c: [g, h, e, f, c, d, a, b], line: false };
  for (const copy of [half, reversed]) {
    for (const ordered of [[loop, copy], [copy, loop]]) {
      const cuts: Cut[][] = [[], []];
      overlapCuts(ordered, cuts, 1e-9);
      for (const list of cuts) {
        expect(list.some(({ p }) => Math.hypot(...p) < 1e-8)).toBe(true);
      }
    }
  }
});

it('counts transverse but not tangent endpoints on straight edges', () => {
  const line = lineSegment(-20, 0, 20, 0);
  const tangent: CubicSegment = { c: [-10, 10, -8, 10, -5, 0, 0, 0], line: false };
  const transverse: CubicSegment = { c: [-10, 10, -8, 10, -5, 5, 0, 0], line: false };
  expect(crossingsAmong([line, tangent])).toEqual([]);
  expect(crossingsAmong([line, transverse])).toEqual([{ a: 0, b: 1, s: 0.5, t: 1 }]);
});
