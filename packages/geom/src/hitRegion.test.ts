import { describe, expect, it } from 'vitest';
import { compoundRegion, polygonRegion, segmentEnters, segmentLeaves, segmentMeets } from './hitRegion';

const P = (x: number, y: number) => ({ x, y });
const gcd = (a: number, b: number): number => (b === 0 ? Math.abs(a) : gcd(b, a % b));

describe('the boundary of a polygon region', () => {
  it('holds every lattice point of an integer edge in every direction', () => {
    const wrong: string[] = [];
    for (let dx = -49; dx <= 49; dx += 7) {
      for (let dy = -49; dy <= 49; dy += 7) {
        if (dx === 0 && dy === 0) continue;
        const q = polygonRegion([P(3, 5), P(3 + dx, 5 + dy), P(3 + dx - dy, 5 + dy + dx)]);
        const n = gcd(dx, dy);
        for (let k = 0; k <= n; k++) {
          const x = 3 + (dx / n) * k, y = 5 + (dy / n) * k;
          if (!q.covers(x, y) || q.inside(x, y)) wrong.push(`${x},${y} on ${dx},${dy}`);
        }
      }
    }
    expect(wrong).toEqual([]);
  });

  it('leaves out points just off an edge', () => {
    const q = polygonRegion([P(0, 0), P(49, 49), P(49, 0)]);
    expect(q.inside(1, 1 - 1e-9)).toBe(true);
    expect(q.covers(1, 1 + 1e-9)).toBe(false);
    expect(q.covers(-1, -1)).toBe(false);
  });
});

it('meets compound boundaries but misses a segment wholly in a hole', () => {
  const q = compoundRegion([[0, 0, 10, 0, 10, 10, 0, 10], [2, 2, 8, 2, 8, 8, 2, 8]]);
  expect(segmentMeets(q, -1, 5, 11, 5)).toBe(true);
  expect(segmentMeets(q, 3, 5, 7, 5)).toBe(false);
});

it('classifies coincident spans as boundary even when the midpoint rounds off the edge', () => {
  const points = [P(0, 0.1), P(10, 0.2), P(10, 0), P(5, 0), P(0, 0)];
  for (const q of [polygonRegion(points), compoundRegion([points.flatMap(({ x, y }) => [x, y])])]) {
    expect(segmentLeaves(q, 0, 0.1, 10, 0.2)).toBe(false);
    expect(segmentEnters(q, 0, 0.1, 10, 0.2)).toBe(false);
    expect(segmentLeaves(q, 2, 0, 8, 0)).toBe(false);
    expect(segmentLeaves(q, -1, 0, 11, 0)).toBe(true);
    expect(segmentEnters(q, -1, 0, 11, 0)).toBe(false);
  }
});

it('reads the coordinates of a straight trace only once when looking for its interior', () => {
  const coords = Array.from({ length: 350 }, (_, i) => [i, i]).flat();
  let reads = 0;
  const traced = new Proxy(coords, {
    get(target, key, receiver) {
      if (typeof key === 'string' && /^\d+$/.test(key)) reads++;
      return Reflect.get(target, key, receiver);
    },
  });
  expect(compoundRegion([traced]).interiorPoint()).toBeNull();
  expect(reads).toBe(2 * coords.length);
});
