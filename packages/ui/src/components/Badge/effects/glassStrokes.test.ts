import { describe, expect, it } from 'vitest';
import { polygonSampler } from '../bases/polygonSampler';
import { composeOutline } from '../composeOutline';
import { upwardRunPaths } from './glassStrokes';

describe('upwardRunPaths', () => {
  it('runs a glass bezel to both ends of an edge that faces up, between samples', () => {
    const box: [number, number][] = [[0, 0], [100, 0], [100, 100], [0, 100]];
    const [d] = upwardRunPaths(polygonSampler(box, 497, 43));
    const xs = [...d.matchAll(/[ML] (\S+) (\S+)/g)].map((m) => Number(m[1]));
    expect(xs[0]).toBeCloseTo(0, 2);
    expect(xs[xs.length - 1]).toBeCloseTo(100, 2);
  });

  it('follows the outline through an upward tip that falls between samples', () => {
    const tri: [number, number][] = [[52, 0], [100, 100], [0, 95]];
    const paths = upwardRunPaths(polygonSampler(tri, 97, 61));
    expect(paths).toHaveLength(1);
    const pts = [...paths[0].matchAll(/[ML] (\S+) (\S+)/g)].map((m) => [Number(m[1]), Number(m[2])]);
    expect(pts.some(([x, y]) => Math.abs(x - 52) < 1e-6 && Math.abs(y) < 1e-6)).toBe(true);
  });

  it('finds the upward flank of every spike on a side, however the spikes fall against the samples', () => {
    const box: [number, number][] = [[0, 0], [100, 0], [100, 100], [0, 100]];
    const size = { width: 200, height: 30 };
    const outline = composeOutline(polygonSampler(box, size.width, size.height), [{ type: 'spikes', params: { count: 240 } }], 0, size, 0);
    // A spike is (2 × 200 + 2 × 30) / 240 px wide, so each 30 px side carries 15 of them.
    const onRight = upwardRunPaths(outline).filter((d) => Number(d.match(/^M (\S+)/)![1]) >= 100);
    expect(onRight.length).toBeGreaterThanOrEqual(14);
  });
});
