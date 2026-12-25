import { describe, expect, it } from 'vitest';
import { near } from './pbt.fixture';

describe('near', () => {
  it('holds an endless span to the size of the readings, not to its infinite scale', () => {
    expect(near(100, 500, Number.POSITIVE_INFINITY)).toBe(false);
    expect(near(1e6, 1e6 + 1e-4, Number.POSITIVE_INFINITY)).toBe(true);
  });

  it('never takes a finite reading for an infinite one', () => {
    expect(near(5, Number.POSITIVE_INFINITY)).toBe(false);
    expect(near(Number.POSITIVE_INFINITY, 5, Number.POSITIVE_INFINITY)).toBe(false);
    expect(near(Number.NEGATIVE_INFINITY, Number.POSITIVE_INFINITY)).toBe(false);
  });

  it('takes equal values as agreeing, infinities included', () => {
    expect(near(Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY)).toBe(true);
    expect(near(3, 3, Number.POSITIVE_INFINITY)).toBe(true);
  });

  it('still allows float error at the size of a finite scale', () => {
    expect(near(0, 1e-7, 1e3)).toBe(true);
    expect(near(0, 1e-5, 1e3)).toBe(false);
  });
});
