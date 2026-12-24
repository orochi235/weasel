import { describe, expect, it } from 'vitest';
import { createReorderOp, createMoveToIndexOp, type ReorderDirection } from './index';

interface FakeAdapter {
  parents: Record<string, string | null>;
  children: Record<string, string[]>; // key 'ROOT' for null
  getParent(id: string): string | null;
  getChildren(parentId: string | null): string[];
  setChildOrder(parentId: string | null, ids: string[]): void;
}

function makeAdapter(init: { parents: Record<string, string | null>; children: Record<string, string[]> }): FakeAdapter {
  const a: FakeAdapter = {
    parents: { ...init.parents },
    children: Object.fromEntries(Object.entries(init.children).map(([k, v]) => [k, v.slice()])),
    getParent(id) { return this.parents[id] ?? null; },
    getChildren(parentId) { return (this.children[parentId ?? 'ROOT'] ?? []).slice(); },
    setChildOrder(parentId, ids) { this.children[parentId ?? 'ROOT'] = ids.slice(); },
  };
  return a;
}

describe('createReorderOp / forward', () => {
  it('moves selected id up one slot among its siblings', () => {
    const a = makeAdapter({
      parents: { a: null, b: null, c: null },
      children: { ROOT: ['a', 'b', 'c'] },
    });
    createReorderOp({ ids: ['a'], direction: 'forward' }).apply(a);
    expect(a.children.ROOT).toEqual(['b', 'a', 'c']);
  });

  it('partitions multi-parent selection: each parent reorders independently', () => {
    const a = makeAdapter({
      parents: { a: null, b: null, x: 'g1', y: 'g1' },
      children: { ROOT: ['a', 'b'], g1: ['x', 'y'] },
    });
    createReorderOp({ ids: ['a', 'x'], direction: 'forward' }).apply(a);
    expect(a.children.ROOT).toEqual(['b', 'a']);
    expect(a.children.g1).toEqual(['y', 'x']);
  });

  it('invert restores the previous order per parent', () => {
    const a = makeAdapter({
      parents: { a: null, b: null, c: null },
      children: { ROOT: ['a', 'b', 'c'] },
    });
    const op = createReorderOp({ ids: ['a'], direction: 'forward' });
    op.apply(a);
    op.invert().apply(a);
    expect(a.children.ROOT).toEqual(['a', 'b', 'c']);
  });

  it('skips ids not present in their reported parent\'s children', () => {
    const a = makeAdapter({
      parents: { a: null, b: null, ghost: null },
      children: { ROOT: ['a', 'b'] }, // ghost is not actually here
    });
    createReorderOp({ ids: ['ghost', 'a'], direction: 'forward' }).apply(a);
    expect(a.children.ROOT).toEqual(['b', 'a']);
  });
});

describe('createReorderOp / backward', () => {
  it('moves selected id down one slot', () => {
    const a = makeAdapter({
      parents: { a: null, b: null, c: null },
      children: { ROOT: ['a', 'b', 'c'] },
    });
    createReorderOp({ ids: ['c'], direction: 'backward' }).apply(a);
    expect(a.children.ROOT).toEqual(['a', 'c', 'b']);
  });

  it('invert restores the previous order', () => {
    const a = makeAdapter({
      parents: { a: null, b: null, c: null },
      children: { ROOT: ['a', 'b', 'c'] },
    });
    const op = createReorderOp({ ids: ['c'], direction: 'backward' });
    op.apply(a);
    op.invert().apply(a);
    expect(a.children.ROOT).toEqual(['a', 'b', 'c']);
  });
});

describe('createReorderOp / front', () => {
  it('moves ids to the end preserving relative order', () => {
    const a = makeAdapter({
      parents: { a: null, b: null, c: null, d: null },
      children: { ROOT: ['a', 'b', 'c', 'd'] },
    });
    createReorderOp({ ids: ['a', 'c'], direction: 'front' }).apply(a);
    expect(a.children.ROOT).toEqual(['b', 'd', 'a', 'c']);
  });

  it('invert round-trips', () => {
    const a = makeAdapter({
      parents: { a: null, b: null, c: null },
      children: { ROOT: ['a', 'b', 'c'] },
    });
    const op = createReorderOp({ ids: ['a'], direction: 'front' });
    op.apply(a);
    op.invert().apply(a);
    expect(a.children.ROOT).toEqual(['a', 'b', 'c']);
  });
});

describe('createReorderOp / back', () => {
  it('moves ids to the start preserving relative order', () => {
    const a = makeAdapter({
      parents: { a: null, b: null, c: null, d: null },
      children: { ROOT: ['a', 'b', 'c', 'd'] },
    });
    createReorderOp({ ids: ['b', 'd'], direction: 'back' }).apply(a);
    expect(a.children.ROOT).toEqual(['b', 'd', 'a', 'c']);
  });
});

describe('createMoveToIndexOp', () => {
  it('places ids at index, preserving relative order', () => {
    const a = makeAdapter({
      parents: { a: null, b: null, c: null, d: null, e: null },
      children: { ROOT: ['a', 'b', 'c', 'd', 'e'] },
    });
    createMoveToIndexOp({ ids: ['a', 'd'], parentId: null, index: 2 }).apply(a);
    expect(a.children.ROOT).toEqual(['b', 'c', 'a', 'd', 'e']);
  });

  it('skips ids whose current parent does not match the target parent', () => {
    const a = makeAdapter({
      parents: { a: null, x: 'g1' },
      children: { ROOT: ['a'], g1: ['x'] },
    });
    createMoveToIndexOp({ ids: ['a', 'x'], parentId: null, index: 0 }).apply(a);
    expect(a.children.ROOT).toEqual(['a']);
    expect(a.children.g1).toEqual(['x']);
  });

  it('invert restores the prior order', () => {
    const a = makeAdapter({
      parents: { a: null, b: null, c: null },
      children: { ROOT: ['a', 'b', 'c'] },
    });
    const op = createMoveToIndexOp({ ids: ['c'], parentId: null, index: 0 });
    op.apply(a);
    op.invert().apply(a);
    expect(a.children.ROOT).toEqual(['a', 'b', 'c']);
  });
});

describe('inverting an inverse', () => {
  it('reapplies a reorder, and can be undone again', () => {
    const a = makeAdapter({
      parents: { a: null, b: null, c: null },
      children: { ROOT: ['a', 'b', 'c'] },
    });
    const op = createReorderOp({ ids: ['a'], direction: 'front' });
    op.apply(a);
    const inverse = op.invert();
    inverse.apply(a);
    const again = inverse.invert();
    again.apply(a);
    expect(a.children.ROOT).toEqual(['b', 'c', 'a']);
    again.invert().apply(a);
    expect(a.children.ROOT).toEqual(['a', 'b', 'c']);
  });

  it('reapplies a move to an index, and can be undone again', () => {
    const a = makeAdapter({
      parents: { a: null, b: null, c: null },
      children: { ROOT: ['a', 'b', 'c'] },
    });
    const op = createMoveToIndexOp({ ids: ['c'], parentId: null, index: 0 });
    op.apply(a);
    const inverse = op.invert();
    inverse.apply(a);
    const again = inverse.invert();
    again.apply(a);
    expect(a.children.ROOT).toEqual(['c', 'a', 'b']);
    again.invert().apply(a);
    expect(a.children.ROOT).toEqual(['a', 'b', 'c']);
  });
});

describe('createReorderOp across layers', () => {
  // `a`, `c` and `e` sit on the lower layer, `b` and `d` on the upper one, which paints above them all.
  const LAYER: Record<string, string> = { a: 'lower', b: 'upper', c: 'lower', d: 'upper', e: 'lower' };
  const cases: Array<[ReorderDirection, string, string[]]> = [
    ['forward', 'a', ['c', 'b', 'a', 'd', 'e']],
    ['backward', 'e', ['a', 'b', 'e', 'd', 'c']],
    ['front', 'a', ['c', 'b', 'e', 'd', 'a']],
    ['back', 'e', ['e', 'b', 'a', 'd', 'c']],
  ];
  it.each(cases)('%s steps %s among its own layer, the other layer keeping its slots', (direction, id, expected) => {
    const a = {
      ...makeAdapter({ parents: {}, children: { ROOT: ['a', 'b', 'c', 'd', 'e'] } }),
      getNode: (n: string) => ({ layer: LAYER[n] }),
    };
    const op = createReorderOp({ ids: [id], direction });
    op.apply(a);
    expect(a.children.ROOT).toEqual(expected);
    op.invert().apply(a);
    expect(a.children.ROOT).toEqual(['a', 'b', 'c', 'd', 'e']);
  });
});
