import { describe, expect, it } from 'vitest';
import { present } from '../present';
import { tag } from '../quantity';
import { duration } from './duration';

const shown = (value: number, places: number, unit?: string) => {
  const p = present(unit === undefined ? value : tag(value, duration({ places }), unit), duration({ places }));
  return [p.text, p.spoken];
};

describe('duration scales and splits in decimal', () => {
  it('rounds a half-second tie in minutes as it does in seconds', () => {
    expect(shown(1.025, 0, 'min')).toEqual(shown(61.5, 0));
    expect(shown(61.5, 0)).toEqual(['1:02', '1 minute, 2 seconds']);
    expect(shown(-1.025, 0, 'min')).toEqual(['−1:02', 'minus 1 minute, 2 seconds']);
  });

  it('keeps the seconds left after the minutes exact at any precision', () => {
    expect(shown(60.1, 16)).toEqual(['1:00.1000000000000000', '1 minute, 0.1 seconds']);
    expect(shown(-60.1, 16)).toEqual(['−1:00.1000000000000000', 'minus 1 minute, 0.1 seconds']);
  });

  it('carries a rounded-up second into the next minute and hour', () => {
    expect(shown(59.5, 0)).toEqual(['1:00', '1 minute']);
    expect(shown(3599.995, 2)).toEqual(['1:00:00.00', '1 hour']);
    expect(shown(0.9999, 2, 'h')).toEqual(['59:59.64', '59 minutes, 59.64 seconds']);
  });
});
