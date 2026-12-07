import { describe, expect, it } from 'vitest';
import { lookup, near } from './pbt.fixture';

describe('near', () => {
  it('rejects a linear part that is not a number', () => {
    expect(near([Number.NaN, 0, 0, 1, 0, 0], [1, 0, 0, 1, 0, 0])).toBe(false);
  });
});
