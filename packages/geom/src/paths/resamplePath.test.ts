import { describe, expect, it } from 'vitest';
import { PATH_L, PATH_M, PATH_Z } from '../commands';
import type { PolygonPath } from '../path';
import { ellipsePath } from './builder';
import { isAnchorSmooth, pathToAnchors } from './anchors';
import { pathFromD } from './pathFromD';
import { pointAlongPath } from './pathAt';
import { pathDistanceToPoint } from './pathDistance';
import { arcRun } from './arcRun';
import { resamplePath, resamplePathTracked } from './resamplePath';
import { remapPointValues } from './anchorOrigins';

function polygon(d: string): PolygonPath {
  const path = pathFromD(d);
  if (path.kind !== 'polygon') throw new Error('expected a polygon');
  return path;
}

/** The furthest any point sampled along `original` lies from `candidate`. */
function deviation(original: PolygonPath, candidate: PolygonPath, samples = 400): number {
  let max = 0;
  for (let i = 0; i <= samples; i++) {
    const p = pointAlongPath(original, i / samples, { flattenTolerance: 0.01 })!.point;
    max = Math.max(max, pathDistanceToPoint(candidate, p.x, p.y));
  }
  return max;
}

/** Arc-length gaps between consecutive anchors of the first subpath. */
function gaps(path: PolygonPath): number[] {
  const { anchors, closed } = pathToAnchors(path);
  const sub = anchors[0];
  const n = closed[0] ? sub.length : sub.length - 1;
  return Array.from({ length: n }, (_, i) => arcRun(sub, i, i + 1).length);
}

const WAVE = 'M 0 100 C 20 0 60 0 80 100 C 90 150 140 150 200 100 C 260 50 280 80 300 100';

describe('resamplePath', () => {
  it('spreads an open curve to the asked count at even spacing, within tolerance', () => {
    const src = polygon(WAVE);
    const out = resamplePath(src, { count: 9, keepCorners: false, tolerance: 0.5 });
    const { anchors } = pathToAnchors(out);
    expect(anchors[0]).toHaveLength(9);
    const g = gaps(out);
    const mean = g.reduce((a, b) => a + b, 0) / g.length;
    for (const v of g) expect(Math.abs(v - mean) / mean).toBeLessThan(0.02);
    expect(deviation(src, out)).toBeLessThan(0.5);
  });

  it('keeps the ends of an open subpath where they were', () => {
    const out = resamplePath(polygon(WAVE), { count: 5, keepCorners: false });
    const sub = pathToAnchors(out).anchors[0];
    expect([sub[0].x, sub[0].y]).toEqual([0, 100]);
    expect([sub.at(-1)!.x, sub.at(-1)!.y]).toEqual([300, 100]);
  });

  it('makes every new anchor smooth', () => {
    const out = resamplePath(polygon(WAVE), { count: 7, keepCorners: false });
    const sub = pathToAnchors(out).anchors[0];
    for (const a of sub.slice(1, -1)) expect(isAnchorSmooth(a)).toBe(true);
  });

  it('cuts runs by spacing', () => {
    const src = ellipsePath({ x: 0, y: 0, width: 200, height: 100 });
    const length = arcRun(pathToAnchors(src).anchors[0], 0, 4).length;
    const out = resamplePath(src, { spacing: 30, tolerance: 0.25 });
    expect(pathToAnchors(out).anchors[0]).toHaveLength(Math.round(length / 30));
    expect(deviation(src, out)).toBeLessThan(0.25);
  });

  it('places at most 10,000 anchors, however small the spacing or large the count', () => {
    const src = polygon('M 0 0 L 1000 0');
    expect(pathToAnchors(resamplePath(src, { spacing: 1e-3 })).anchors[0]).toHaveLength(10_000);
    expect(pathToAnchors(resamplePath(src, { count: 1e7 })).anchors[0]).toHaveLength(10_000);
  });

  it('holds corners fixed and resamples the runs between', () => {
    // A D shape: a straight back and a curved front, cornered where they meet.
    const src = polygon('M 0 0 C 80 0 120 40 120 100 C 120 160 80 200 0 200 Z');
    const out = resamplePath(src, { count: 8, tolerance: 0.25 });
    const sub = pathToAnchors(out).anchors[0];
    expect(sub).toHaveLength(8);
    expect(sub.some((a) => a.x === 0 && a.y === 0)).toBe(true);
    expect(sub.some((a) => a.x === 0 && a.y === 200)).toBe(true);
    expect(deviation(src, out)).toBeLessThan(0.25);
  });

  it('resamples over corners when told not to keep them, and still holds tolerance', () => {
    const src = polygon('M 0 0 L 100 0 L 100 100 L 0 100 Z');
    const out = resamplePath(src, { count: 8, keepCorners: false, tolerance: 0.5 });
    expect(deviation(src, out)).toBeLessThan(0.5);
    expect(pathToAnchors(out).anchors[0].length).toBeGreaterThanOrEqual(8);
  });

  it('keeps fill rules and leaves a path with nothing to change in place', () => {
    const src = { ...polygon('M 0 0 L 100 0 L 100 100 Z'), fillRule: 'evenodd' as const };
    const out = resamplePath(src, { count: 3 });
    expect(out.fillRule).toBe('evenodd');
    expect(Array.from(out.coords)).toEqual(Array.from(src.coords));
  });

  it('caps the default count at 10,000 anchors, as it caps an explicit one', () => {
    const d = `M 0 0 ${Array.from({ length: 11_999 }, (_, i) => `L ${i + 1} 0`).join(' ')}`;
    const out = resamplePath(polygon(d), { keepCorners: false });
    expect(pathToAnchors(out).anchors[0].length).toBeLessThanOrEqual(10_000);
  });

  it("caps spacing's anchors, not its pieces, at 10,000", () => {
    // 2,000 open subpaths of 5 pieces each: 10,000 pieces, but 12,000 anchors.
    const d = Array.from({ length: 2000 }, (_, i) => `M 0 ${i * 10} L 50 ${i * 10}`).join(' ');
    const out = resamplePath(polygon(d), { spacing: 10 });
    const placed = pathToAnchors(out).anchors.reduce((n, sub) => n + sub.length, 0);
    expect(placed).toBeLessThanOrEqual(10_000);
  });

  it('keeps the heading of a smooth join that a chord would hold within tolerance', () => {
    const src = polygon('M 0 0 C 3 0.5 7 0.5 10 0 C 13 -0.5 17 -0.5 20 0');
    const sub = pathToAnchors(resamplePath(src, { count: 3 })).anchors[0];
    expect(sub).toHaveLength(3);
    const mid = sub[1];
    expect(mid.inHandle && mid.outHandle).toBeTruthy();
    expect(isAnchorSmooth(mid)).toBe(true);
  });

  it('follows a spike that falls between two of the even check points', () => {
    const src = polygon('M 0 0 L 50 0 L 50 20 L 50 0 L 1600 0');
    const out = resamplePath(src, { count: 2, keepCorners: false, tolerance: 0.5 });
    // Unseen, the result ran 20 from the tip; halving stops at its limit a hair past the tolerance.
    expect(pathDistanceToPoint(out, 50, 20)).toBeLessThan(1);
  });
});

describe('resamplePath on a one-anchor loop', () => {
  it('spreads the anchors asked for round the cubic that loops back to the anchor', () => {
    const loop = polygon('M0 0 C0 30 30 30 0 0 Z');
    const out = resamplePath(loop, { count: 8, keepCorners: false });
    const { anchors, closed } = pathToAnchors(out);
    expect(closed).toEqual([true]);
    expect(anchors[0]).toHaveLength(8);
    expect(deviation(loop, out)).toBeLessThan(0.5);
  });
});

it.each([
  ['open controls', polygon('M0 0 C10 20 20 20 30 0'), 2],
  ['closing controls and vertex', polygon('M0 0 C10 0 10 10 0 10 C-10 10 -10 0 0 0 Z'), 2],
  ['implicit start', { ...polygon('M0 0 L100 0'), commands: Uint8Array.of(PATH_L), coords: Float32Array.of(100, 0) }, 3],
] as const)('tracks every stored point for %s', (scenario, source, count) => {
  const { path, origins } = resamplePathTracked(source, { count });
  expect(origins).toHaveLength(path.coords.length / 2);
  for (const origin of origins) {
    expect(origin).not.toBeNull();
    for (const index of [origin!.a, origin!.b]) {
      expect(index).toBeGreaterThanOrEqual(0);
      expect(index).toBeLessThan(source.coords.length / 2);
    }
  }
  if (scenario === 'closing controls and vertex') expect(origins.at(-1)?.a).toBe(source.coords.length / 2 - 1);
  if (scenario === 'open controls') expect(origins.map((origin) => origin!.a)).toEqual(
    Array.from({ length: source.coords.length / 2 }, (_, i) => i),
  );
});

it('carries the weight of the moveto a subpath restarts at after a Z', () => {
  // M0 0 L0 10 Z L100 0: the open line starts at the first subpath's moveto, which no command stores again.
  const source = { ...polygon('M0 0 L0 10'), commands: Uint8Array.of(PATH_M, PATH_L, PATH_Z, PATH_L), coords: Float32Array.of(0, 0, 0, 10, 100, 0) };
  const { origins } = resamplePathTracked(source, { spacing: 50 });
  expect(remapPointValues([10, 20, 30], origins)).toEqual([10, 20, 10, 20, 30]);
});

it('approaches a reversal inside a curve the way the curve does', () => {
  // M0 0 C10 0 10 0 0 0 turns back at x = 7.5, where the middle station lands.
  const out = resamplePath(polygon('M0 0 C10 0 10 0 0 0'), { count: 3 });
  const [, , out1, , in1, , mid, , out2, , in2] = Array.from(out.coords);
  expect(mid).toBeCloseTo(7.5, 6);
  expect(in1).toBeLessThan(mid);
  expect(in1).toBeCloseTo(out2, 6);
  expect(out1).toBeCloseTo(in2, 6);
});

it('retains fixed corners beyond the spacing budget', () => {
  const points = Array.from({ length: 10_001 }, (_, i) => `${i} ${i % 2}`);
  const source = polygon(`M${points.join(' L')}`);
  expect(resamplePath(source, { spacing: 0.1 }).coords).toEqual(source.coords);
});

it('retains both handles at a smooth collinear cubic join', () => {
  const source = polygon('M0 0 C10 0 20 0 30 0 C40 0 50 0 60 0');
  expect(isAnchorSmooth(pathToAnchors(resamplePath(source, { count: 3 })).anchors[0][1])).toBe(true);
});

it('fits collinear reversals in their original travel order', () => {
  const source = polygon('M0 0 L100 0 L20 0 L120 0');
  const result = resamplePath(source, { count: 2, keepCorners: false });
  expect(gaps(result).reduce((sum, length) => sum + length, 0)).toBeGreaterThan(275);
});

it("blends an anchor put on a closing curve toward the curve's own end, not the first point it lands on", () => {
  const { origins } = resamplePathTracked(polygon('M0 0 C10 0 10 10 0 10 C-10 10 -10 0 0 0 Z'), { count: 4 });
  const made = origins.filter((o) => o!.made && o!.a === 3);
  expect(made.length).toBeGreaterThan(0);
  for (const o of made) expect(o!.b).toBe(6);
});

it('splits a piece that misses at the corner inside it, however far the corner sits from where halving cuts', () => {
  const src = pathFromD('M0 0 L10000 0 L10000 7000');
  const out = resamplePath(src, { count: 2, keepCorners: false, tolerance: 0.01 });
  expect(pathToAnchors(out).anchors[0].map(({ x, y }) => ({ x, y })))
    .toEqual([{ x: 0, y: 0 }, { x: 10000, y: 0 }, { x: 10000, y: 7000 }]);
});
