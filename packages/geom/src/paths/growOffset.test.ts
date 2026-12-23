import { describe, expect, it } from 'vitest';
import { cubicEvalAt } from '../curve';
import { nearestOnSegment } from '../nearest';
import type { CubicSegment } from './cubicContours';
import { offsetSeg } from './growOffset';

type C = CubicSegment['c'];
type Pt = [number, number];

/** Points of `c` moved out by `d`, taken wherever the last lies more than `gap` back. */
function trueOffset(c: C, d: number, sigma: number, gap: number): Pt[] {
  const at = (t: number): Pt => {
    const u = 1 - t;
    const along = (k: number) => u * u * (c[k + 2]! - c[k]!) + 2 * u * t * (c[k + 4]! - c[k + 2]!) + t * t * (c[k + 6]! - c[k + 4]!);
    const dx = along(0), dy = along(1), len = Math.hypot(dx, dy);
    const [x, y] = cubicEvalAt(...c, t);
    return [x + (sigma * d * dy) / len, y - (sigma * d * dx) / len];
  };
  const out: Pt[] = [];
  const fill = (a: number, b: number, depth: number) => {
    const p = at(a), q = at(b);
    if (depth > 40 || (b - a < 0.02 && Math.hypot(p[0] - q[0], p[1] - q[1]) <= gap)) { out.push(p); return; }
    fill(a, (a + b) / 2, depth + 1);
    fill((a + b) / 2, b, depth + 1);
  };
  fill(1e-9, 1 - 1e-9, 0);
  return out;
}

const polyline = (segs: readonly CubicSegment[]): Pt[] =>
  segs.flatMap(({ c }) => Array.from({ length: 33 }, (_, k): Pt => cubicEvalAt(...c, k / 32) as Pt));

function farthest(from: readonly Pt[], to: readonly Pt[]): number {
  return Math.max(...from.map(([x, y]) => {
    let near = Infinity;
    for (let i = 1; i < to.length; i++) near = Math.min(near, nearestOnSegment(x, y, ...to[i - 1]!, ...to[i]!).distance);
    return near;
  }));
}

describe('offsetSeg', () => {
  const tol = 0.1;
  it.each<[string, C, number]>([
    ['whose turn is packed beside a retracted handle', [0, 0, 0, 0, 0.01, 0, 0.01, 100], 1],
    ['whose turn is packed beside a short handle', [0, 0, 0.01, 0, 0, 100, 0, 200], 10],
    ['bent tighter than the distance', [0, 0, 10, 0, 20, 10, 30, 30], 20],
  ])('keeps every piece within the tolerance of the true offset of a curve %s', (_name, c, d) => {
    for (const sigma of [1, -1]) {
      const pieces = offsetSeg({ c, line: false }, { d, sigma, tol, join: 'miter', miterLimit: 4 });
      const drawn = polyline(pieces), want = trueOffset(c, d, sigma, tol / 4);
      expect(farthest(want, drawn)).toBeLessThanOrEqual(tol);
      expect(farthest(drawn, want)).toBeLessThanOrEqual(tol);
      expect(pieces.length).toBeLessThanOrEqual(10);
    }
  });

  it('starts backward along a curve bent tighter than the distance', () => {
    const c: C = [0, 0, 10, 0, 20, 10, 30, 30];
    const [first] = offsetSeg({ c, line: false }, { d: 20, sigma: -1, tol, join: 'miter', miterLimit: 4 });
    expect(first!.c[2]).toBeLessThan(first!.c[0]);
  });
});
