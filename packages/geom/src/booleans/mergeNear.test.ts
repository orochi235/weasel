import { describe, expect, it } from 'vitest';
import type { Pair } from './adapter';
import { mergeNear } from './coverageBoundary';

/** What `mergeNear` answers, by comparing every pair. */
function byPairs(points: readonly Pair[], near: number): number[] {
  const at = points.map((_, i) => i);
  for (let changed = true; changed;) {
    changed = false;
    for (let i = 0; i < points.length; i++) for (let j = 0; j < i; j++) {
      const [a, b] = [points[i]!, points[j]!];
      if (at[i] === at[j] || Math.abs(a[0] - b[0]) > near || Math.abs(a[1] - b[1]) > near) continue;
      at[i] = at[j] = Math.min(at[i]!, at[j]!);
      changed = true;
    }
  }
  return at;
}

const merged = (points: readonly Pair[], near: number): number[] => {
  const to = mergeNear(points.map((_, i) => i), (i) => points[i]!, near);
  return points.map((_, i) => to.get(i)!);
};

describe('mergeNear', () => {
  it('joins what comparing every pair does, on legs across and down, clumps, and chains', () => {
    let seed = 7;
    const next = (): number => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    for (let round = 0; round < 60; round++) {
      const spread = [2, 20, 200][round % 3]!;
      const points = Array.from({ length: 150 }, (_, i): Pair => {
        const [u, v] = [next() * spread, next() * spread];
        return [[u, 0], [0, v], [u, v], [i * 0.9, 5]][i % 4] as Pair;
      });
      expect(merged(points, 1)).toEqual(byPairs(points, 1));
    }
  });

  it('reads each point of two long legs a few times, not once for every other', () => {
    // 20,000 dots of four points each, along x and along y: by pairs on one leg alone, 800 million comparisons.
    const points: Pair[] = [];
    for (let i = 0; i < 20_000; i++) for (const [x, y] of [[i, 0], [0, i]] as const) for (const d of [0, 1e-3]) points.push([x + d, y], [x, y + d]);
    let compared = 0;
    const counting = new Proxy(Math, { get: (m, k: 'abs') => (k === 'abs' ? (v: number) => { compared++; return m.abs(v); } : m[k]) });
    const real = globalThis.Math;
    globalThis.Math = counting;
    let out: number[];
    try {
      out = merged(points, 0.01);
    } finally {
      globalThis.Math = real;
    }
    expect(new Set(out).size).toBe(39_999);
    expect(compared).toBeLessThan(points.length * 8);
  });
});
