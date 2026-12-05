import { describe, it, expect } from 'vitest';
import { PATH_M } from '../commands';
import { mergeRegion } from './mergeRegion';
import { pathFromD } from './pathFromD';

describe('mergeRegion on many edges', () => {
  it('merges a 20,000-edge outline without trying every pair of edges', () => {
    const n = 20000;
    const ring = Array.from({ length: n }, (_, i) => {
      const a = (2 * Math.PI * i) / n;
      return `${100 * Math.cos(a)} ${100 * Math.sin(a)}`;
    });
    const src = pathFromD(`M${ring.join(' L')} Z M50 -10 h100 v20 h-100 Z`);
    const start = performance.now();
    const merged = mergeRegion(src);
    const ms = performance.now() - start;
    expect(merged.commands.filter((c) => c === PATH_M)).toHaveLength(1);
    expect(ms).toBeLessThan(3000);
  });
});
