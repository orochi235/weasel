import { describe, expect, it } from 'vitest';
import { polygonSampler } from '../bases/polygonSampler';
import { upwardRunPaths } from './glassStrokes';

describe('upwardRunPaths', () => {
  it('runs a glass bezel to both ends of an edge that faces up, between samples', () => {
    const box: [number, number][] = [[0, 0], [100, 0], [100, 100], [0, 100]];
    const [d] = upwardRunPaths(polygonSampler(box, 497, 43));
    const xs = [...d.matchAll(/[ML] (\S+) (\S+)/g)].map((m) => Number(m[1]));
    expect(xs[0]).toBeCloseTo(0, 2);
    expect(xs[xs.length - 1]).toBeCloseTo(100, 2);
  });
});
