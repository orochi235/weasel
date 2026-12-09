import { describe, expect, it } from 'vitest';
import { rangeMask } from './rangeMask';

describe('rangeMask', () => {
  it('takes the closing point into a range ending at 1', () => {
    expect(rangeMask(100, 100, [0.75, 1])).toBe(1);
    expect(rangeMask(0, 100, [0.75, 1])).toBe(1);
  });
});
