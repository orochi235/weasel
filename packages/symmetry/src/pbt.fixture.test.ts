import { describe, expect, it } from 'vitest';
import { lookup, near } from './pbt.fixture';

describe('near', () => {
  it('rejects a linear part that is not a number', () => {
    expect(near([Number.NaN, 0, 0, 1, 0, 0], [1, 0, 0, 1, 0, 0])).toBe(false);
  });
});

describe('lookup', () => {
  it('finds an affine near by a translation tolerance wider than its buckets', () => {
    const has = lookup([[1, 0, 0, 1, 1_000_000_000, 0]], 10);
    expect(near([1, 0, 0, 1, 1_000_000_000, 0], [1, 0, 0, 1, 1_000_000_050, 0])).toBe(true);
    expect(has([1, 0, 0, 1, 1_000_000_050, 0])).toBe(true);
  });
});
