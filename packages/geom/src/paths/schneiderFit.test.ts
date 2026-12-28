import { describe, it, expect } from 'vitest';
import { fitCubicWithTangents, schneiderFit } from './schneiderFit';
import { PATH_C, PATH_M, PATH_CMD_LENGTHS } from '../commands';
import type { PolygonPath } from '../path';

describe('schneiderFit — degenerate inputs', () => {
  it('returns an empty polygon path when samples is empty', () => {
    const out = schneiderFit([], 1) as PolygonPath;
    expect(out.kind).toBe('polygon');
    expect(out.commands.length).toBe(0);
    expect(out.coords.length).toBe(0);
  });

  it('returns a single-anchor path when samples has one point', () => {
    const out = schneiderFit([{ x: 5, y: 5 }], 1) as PolygonPath;
    expect(out.kind).toBe('polygon');
    expect(Array.from(out.commands)).toEqual([PATH_M]);
    expect(Array.from(out.coords)).toEqual([5, 5]);
  });

  it('returns a degenerate cubic when samples has exactly two points', () => {
    const out = schneiderFit([{ x: 0, y: 0 }, { x: 10, y: 0 }], 1) as PolygonPath;
    expect(out.kind).toBe('polygon');
    // M (0,0) + C (cp1, cp2, end)
    expect(Array.from(out.commands)).toEqual([PATH_M, PATH_C]);
    expect(out.coords[0]).toBe(0);
    expect(out.coords[1]).toBe(0);
    // end of cubic is the last sample
    expect(out.coords[6]).toBe(10);
    expect(out.coords[7]).toBe(0);
  });
});

function maxErrorAgainstCubic(
  samples: ReadonlyArray<{ x: number; y: number }>,
  path: PolygonPath,
): number {
  // Walk the path; for each C segment, sample t∈[0,1] at 64 steps and
  // compute max distance from any sample whose chord position falls in
  // that segment. Simple, but adequate for test assertions.
  const segs = readSegments(path);
  let max = 0;
  for (const p of samples) {
    let best = Infinity;
    for (const seg of segs) {
      for (let i = 0; i <= 200; i++) {
        const t = i / 200;
        const u = 1 - t;
        const x = u*u*u*seg.a.x + 3*u*u*t*seg.cp1.x + 3*u*t*t*seg.cp2.x + t*t*t*seg.b.x;
        const y = u*u*u*seg.a.y + 3*u*u*t*seg.cp1.y + 3*u*t*t*seg.cp2.y + t*t*t*seg.b.y;
        const d = Math.hypot(p.x - x, p.y - y);
        if (d < best) best = d;
      }
    }
    if (best > max) max = best;
  }
  return max;
}

interface CubicSeg {
  a: { x: number; y: number };
  cp1: { x: number; y: number };
  cp2: { x: number; y: number };
  b: { x: number; y: number };
}

function readSegments(p: PolygonPath): CubicSeg[] {
  const segs: CubicSeg[] = [];
  let last = { x: 0, y: 0 };
  let ci = 0;
  for (let i = 0; i < p.commands.length; i++) {
    const cmd = p.commands[i];
    const n = PATH_CMD_LENGTHS[cmd] ?? NaN;
    if (cmd === 0 /* M */) {
      last = { x: p.coords[ci], y: p.coords[ci + 1] };
    } else if (cmd === 2 /* C */) {
      const cp1 = { x: p.coords[ci], y: p.coords[ci + 1] };
      const cp2 = { x: p.coords[ci + 2], y: p.coords[ci + 3] };
      const b = { x: p.coords[ci + 4], y: p.coords[ci + 5] };
      segs.push({ a: last, cp1, cp2, b });
      last = b;
    }
    ci += n;
  }
  return segs;
}

describe('schneiderFit — single-segment fits', () => {
  it('fits a gentle arc within tolerance with one cubic', () => {
    // Quarter arc, radius 100, sampled at 16 evenly-spaced angles
    const samples: { x: number; y: number }[] = [];
    for (let i = 0; i <= 16; i++) {
      const t = (i / 16) * (Math.PI / 2);
      samples.push({ x: 100 * Math.cos(t), y: 100 * Math.sin(t) });
    }
    const out = schneiderFit(samples, 1.0);
    expect(maxErrorAgainstCubic(samples, out as PolygonPath)).toBeLessThanOrEqual(1.0);
  });

  it('endpoint anchors of the fit match the first and last sample', () => {
    const samples = [
      { x: 0, y: 0 },
      { x: 1, y: 1 },
      { x: 2, y: 4 },
      { x: 3, y: 9 },
      { x: 4, y: 16 },
    ];
    const out = schneiderFit(samples, 1.0) as PolygonPath;
    // moveTo anchor must equal samples[0]
    expect(out.coords[0]).toBeCloseTo(0);
    expect(out.coords[1]).toBeCloseTo(0);
    // last cubic's end-anchor must equal samples[last]
    const lastTwo = Array.from(out.coords.slice(-2));
    expect(lastTwo[0]).toBeCloseTo(4);
    expect(lastTwo[1]).toBeCloseTo(16);
  });
});

describe('schneiderFit — recursive split', () => {
  it('fits an S-curve within tolerance using multiple cubics', () => {
    // Sine S-curve with two inflection points; a single cubic can't
    // represent it within 1.0 worldunit tolerance.
    const samples: { x: number; y: number }[] = [];
    for (let i = 0; i <= 40; i++) {
      const t = i / 40;
      samples.push({ x: t * 200, y: 40 * Math.sin(t * 2 * Math.PI) });
    }
    const out = schneiderFit(samples, 1.0) as PolygonPath;
    // Expect at least 2 cubic segments (split fired).
    const cubicCount = Array.from(out.commands).filter((c) => c === 2 /* PATH_C */).length;
    expect(cubicCount).toBeGreaterThanOrEqual(2);
    expect(maxErrorAgainstCubic(samples, out)).toBeLessThanOrEqual(1.0);
  });

  it('endpoint anchors of the multi-segment fit still match first/last sample', () => {
    const samples: { x: number; y: number }[] = [];
    for (let i = 0; i <= 40; i++) {
      const t = i / 40;
      samples.push({ x: t * 200, y: 40 * Math.sin(t * 2 * Math.PI) });
    }
    const out = schneiderFit(samples, 1.0) as PolygonPath;
    expect(out.coords[0]).toBeCloseTo(0);
    expect(out.coords[1]).toBeCloseTo(0);
    const lastTwo = Array.from(out.coords.slice(-2));
    expect(lastTwo[0]).toBeCloseTo(samples[samples.length - 1].x);
    expect(lastTwo[1]).toBeCloseTo(samples[samples.length - 1].y);
  });

  it('joins its cubics smoothly, each split sharing one tangent', () => {
    const samples: { x: number; y: number }[] = [];
    for (let i = 0; i <= 40; i++) {
      const t = i / 40;
      samples.push({ x: t * 200, y: 40 * Math.sin(t * 2 * Math.PI) });
    }
    const c = (schneiderFit(samples, 1.0) as PolygonPath).coords;
    expect(c.length).toBeGreaterThan(8);
    // Coords: M (2), then 6 per cubic: cp1, cp2, end.
    for (let k = 2; k + 6 < c.length; k += 6) {
      const inX = c[k + 4] - c[k + 2], inY = c[k + 5] - c[k + 3];
      const outX = c[k + 6] - c[k + 4], outY = c[k + 7] - c[k + 5];
      const sin = (inX * outY - inY * outX) / (Math.hypot(inX, inY) * Math.hypot(outX, outY));
      expect(Math.abs(sin)).toBeLessThan(1e-4);
    }
  });

  it('leaves a repeated first sample\'s handle off its anchor', () => {
    const samples = [{ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 10, y: 5 }, { x: 20, y: 0 }];
    const c = (schneiderFit(samples, 0.5) as PolygonPath).coords;
    expect(Math.hypot(c[2] - c[0], c[3] - c[1])).toBeGreaterThan(1);
  });

  it('fits a 270° arc within the original 2.0 tolerance using multiple cubics', () => {
    // Re-test the reparam input — now with split available, should
    // hit the original spec tolerance of 2.0.
    const samples: { x: number; y: number }[] = [];
    for (let i = 0; i <= 24; i++) {
      const t = (i / 24) * (3 * Math.PI / 2);
      samples.push({ x: 50 * Math.cos(t), y: 50 * Math.sin(t) });
    }
    const out = schneiderFit(samples, 2.0) as PolygonPath;
    expect(maxErrorAgainstCubic(samples, out)).toBeLessThanOrEqual(2.0);
  });
});

describe('schneiderFit with unevenly spaced samples', () => {
  // Collinear samples are fit exactly by one cubic however they are spaced:
  // chord-length parameters put them at t = 0, 0.01, 0.02, 1 on x = 100t.
  it('fits a straight run with one cubic', () => {
    const path = schneiderFit([{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 2, y: 0 }, { x: 100, y: 0 }], 0.5);
    expect(Array.from(path.commands)).toEqual([PATH_M, PATH_C]);
    expect(Array.from(path.coords.slice(6))).toEqual([100, 0]);
    expect(path.coords[3]).toBe(0);
    expect(path.coords[5]).toBe(0);
  });

  it('fits a slanted straight run with one cubic on the line', () => {
    const path = schneiderFit([{ x: 0, y: 0 }, { x: 3, y: 4 }, { x: 6, y: 8 }, { x: 300, y: 400 }], 0.5);
    expect(Array.from(path.commands)).toEqual([PATH_M, PATH_C]);
    // Both control points on 4x = 3y.
    expect(4 * path.coords[2] - 3 * path.coords[3]).toBeCloseTo(0, 3);
    expect(4 * path.coords[4] - 3 * path.coords[5]).toBeCloseTo(0, 3);
  });
});

describe('fitCubicWithTangents — scale', () => {
  it('fits the same handles to a curve of any size', async () => {
    const { fitCubicWithTangents } = await import('./schneiderFit');
    const { cubicPointAt } = await import('./cubicMath');
    const K = 0.5522847498;
    const fitAt = (k: number) => {
      const c = [{ x: 100, y: 0 }, { x: 100, y: 100 * K }, { x: 100 * K, y: 100 }, { x: 0, y: 100 }]
        .map((p) => ({ x: p.x * k, y: p.y * k }));
      const samples = Array.from({ length: 9 }, (_, i) => cubicPointAt(c[0], c[1], c[2], c[3], i / 8));
      const { cp1 } = fitCubicWithTangents(samples, { x: 0, y: 1 }, { x: 1, y: 0 });
      return cp1.y / k;
    };
    expect(fitAt(1e-9)).toBeCloseTo(fitAt(1), 6);
  });
});

describe('fitCubicWithTangents — degenerate input', () => {
  it('throws a RangeError for no samples rather than handing back undefined points', () => {
    expect(() => fitCubicWithTangents([], { x: 1, y: 0 }, { x: -1, y: 0 })).toThrow(RangeError);
  });

  it('throws a RangeError for passes that are not a whole number, rather than refining forever', () => {
    const samples = [{ x: 0, y: 0 }, { x: 5, y: 2 }, { x: 10, y: 0 }];
    for (const passes of [-1, 1.5]) {
      expect(() => fitCubicWithTangents(samples, { x: 1, y: 0 }, { x: -1, y: 0 }, { passes })).toThrow(RangeError);
    }
  });

  it('throws a RangeError for params that do not hold one value per sample', () => {
    const samples = [{ x: 0, y: 0 }, { x: 5, y: 2 }, { x: 10, y: 0 }];
    for (const params of [[0, 1], [0, 0.25, 0.5, 1]]) {
      expect(() => fitCubicWithTangents(samples, { x: 1, y: 0 }, { x: -1, y: 0 }, { params })).toThrow(RangeError);
    }
  });

  it('solves both handles when the columns are independent but small, as with a sample near one end', async () => {
    const { cubicPointAt } = await import('./cubicMath');
    const a = { x: 0, y: 0 }, c1 = { x: 0, y: 10 }, c2 = { x: 5, y: 0 }, e = { x: 10, y: 0 };
    const samples = [a, cubicPointAt(a, c1, c2, e, 0.001), e];
    const fit = fitCubicWithTangents(samples, { x: 0, y: 1 }, { x: -1, y: 0 }, { params: [0, 0.001, 1], passes: 0 });
    expect(fit.cp1.y).toBeCloseTo(10, 4);
    expect(fit.cp2.x).toBeCloseTo(5, 4);
  });

  it('fits an out-and-back run through its turn, where the normal matrix is singular', () => {
    const { cp1, cp2 } = fitCubicWithTangents([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 0, y: 0 }], { x: 1, y: 0 }, { x: 1, y: 0 });
    expect(cp1.x).toBeCloseTo(40 / 3, 9);
    expect(cp2.x).toBeCloseTo(40 / 3, 9);
    expect(cp1.y).toBe(0);
    expect(cp2.y).toBe(0);
  });
});

describe('fitCubicWithTangents — a handle at its floor', () => {
  it('keeps the other handle at the length that fits, rather than giving both a third of the chord', () => {
    const samples = [{ x: 0, y: 0 }, { x: 5, y: 3 }, { x: 10, y: 0 }];
    const { cp1, cp2 } = fitCubicWithTangents(samples, { x: 1, y: 0 }, { x: 0, y: 1 }, { params: [0, 0.5, 1], passes: 0 });
    expect(cp1.x).toBeGreaterThan(0);
    expect(cp1.x).toBeLessThan(1e-4);
    expect(cp2.x).toBe(10);
    expect(cp2.y).toBeCloseTo(8, 6);
    // The fitted midpoint, (cp1 + cp2) · 3/8 + (a + e) / 8, lands on the sample.
    expect((3 * (cp1.x + cp2.x) + 10) / 8).toBeCloseTo(5, 4);
    expect((3 * (cp1.y + cp2.y)) / 8).toBeCloseTo(3, 6);
  });
});

it('minimizes the residual when one control is pinned and the other reaches its floor', () => {
  const fit = fitCubicWithTangents([{ x: 0, y: 0 }, { x: 2, y: 0 }, { x: 3, y: 0 }],
    { x: 0, y: 0 }, { x: -1, y: 0 }, { params: [0, 0.5, 1], passes: 0 });
  expect(fit.cp1.x).toBe(0);
  expect(fit.cp2.x).toBeCloseTo(3, 5);
});
