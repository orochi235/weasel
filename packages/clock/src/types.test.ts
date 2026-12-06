import { describe, expect, it } from 'vitest';
import type { ClockSpec } from './types';

describe('ClockSpec', () => {
  it('refuses the 1.x `rates` where excess-property checks do not run', () => {
    const fromConfig = (fast: boolean): ClockSpec => {
      const rates = fast ? [1, 2, 4] : [0.5, 1];
      // @ts-expect-error `rates` is `speeds` since clock 2.0
      return { duration: 1000, rates };
    };
    const declared: (fast: boolean) => ClockSpec = (fast) => ({
      duration: 1000,
      // @ts-expect-error `rates` is `speeds` since clock 2.0
      rates: fast ? [1, 2] : [1],
    });
    const indirect = { duration: 1000, rates: [1, 2] };
    // @ts-expect-error `rates` is `speeds` since clock 2.0
    const spec: ClockSpec = indirect;
    expect(fromConfig(true).duration).toBe(1000);
    expect(declared(true).duration).toBe(1000);
    expect(spec.duration).toBe(1000);
  });
});
