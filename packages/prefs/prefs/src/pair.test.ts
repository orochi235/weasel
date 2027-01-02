import { describe, expect, it } from 'vitest';
import { pairRuns } from './pair';
import type { PrefLeaf, PrefPair } from '@weasel-js/prefs-schema';

const leaf = (name: string, pair?: PrefPair): PrefLeaf =>
  ({ kind: 'number', name, description: '', default: 0, ...(pair ? { pair } : {}) });

const own = (item: readonly [string, PrefLeaf]) => item;

describe('pairRuns', () => {
  it('merges neighbors a pair names into one run, and leaves every other item a run of its own', () => {
    const items = [
      ['x', leaf('X', { with: 'y', label: 'Position' })],
      ['y', leaf('Y')],
      ['w', leaf('W')],
    ] as const;
    expect(pairRuns(items, own)).toEqual([
      { items: [items[0], items[1]], pair: { key: 'x', label: 'Position' } },
      { items: [items[2]] },
    ]);
  });

  it('is no pair for a leaf whose partner is absent, or is not its neighbor', () => {
    const lone = [['x', leaf('X', { with: 'y', label: 'Position' })], ['w', leaf('W')]] as const;
    expect(pairRuns(lone, own)).toEqual([{ items: [lone[0]] }, { items: [lone[1]] }]);
    const apart = [['x', leaf('X', { with: 'y', label: 'Position' })], ['w', leaf('W')], ['y', leaf('Y')]] as const;
    expect(pairRuns(apart, own).map((run) => run.pair)).toEqual([undefined, undefined, undefined]);
  });

  it('pairs a neighboring declared partner when the preceding partner is hidden', () => {
    const items = [['a', leaf('A', { with: ['b', 'c'], label: 'Size' })], ['c', leaf('C')]] as const;
    expect(pairRuns(items, own)).toEqual([{ items: [...items], pair: { key: 'a', label: 'Size' } }]);
  });

  it('ends a run at an item that names no leaf', () => {
    const items = ['x', 'gap', 'y'];
    const leaves: Record<string, PrefLeaf> = { x: leaf('X', { with: 'y' }), y: leaf('Y') };
    const runs = pairRuns(items, (key) => (leaves[key] ? [key, leaves[key]] : undefined));
    expect(runs).toEqual([{ items: ['x'] }, { items: ['gap'] }, { items: ['y'] }]);
  });

  it('is no pair for partners that are neighbors of each other but not of the leaf naming them', () => {
    const items = ['a', 'gap', 'b', 'c'];
    const leaves: Record<string, PrefLeaf> = { a: leaf('A', { with: ['b', 'c'] }), b: leaf('B'), c: leaf('C') };
    const runs = pairRuns(items, (key) => (leaves[key] ? [key, leaves[key]] : undefined));
    expect(runs).toEqual([{ items: ['a'] }, { items: ['gap'] }, { items: ['b'] }, { items: ['c'] }]);
  });

  it('reads a chain of pairs, each naming the next, as one row under the first', () => {
    const items = [['a', leaf('A', { with: 'b', label: 'Size' })], ['b', leaf('B', { with: 'c' })], ['c', leaf('C')]] as const;
    expect(pairRuns(items, own)).toEqual([{ items: [...items], pair: { key: 'a', label: 'Size' } }]);
  });

  it('pairs a leaf two leaves name with the one it neighbors', () => {
    const items = [['a', leaf('A', { with: 'c' })], ['b', leaf('B', { with: 'c' })], ['c', leaf('C')]] as const;
    expect(pairRuns(items, own)).toEqual([{ items: [items[0]] }, { items: [items[1], items[2]], pair: { key: 'b', label: 'B' } }]);
  });

  it('is one row where a leaf and its partner both name the next', () => {
    const items = [['a', leaf('A', { with: ['b', 'c'] })], ['b', leaf('B', { with: 'c' })], ['c', leaf('C')]] as const;
    expect(pairRuns(items, own)).toEqual([{ items: [...items], pair: { key: 'a', label: 'A' } }]);
  });

  it('starts a row at a later link of a chain where the first is moved away', () => {
    const items = [['a', leaf('A', { with: 'b' })], ['w', leaf('W')], ['b', leaf('B', { with: 'c' })], ['c', leaf('C')]] as const;
    expect(pairRuns(items, own)).toEqual([
      { items: [items[0]] },
      { items: [items[1]] },
      { items: [items[2], items[3]], pair: { key: 'b', label: 'B' } },
    ]);
  });

  it('is one row where partners name each other, or two name the same one', () => {
    const overlapping = [['a', leaf('A', { with: ['b', 'c'] })], ['b', leaf('B', { with: ['c', 'd'] })], ['c', leaf('C')], ['d', leaf('D')]] as const;
    expect(pairRuns(overlapping, own)).toEqual([{ items: [...overlapping], pair: { key: 'a', label: 'A' } }]);
    const mutual = [['a', leaf('A', { with: 'b' })], ['b', leaf('B', { with: ['a', 'c'] })], ['c', leaf('C')]] as const;
    expect(pairRuns(mutual, own)).toEqual([{ items: [...mutual], pair: { key: 'a', label: 'A' } }]);
  });

  it('joins a partner neighboring the row whichever of its leaves names it, while another is still to come', () => {
    const [a, b, c, d] = [
      ['a', leaf('A', { with: ['b', 'c'] })], ['b', leaf('B', { with: 'd' })], ['c', leaf('C')], ['d', leaf('D')],
    ] as const;
    const pair = { key: 'a', label: 'A' };
    expect(pairRuns([a, b, d, c], own)).toEqual([{ items: [a, b, d, c], pair }]);
    const w = ['w', leaf('W')] as const;
    expect(pairRuns([a, b, d, w, c], own)).toEqual([{ items: [a, b, d], pair }, { items: [w] }, { items: [c] }]);
    expect(pairRuns([a, c, b, d], own).map((run) => run.items)).toEqual([[a], [c], [b, d]]);
  });
});
