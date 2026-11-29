import { createClock } from '@weasel-js/clock';
import { describe, expect, it } from 'vitest';
import { runTo } from './runTo';

describe('runTo', () => {
  it('refuses a time an endless run never reaches, rather than running forever', () => {
    const { clock } = createClock({ duration: 1000, loop: true, seekable: false });
    expect(() => runTo(clock, Number.POSITIVE_INFINITY, 100)).toThrow(RangeError);
    expect(clock.rate).toBe(0);
  });

  it('runs a time past the end of a run that ends to its end', () => {
    const { clock } = createClock({ duration: 1000, loop: 2, seekable: false });
    runTo(clock, Number.POSITIVE_INFINITY, 100);
    expect(clock.elapsed).toBe(2000);
  });
});
