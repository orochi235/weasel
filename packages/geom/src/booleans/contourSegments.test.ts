import { describe, expect, it } from 'vitest';
import { signChanges } from './contourSegments';

describe('signChanges at a stationary root', () => {
  // (4t - 3)^3, whose derivative has a double root where it crosses zero.
  const triple = [-27, 9, -3, 1];

  it.each([true, false])('sees a crossing once, in either direction (zeroIsPositive %s)', (zeroIsPositive) => {
    for (const f of [triple, triple.map((v) => -v), triple.slice().reverse()]) {
      const changes = signChanges(f, zeroIsPositive);
      expect(changes).toHaveLength(1);
      expect(changes[0].before).toBe(Math.sign(f[0]));
      expect(changes[0].after).toBe(-Math.sign(f[0]));
    }
    expect(signChanges(triple, zeroIsPositive)[0].t).toBeCloseTo(0.75, 5);
  });

  it('sees no change at a tangency', () => {
    // (4t - 3)^2 and (3t - 1)^2 (t + 1).
    for (const f of [[9, -3, 1], [1, -2 / 3, -4 / 3, 8]]) {
      expect(signChanges(f, false)).toEqual([]);
      expect(signChanges(f.map((v) => -v), false)).toEqual([]);
    }
  });
});
