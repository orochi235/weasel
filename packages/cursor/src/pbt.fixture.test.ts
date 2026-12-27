import { afterEach, describe, expect, it, vi } from 'vitest';
import { runs } from './pbt.fixture';

describe('runs', () => {
  afterEach(() => { vi.unstubAllEnvs(); });

  it('rounds a fractional WEASEL_PBT_RUNS down to a whole run count', () => {
    vi.stubEnv('WEASEL_PBT_RUNS', '25.5');
    expect(runs(10).numRuns).toBe(25);
  });

  it('brings a fresh seed only with a count above the default, so an ordinary run keeps the fixed one', () => {
    for (const count of ['9', '10', '10.5']) {
      vi.stubEnv('WEASEL_PBT_RUNS', count);
      expect(runs(10)).toEqual({ numRuns: 10 });
    }
    vi.stubEnv('WEASEL_PBT_RUNS', '11');
    const seeds = Array.from({ length: 8 }, () => runs(10).seed);
    expect(seeds.every(Number.isInteger)).toBe(true);
    expect(new Set(seeds).size).toBeGreaterThan(1);
  });

  it('keeps the default for a count below it, whose coverage floors it would break', () => {
    vi.stubEnv('WEASEL_PBT_RUNS', '2.5');
    expect(runs(10)).toEqual({ numRuns: 10 });
  });

  it('keeps the default for a count under one run', () => {
    vi.stubEnv('WEASEL_PBT_RUNS', '0.5');
    expect(runs(10)).toEqual({ numRuns: 10 });
  });

  it('keeps the default for an infinite count', () => {
    vi.stubEnv('WEASEL_PBT_RUNS', 'Infinity');
    expect(runs(10)).toEqual({ numRuns: 10 });
  });
});
