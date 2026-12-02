import { describe, expect, it } from 'vitest';
import { cutPlacesIn, cutRangeIn, gapAt, groupsOf, withCut, withCutMoved, withoutCut } from './cuts';

const ids = ['a', 'b', 'c', 'd', 'e', 'f'];

describe('groupsOf', () => {
  it('splits the rows above each cut row', () => {
    expect(groupsOf(ids, ['c', 'e']).map((g) => g.ids)).toEqual([['a', 'b'], ['c', 'd'], ['e', 'f']]);
  });

  it('names the cut above each group', () => {
    expect(groupsOf(ids, ['e', 'c']).map((g) => g.cut)).toEqual([null, 'c', 'e']);
  });

  it('ignores a cut on the first row, a missing row, and a row named twice', () => {
    expect(groupsOf(ids, ['a', 'zz', 'd', 'd']).map((g) => g.ids)).toEqual([['a', 'b', 'c'], ['d', 'e', 'f']]);
  });

  it('keeps a group whole when rows elsewhere come and go', () => {
    const later = ['x', 'a', 'b', 'd', 'e', 'f'];
    expect(groupsOf(later, ['d']).map((g) => g.ids)).toEqual([['x', 'a', 'b'], ['d', 'e', 'f']]);
  });

  it('moves the boundary with its row', () => {
    const moved = ['a', 'd', 'b', 'c', 'e', 'f'];
    expect(groupsOf(moved, ['d']).map((g) => g.ids)).toEqual([['a'], ['d', 'b', 'c', 'e', 'f']]);
  });

  it('answers no groups for no rows', () => {
    expect(groupsOf([], ['a'])).toEqual([]);
  });
});

describe('cutPlacesIn', () => {
  it('keeps each cut its slot, in list order', () => {
    expect(cutPlacesIn(ids, ['e', 'c'])).toEqual([{ cut: 'c', gap: 2, slot: 1 }, { cut: 'e', gap: 4, slot: 0 }]);
  });
});

describe('cutRangeIn', () => {
  it('runs between the neighbors, less minGroup each side', () => {
    expect(cutRangeIn(ids, ['c', 'e'], 'c')).toEqual({ gap: 2, min: 1, max: 3 });
    expect(cutRangeIn(ids, ['c', 'e'], 'e', { minGroup: 2 })).toEqual({ gap: 4, min: 4, max: 4 });
  });

  it('lets a cut already too close stay', () => {
    expect(cutRangeIn(ids, ['b'], 'b', { minGroup: 3 })).toEqual({ gap: 1, min: 1, max: 3 });
  });

  it('is null for a cut that splits nothing', () => {
    expect(cutRangeIn(ids, ['a'], 'a')).toBeNull();
  });
});

describe('withCutMoved', () => {
  it('names the row now below it, in the same slot', () => {
    expect(withCutMoved(ids, ['e', 'c'], 'c', 3)).toEqual(['e', 'd']);
  });

  it('stops at its neighbor', () => {
    expect(withCutMoved(ids, ['c', 'e'], 'c', 9)).toEqual(['d', 'e']);
    expect(withCutMoved(ids, ['c', 'e'], 'c', -4)).toEqual(['b', 'e']);
  });

  it('holds minGroup', () => {
    expect(withCutMoved(ids, ['c'], 'c', 5, { minGroup: 2 })).toEqual(['e']);
  });

  it('answers the same array when nothing moves', () => {
    const cuts = ['c'];
    expect(withCutMoved(ids, cuts, 'c', 2)).toBe(cuts);
    expect(withCutMoved(ids, cuts, 'zz', 4)).toBe(cuts);
  });
});

describe('withCut', () => {
  it('adds a cut above a row', () => {
    expect(withCut(ids, ['e'], 'c')).toEqual(['e', 'c']);
  });

  it('refuses the first row, a row with one, and a row not in the list', () => {
    const cuts = ['c'];
    expect(withCut(ids, cuts, 'a')).toBe(cuts);
    expect(withCut(ids, cuts, 'c')).toBe(cuts);
    expect(withCut(ids, cuts, 'zz')).toBe(cuts);
  });

  it('refuses a cut that leaves a group under minGroup', () => {
    const cuts = ['d'];
    expect(withCut(ids, cuts, 'c', { minGroup: 2 })).toBe(cuts);
    expect(withCut(ids, cuts, 'f', { minGroup: 2 })).toBe(cuts);
    expect(withCut(ids, cuts, 'b', { minGroup: 1 })).toEqual(['d', 'b']);
  });
});

describe('minGroup 0', () => {
  const rules = { minGroup: 0 };

  it('lets a cut on the first row split off an empty first group', () => {
    expect(groupsOf(ids, ['a'], rules).map((g) => g.ids)).toEqual([[], ids]);
  });

  it('lets the first cut reach gap 0, but no later one reach its neighbor or the end', () => {
    expect(cutRangeIn(ids, ['c', 'e'], 'c', rules)).toEqual({ gap: 2, min: 0, max: 3 });
    expect(cutRangeIn(ids, ['c', 'e'], 'e', rules)).toEqual({ gap: 4, min: 3, max: 5 });
    expect(withCutMoved(ids, ['c'], 'c', -3, rules)).toEqual(['a']);
  });

  it('adds a cut above the first row, and none on a row beside another cut', () => {
    expect(withCut(ids, ['d'], 'a', rules)).toEqual(['d', 'a']);
    expect(withCut(ids, ['a'], 'a', rules)).toEqual(['a']);
  });
});

describe('withoutCut', () => {
  it('joins the groups', () => {
    expect(withoutCut(['c', 'e'], 'c')).toEqual(['e']);
  });
});

describe('gapAt', () => {
  const spans = [{ start: 0, end: 20 }, { start: 21, end: 41 }, { start: 42, end: 62 }];

  it('counts the midpoints before a point', () => {
    expect(gapAt(spans, -5)).toBe(0);
    expect(gapAt(spans, 15)).toBe(1);
    expect(gapAt(spans, 35)).toBe(2);
    expect(gapAt(spans, 99)).toBe(3);
  });
});
