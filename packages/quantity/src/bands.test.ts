import { describe, it, expect } from 'vitest';
import {
  bandBounds,
  edgeReach,
  mergeBand,
  scaleEdges,
  normalizeBands,
  bandIndexAt,
  splitBands,
  toggleLock,
  withSeams,
  type Band,
} from './bands';

const MIN = 0;
const MAX = 100;

function fixture(): Band<string>[] {
  return [
    { from: 7, data: 'a' },
    { from: 20, data: 'b' },
    { from: 60, data: 'c' },
  ];
}

describe('normalizeBands', () => {
  it('pins the first band to min without touching the rest', () => {
    expect(normalizeBands(fixture(), MIN, MAX)).toEqual([
      { from: 0, data: 'a' },
      { from: 20, data: 'b' },
      { from: 60, data: 'c' },
    ]);
  });

  it('copies rather than mutating the caller value', () => {
    const value = fixture();
    normalizeBands(value, MIN, MAX);
    expect(value[0].from).toBe(7);
  });

  it('tolerates an empty list', () => {
    expect(normalizeBands([], MIN, MAX)).toEqual([]);
  });

  it('returns the list it was given when the first band already starts at min', () => {
    const value = [{ from: 0, data: 'a' }];
    expect(normalizeBands(value, MIN, MAX)).toBe(value);
  });

  it('empties a band the range has passed, keeping its payload', () => {
    const value = [{ from: 0, data: 'a' }, { from: 25, data: 'b' }, { from: 75, data: 'c' }];
    expect(normalizeBands(value, 50, 100).map((b) => b.from)).toEqual([50, 50, 75]);
    expect(normalizeBands(value, 0, 60)).toEqual([value[0], value[1], { from: 60, data: 'c' }]);
  });
});

describe('withSeams', () => {
  it('moves each seam, and returns the list it was given when none moves', () => {
    const value = [{ from: 0, data: 'a' }, { from: 10, data: 'b' }];
    expect(withSeams(value, [10], MIN, MAX)).toBe(value);
    expect(withSeams(value, [12], MIN, MAX)).toEqual([{ from: 0, data: 'a' }, { from: 12, data: 'b' }]);
  });
});

describe('bandBounds', () => {
  it('spans min to max across the whole list, with no gaps', () => {
    const bands = normalizeBands(fixture(), MIN, MAX);
    expect(bandBounds(bands, 0, MIN, MAX)).toEqual([0, 20]);
    expect(bandBounds(bands, 1, MIN, MAX)).toEqual([20, 60]);
    expect(bandBounds(bands, 2, MIN, MAX)).toEqual([60, 100]);
  });
});

describe('bandIndexAt', () => {
  const bands = normalizeBands(fixture(), MIN, MAX);

  it('gives the band a value falls in, the later band on a seam', () => {
    expect([0, 19.9, 20, 59, 60, 100].map((v) => bandIndexAt(bands, v, MIN, MAX))).toEqual([0, 0, 1, 1, 2, 2]);
  });

  it('clamps past either end, and gives NaN and an empty list −1', () => {
    expect(bandIndexAt(bands, -Infinity, MIN, MAX)).toBe(0);
    expect(bandIndexAt(bands, 1e9, MIN, MAX)).toBe(2);
    expect(bandIndexAt(bands, NaN, MIN, MAX)).toBe(-1);
    expect(bandIndexAt([], 5, MIN, MAX)).toBe(-1);
  });

  it('picks the last of several bands starting at one place', () => {
    const stacked = [{ from: 0, data: 'a' }, { from: 50, data: 'b' }, { from: 50, data: 'c' }];
    expect(bandIndexAt(stacked, 50, MIN, MAX)).toBe(2);
  });
});

describe('splitBands', () => {
  it('adds one band and duplicates the payload it split', () => {
    const bands = normalizeBands(fixture(), MIN, MAX);
    const next = splitBands(bands, 10, MIN, MAX, (_at, from) => from);
    expect(next).toHaveLength(4);
    expect(next.map((b) => b.from)).toEqual([0, 10, 20, 60]);
    expect(next.map((b) => b.data)).toEqual(['a', 'a', 'b', 'c']);
  });

  it('hands the split position and source payload to splitBand', () => {
    const bands = normalizeBands(fixture(), MIN, MAX);
    const next = splitBands(bands, 40, MIN, MAX, (at, from) => `${from}@${at}`);
    expect(next.map((b) => b.data)).toEqual(['a', 'b', 'b@40', 'c']);
  });

  it('splits the last band too', () => {
    const bands = normalizeBands(fixture(), MIN, MAX);
    expect(splitBands(bands, 80, MIN, MAX, (_at, from) => from).map((b) => b.from)).toEqual([
      0, 20, 60, 80,
    ]);
  });

  it('splits nothing on an existing seam or at either end of the axis', () => {
    const bands = normalizeBands(fixture(), MIN, MAX);
    for (const at of [MIN, MAX, 20, 60, -5, 500]) {
      expect(splitBands(bands, at, MIN, MAX, (_a, from) => from)).toBe(bands);
    }
  });
});

describe('mergeBand', () => {
  it('drops the band and keeps its left neighbour payload', () => {
    const bands = normalizeBands(fixture(), MIN, MAX);
    const next = mergeBand(bands, 1);
    expect(next).toHaveLength(2);
    expect(next.map((b) => b.data)).toEqual(['a', 'c']);
    // Band 'a' now runs to where 'b' used to end.
    expect(bandBounds(next, 0, MIN, MAX)).toEqual([0, 60]);
  });

  it('cannot merge away the first band — a partition has at least one part', () => {
    const bands = normalizeBands(fixture(), MIN, MAX);
    expect(mergeBand(bands, 0)).toBe(bands);
    expect(mergeBand([{ from: 0, data: 'only' }], 0)).toHaveLength(1);
  });

  it('ignores an out-of-range index', () => {
    const bands = normalizeBands(fixture(), MIN, MAX);
    expect(mergeBand(bands, 9)).toBe(bands);
  });
});

describe('toggleLock', () => {
  it('locks an unlocked band and unlocks a locked one', () => {
    const once = toggleLock(fixture(), 1);
    expect(once.map((b) => b.locked ?? false)).toEqual([false, true, false]);
    expect('locked' in toggleLock(once, 1)[1]).toBe(false);
  });
});

describe('edgeReach', () => {
  const edges = [0, 0.25, 0.75, 1];

  it('lets an end come inward until the unlocked bands vanish', () => {
    expect(edgeReach(edges, [false, true, false], 'max')).toEqual([0.5, Infinity]);
    expect(edgeReach(edges, [false, true, false], 'min', [-0.5, 2])).toEqual([-0.5, 0.5]);
  });

  it('pins both ends when every band is locked', () => {
    expect(edgeReach(edges, [true, true, true], 'max')).toEqual([1, 1]);
  });

  it('keeps to the limit where the shortest span would need more room', () => {
    expect(edgeReach([0, 0.5], [false], 'min', [0, 1], 1)).toEqual([0, 0]);
    expect(edgeReach([0.5, 1], [false], 'max', [0, 1], 1)).toEqual([1, 1]);
  });

  it('takes a band past the end of a short lock list as unlocked', () => {
    expect(edgeReach([0, 5, 10], [true], 'max')).toEqual([5, Infinity]);
    expect(scaleEdges([0, 5, 10], [true], 'max', 15)).toEqual([0, 5, 15]);
  });
});

describe('scaleEdges', () => {
  it('keeps seams ordered when the unlocked span rounds below zero', () => {
    const locked = [true, false, true];
    expect(scaleEdges([0.1, 0.2, 0.3, 2.1], locked, 'max', 2)).toEqual([0.1, 0.2, 0.2, 2]);
    expect(scaleEdges([-2.1, -0.3, -0.2, -0.1], locked, 'min', -2)).toEqual([-2, -0.2, -0.2, -0.1]);
  });

  const edges = [0, 0.2, 0.6, 1];
  const round = (xs: readonly number[] | null) => xs?.map((x) => Math.round(x * 1e6) / 1e6);

  it('stretches every band in proportion when none is locked', () => {
    expect(round(scaleEdges(edges, [false, false, false], 'max', 2))).toEqual([0, 0.4, 1.2, 2]);
    expect(round(scaleEdges(edges, [false, false, false], 'min', 0.5))).toEqual([0.5, 0.6, 0.8, 1]);
  });

  it('holds a locked band at its length and gives the rest the difference', () => {
    expect(round(scaleEdges(edges, [false, true, false], 'max', 1.6))).toEqual([0, 0.4, 0.8, 1.6]);
  });

  it('stops where the unlocked bands vanish, and at the limits', () => {
    expect(round(scaleEdges(edges, [false, true, false], 'max', 0))).toEqual([0, 0, 0.4, 0.4]);
    expect(round(scaleEdges(edges, [false, false, false], 'max', 9, [-Infinity, 1.5]))).toEqual([0, 0.3, 0.9, 1.5]);
  });

  it('shares the change equally among unlocked bands that are all empty', () => {
    expect(round(scaleEdges([0, 0, 0.5, 0.5], [false, true, false], 'max', 1.5))).toEqual([0, 0.5, 1, 1.5]);
  });

  it('returns the edges it was given for no change, and null for a collapse to a point', () => {
    expect(scaleEdges(edges, [false, false, false], 'max', 1)).toBe(edges);
    expect(scaleEdges(edges, [true, true, true], 'max', 3)).toBe(edges);
    expect(scaleEdges(edges, [false, false, false], 'max', -1)).toBeNull();
  });

  it('keeps interior seams finite on a range near the largest double', () => {
    const next = scaleEdges([0, 1e300, 1.5e308], [false, false], 'max', 1.6e308)!;
    expect(next[1]! / 1e300).toBeCloseTo(1.0667, 3);
    expect(next[2]).toBe(1.6e308);
  });

  it('keeps a collapsed last band collapsed rather than running it backward', () => {
    const next = scaleEdges([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 10], Array(11).fill(false), 'max', 7)!;
    for (let i = 1; i < next.length; i++) expect(next[i]).toBeGreaterThanOrEqual(next[i - 1]!);
    expect(next.at(-1)).toBe(7);
  });

  it('moves an end whose new span rounds to the old one', () => {
    expect(scaleEdges([0, 100], [false], 'min', 1e-15)).toEqual([1e-15, 100]);
  });
});
