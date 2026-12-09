import { describe, expect, it } from 'vitest';
import { advancePhase } from './useCrawlPhase';

describe('advancePhase', () => {
  it('runs backward below 0', () => {
    expect(advancePhase(0.1, -0.3, 1000)).toBeCloseTo(-0.2, 9);
  });

  it('runs on past 1 without wrapping, so a bump keeps its identity', () => {
    expect(advancePhase(0.9, 0.2, 1000)).toBeCloseTo(1.1, 9);
  });
});
