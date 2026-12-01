import { describe, it, expect } from 'vitest';
import { settleWithinRounding } from './settleWithinRounding';

describe('settleWithinRounding', () => {
  it('keeps a half-unit move at a large world origin', () => {
    expect(settleWithinRounding(1e9, 1e9 + 0.5, 1e9 + 0.5)).toBe(1e9 + 0.5);
    expect(settleWithinRounding(-4e12, -4e12 + 0.5, 4e12)).toBe(-4e12 + 0.5);
  });

  it('settles what arithmetic at that magnitude rounds off', () => {
    const at = 1e9 + 0.1 + 0.2;
    expect(settleWithinRounding(at, 1e9 + 0.3, at)).toBe(at);
    expect(settleWithinRounding(0.1 + 0.2, 0.3, 0.3)).toBe(0.1 + 0.2);
  });
});
