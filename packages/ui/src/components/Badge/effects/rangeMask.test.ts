import { describe, expect, it } from 'vitest';
import { rangeMask } from './rangeMask';

describe('rangeMask', () => {
  it('takes the closing point into a range ending at 1', () => {
    expect(rangeMask(100, 100, [0.75, 1])).toBe(1);
    expect(rangeMask(0, 100, [0.75, 1])).toBe(1);
  });

  it('draws nothing for a wrapping range of no length', () => {
    for (const s of [0, 50, 99.9]) expect(rangeMask(s, 100, [1, 0])).toBe(0);
  });
});
