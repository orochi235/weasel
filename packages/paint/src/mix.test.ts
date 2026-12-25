import { describe, it, expect } from 'vitest';
import { mixRgbaWeighted } from './mix';

describe('mixRgbaWeighted', () => {
  it('mixes a list weighing nothing to transparent', () => {
    expect(mixRgbaWeighted([{ color: [1, 0, 0, 1], weight: 0 }, { color: [0, 0, 1, 1], weight: 0 }])).toEqual([0, 0, 0, 0]);
    expect(mixRgbaWeighted([{ color: [1, 0, 0, 1], weight: 0 }])).toEqual([0, 0, 0, 0]);
  });

  it('leaves out a member weighing nothing', () => {
    const mixed = mixRgbaWeighted([{ color: [1, 0, 0, 1], weight: 0 }, { color: [0, 0, 1, 1], weight: 2 }]);
    [0, 0, 1, 1].forEach((c, i) => expect(mixed[i]).toBeCloseTo(c, 6));
  });

  it('keeps a clear member\'s hue in a polar mix when a member weighing nothing comes first', () => {
    const members = [{ color: [1, 0, 0, 0] as const, weight: 1 }, { color: [0, 0, 1, 1] as const, weight: 1 }];
    const want = mixRgbaWeighted(members, 'hsl');
    expect(mixRgbaWeighted([{ color: [0, 1, 0, 1], weight: 0 }, ...members], 'hsl')).toEqual(want);
    expect(mixRgbaWeighted([members[0]!, { color: [0, 1, 0, 1], weight: 0 }, members[1]!], 'hsl')).toEqual(want);
    // Half way round from red to blue, at half alpha: magenta, not blue.
    expect(want[0]).toBeCloseTo(1, 6);
    expect(want[3]).toBeCloseTo(0.5, 6);
  });
});
