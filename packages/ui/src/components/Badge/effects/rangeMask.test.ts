import { describe, expect, it } from 'vitest';
import { rangeBreaks, rangeMask } from './rangeMask';

describe('rangeMask', () => {
  it('takes the closing point into a range ending at 1', () => {
    expect(rangeMask(100, 100, [0.75, 1])).toBe(1);
    expect(rangeMask(0, 100, [0.75, 1])).toBe(1);
  });

  it('draws nothing for a wrapping range of no length', () => {
    for (const s of [0, 50, 99.9]) expect(rangeMask(s, 100, [1, 0])).toBe(0);
  });
});

it.each<[number, [number, number]]>([
  [600, [0.1015, 0.8]],
  [600, [0.9, 0.1]],
  [600, [0, 0.5]],
])('samples both sides of a range start on a %s px perimeter', (total, range) => {
  const [before, start] = rangeBreaks(total, range);
  expect(rangeMask(before, total, range)).toBe(0);
  expect(rangeMask(start, total, range)).toBe(1);
});
