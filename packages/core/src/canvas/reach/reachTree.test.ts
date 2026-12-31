import { describe, expect, it } from 'vitest';
import { affineImage, writeBounds } from './boxes2d';
import { createReachTree } from './reachTree';
import { asNodeId } from 'core/scene/types';
import type { NodeId } from '@weasel-js/routing';
import { BOX_NONE, type ReachSource } from './reachTypes';

/** A container `g` at the origin holding one child, painted again through `copy`. */
function copiedSource(copy: readonly [number, number, number, number, number, number]): ReachSource {
  const boxes: Record<string, [number, number, number, number]> = { g: [0, 0, 10, 10], c: [1e4, 1e4, 1e4 + 10, 1e4 + 10] };
  return {
    dim: 2,
    changesSince: () => ({ token: 0, ids: new Set(), parents: new Set(), structural: false }),
    childrenOf: (id) => (id === null ? ['g'] : id === 'g' ? ['c'] : []),
    parentOf: (id) => (id === 'g' ? null : id === 'c' ? 'g' : undefined),
    ownBox: (id, out, at) => {
      const [x0, y0, x1, y1] = boxes[id]!;
      return writeBounds({ x: x0, y: y0, width: x1 - x0, height: y1 - y0 }, null, out, at);
    },
    tagsOf: () => 1,
    imagesOf: (id) => (id === 'g' ? [affineImage(copy)] : null),
  };
}

describe('a reach tree', () => {

  it('still prunes a container whose copies stay finite and away from the view', () => {
    const tree = createReachTree(copiedSource([1, 0, 0, 1, 100, 0]));
    tree.ensure();
    const far = { wanted: 1, regions: [{ box: [-5e5, -5e5, -5e5 + 10, -5e5 + 10] }] };
    expect(tree.childrenMeeting(null, ['g'], far)).toEqual([]);
  });
});

/** A container `g` holding `c`, painted again shifted by `(dx, 0)`, with `c`'s box movable and each move fed. */
function movableSource(dx: number) {
  let token = 0;
  let pending = new Set<NodeId>();
  const box = { c: [0, 0, 10, 10] as [number, number, number, number] };
  let shift = dx;
  const source: ReachSource = {
    dim: 2,
    changesSince: () => {
      const ids = pending;
      pending = new Set();
      return { token: ++token, ids, parents: new Set(), structural: false };
    },
    childrenOf: (id) => (id === null ? ['g'] : id === 'g' ? ['c'] : []),
    parentOf: (id) => (id === 'g' ? null : id === 'c' ? 'g' : undefined),
    ownBox: (id, out, at) => {
      if (id === 'g') return 0;
      const [x0, y0, x1, y1] = box.c;
      return writeBounds({ x: x0, y: y0, width: x1 - x0, height: y1 - y0 }, null, out, at);
    },
    tagsOf: () => 1,
    imagesOf: (id) => (id === 'g' ? [affineImage([1, 0, 0, 1, shift, 0])] : null),
  };
  return {
    source,
    moveChild: (x: number) => {
      box.c = [x, 0, x + 10, 10];
      pending.add(asNodeId('c'));
    },
    shiftCopies: (to: number) => {
      shift = to;
      pending.add(asNodeId('g'));
    },
  };
}

function damaged(setup: ReturnType<typeof movableSource>): { tree: ReturnType<typeof createReachTree>; seen: (number[] | 'all')[] } {
  const seen: (number[] | 'all')[] = [];
  const tree = createReachTree(setup.source, undefined, (b) => seen.push(b === 'all' ? 'all' : Array.from(b)));
  tree.ensure();
  return { tree, seen };
}

const covers = (boxes: readonly (number[] | 'all')[], want: number[]) =>
  boxes.some((b) => b === 'all' || (b[0]! <= want[0]! && b[1]! <= want[1]! && b[2]! >= want[2]! && b[3]! >= want[3]!));

describe('a reach tree\'s damage', () => {
  it('reports where a container paints copies of a moved child, before and after', () => {
    const setup = movableSource(1000);
    const { tree, seen } = damaged(setup);
    setup.moveChild(50);
    tree.ensure();
    for (const want of [[0, 0, 10, 10], [50, 0, 60, 10], [1000, 0, 1010, 10], [1050, 0, 1060, 10]]) {
      expect(covers(seen, want), JSON.stringify(want)).toBe(true);
    }
  });

  it('reports where a container\'s copies were and are when the copies themselves move', () => {
    const setup = movableSource(1000);
    const { tree, seen } = damaged(setup);
    setup.shiftCopies(2000);
    tree.ensure();
    for (const want of [[1000, 0, 1010, 10], [2000, 0, 2010, 10]]) {
      expect(covers(seen, want), JSON.stringify(want)).toBe(true);
    }
  });
});

describe('a wide container', () => {
  it('answers only from the children it is given, in their order', () => {
    const kids = Array.from({ length: 8 }, (_, i) => `k${i}`);
    const source: ReachSource = {
      dim: 2,
      changesSince: () => ({ token: 0, ids: new Set(), parents: new Set(), structural: false }),
      childrenOf: (id) => (id === null ? kids : []),
      parentOf: (id) => (kids.includes(id) ? null : undefined),
      ownBox: (_id, out, at) => writeBounds({ x: 0, y: 0, width: 10, height: 10 }, null, out, at),
      tagsOf: () => 1,
    };
    const tree = createReachTree(source, 4);
    tree.ensure();
    const q = { wanted: 1, regions: [{ box: [0, 0, 5, 5] }] };
    expect(tree.childrenMeeting(null, [...kids], q)).toEqual(kids);
    expect(tree.childrenMeeting(null, ['k5', 'k2'], q)).toEqual(['k5', 'k2']);
  });
});

describe('a record moved up while its children change', () => {
  it('recomputes once, after its children', () => {
    const kids: Record<string, string[]> = { root: ['a'], a: ['b'], b: ['x'], x: ['y'], y: [], z: [] };
    const parent: Record<string, string | null> = { a: null, b: 'a', x: 'b', y: 'x' };
    let pending: { ids: Set<string>; parents: Set<string | null> } = { ids: new Set(), parents: new Set() };
    let token = 0;
    const asked = new Map<string | null, number>();
    const source: ReachSource = {
      dim: 2,
      changesSince: () => {
        const { ids, parents } = pending;
        pending = { ids: new Set(), parents: new Set() };
        return { token: ++token, ids: ids as Set<NodeId>, parents: parents as Set<NodeId | null>, structural: false };
      },
      childrenOf: (id) => {
        asked.set(id, (asked.get(id) ?? 0) + 1);
        return kids[id ?? 'root']!;
      },
      parentOf: (id) => parent[id],
      ownBox: (id, out, at) => writeBounds({ x: id === 'z' ? 50 : 0, y: 0, width: 10, height: 10 }, null, out, at),
      tagsOf: () => 1,
    };
    const tree = createReachTree(source);
    tree.ensure();
    // `x` leaves `b` for the roots, and takes a new child `z`.
    kids.b = [];
    kids.root = ['a', 'x'];
    kids.x = ['y', 'z'];
    parent.x = null;
    parent.z = 'x';
    pending = { ids: new Set(['x', 'y', 'z']), parents: new Set(['b', null, 'x']) };
    asked.clear();
    tree.ensure();
    expect(asked.get('x')).toBe(1);
    expect(tree.reachOf('x')).toEqual(Float64Array.of(0, 0, 60, 10));
  });
});

describe('a reach tree\'s token', () => {
  /** `movableSource`, its child's box read throwing while `fail.c` is set, and its feed answering `'unknown'` while `fail.feed` is. */
  function failing() {
    const setup = movableSource(1000);
    const fail = { c: false, feed: false };
    const source: ReachSource = {
      ...setup.source,
      changesSince: (token) => {
        const changed = setup.source.changesSince(token);
        return fail.feed ? { ...changed, ids: 'unknown' } : changed;
      },
      ownBox: (id, out, at) => {
        if (id === 'c' && fail.c) {
          fail.c = false;
          throw new Error('pose');
        }
        return setup.source.ownBox(id, out, at);
      },
    };
    return { setup, fail, source };
  }

  it('is not held after a first build that throws, so the next ensure builds again', () => {
    const { fail, source } = failing();
    const tree = createReachTree(source);
    fail.c = true;
    expect(() => tree.ensure()).toThrow('pose');
    expect(tree.ensure()).toBe(true);
    expect(tree.reachOf('c')).toEqual(Float64Array.of(0, 0, 10, 10));
  });

  it('is not held after a refresh that throws, so the next ensure repairs the tree and reports everything', () => {
    const { setup, fail, source } = failing();
    const seen: (number[] | 'all')[] = [];
    const tree = createReachTree(source, undefined, (b) => seen.push(b === 'all' ? 'all' : Array.from(b)));
    tree.ensure();
    setup.moveChild(50);
    fail.c = true;
    expect(() => tree.ensure()).toThrow('pose');
    seen.length = 0;
    expect(tree.ensure()).toBe(true);
    expect(tree.reachOf('c')).toEqual(Float64Array.of(50, 0, 60, 10));
    expect(seen).toContain('all');
  });

  it('forgets every box when it declines a rebuild', () => {
    const { fail, source } = failing();
    const tree = createReachTree(source);
    tree.ensure();
    expect(tree.stats().records).toBe(2);
    fail.feed = true;
    expect(tree.ensure(false)).toBe(false);
    expect(tree.reachOf('c')).toBeNull();
    expect(tree.stats().records).toBe(0);
    fail.feed = false;
    expect(tree.ensure()).toBe(true);
    expect(tree.reachOf('c')).toEqual(Float64Array.of(0, 0, 10, 10));
  });

  it('forgets every box on invalidate', () => {
    const { source } = failing();
    const tree = createReachTree(source);
    tree.ensure();
    tree.invalidate();
    expect(tree.reachOf('c')).toBeNull();
    expect(tree.stats().records).toBe(0);
  });
});

describe('coalesced reparenting', () => {
  it('refreshes when two records swap places, the first named pointing at the second before the second moves', () => {
    // A holds B; then A is edited, B moves to the roots, and A moves under B, all before one refresh.
    const kids: Record<string, string[]> = { root: ['A'], A: ['B'], B: [] };
    const parent: Record<string, string | null> = { A: null, B: 'A' };
    let pending: { ids: Set<string>; parents: Set<string | null> } = { ids: new Set(), parents: new Set() };
    let token = 0;
    const source: ReachSource = {
      dim: 2,
      changesSince: () => {
        const { ids, parents } = pending;
        pending = { ids: new Set(), parents: new Set() };
        return { token: ++token, ids: ids as Set<NodeId>, parents: parents as Set<NodeId | null>, structural: false };
      },
      childrenOf: (id) => kids[id ?? 'root']!,
      parentOf: (id) => parent[id],
      ownBox: (id, out, at) => writeBounds({ x: id === 'A' ? 0 : 100, y: 0, width: 10, height: 10 }, null, out, at),
      tagsOf: () => 1,
    };
    const tree = createReachTree(source);
    tree.ensure();
    kids.root = ['B'];
    kids.B = ['A'];
    kids.A = [];
    parent.B = null;
    parent.A = 'B';
    pending = { ids: new Set(['A', 'B']), parents: new Set([null, 'A', 'B']) };
    expect(tree.ensure()).toBe(true);
    expect(tree.reachOf('B')).toEqual(Float64Array.of(0, 0, 110, 10));
    expect(tree.reachOf('A')).toEqual(Float64Array.of(0, 0, 10, 10));
  });
});

describe('a reach tree telling its source what it drops', () => {
  it('names each removed node, and null when it builds from the whole scene or forgets', () => {
    const setup = movableSource(1000);
    const dropped: (string | null)[] = [];
    let gone = false;
    const source: ReachSource = {
      ...setup.source,
      parentOf: (id) => (gone && id === 'c' ? undefined : setup.source.parentOf(id)),
      childrenOf: (id) => (gone && id === 'g' ? [] : setup.source.childrenOf(id)),
      dropped: (id) => dropped.push(id),
    };
    const tree = createReachTree(source);
    tree.ensure();
    expect(dropped).toEqual([null]);
    gone = true;
    setup.moveChild(0);
    tree.ensure();
    expect(dropped).toEqual([null, 'c']);
    tree.invalidate();
    expect(dropped).toEqual([null, 'c', null]);
  });
});

describe('damage under copies computed from a child list', () => {
  /** `h` copies everything it holds 500 down; `g`, inside it, copies its children 1000 right per child it holds. */
  function spacedByCount() {
    const kids: Record<string, string[]> = { root: ['h'], h: ['g'], g: ['c1'], c1: [], c2: [] };
    const parent: Record<string, string | null> = { h: null, g: 'h', c1: 'g' };
    const at: Record<string, number> = { c1: 0, c2: 20 };
    let pending: { ids: Set<string>; parents: Set<string | null> } = { ids: new Set(), parents: new Set() };
    let token = 0;
    const source: ReachSource = {
      dim: 2,
      changesSince: () => {
        const { ids, parents } = pending;
        pending = { ids: new Set(), parents: new Set() };
        return { token: ++token, ids: ids as Set<NodeId>, parents: parents as Set<NodeId | null>, structural: false };
      },
      childrenOf: (id) => kids[id ?? 'root']!,
      parentOf: (id) => parent[id],
      ownBox: (id, out, o) => (id in at ? writeBounds({ x: at[id]!, y: 0, width: 10, height: 10 }, null, out, o) : 0),
      tagsOf: () => 1,
      imagesOf: (id) => (id === 'h' ? [affineImage([1, 0, 0, 1, 0, 500])] : id === 'g' ? [affineImage([1, 0, 0, 1, 1000 * kids.g!.length, 0])] : null),
    };
    const seen: (number[] | 'all')[] = [];
    const tree = createReachTree(source, undefined, (b) => seen.push(b === 'all' ? 'all' : Array.from(b)));
    tree.ensure();
    const change = (ids: string[], parents: (string | null)[]) => {
      pending = { ids: new Set(ids), parents: new Set(parents) };
      seen.length = 0;
      tree.ensure();
    };
    return { kids, parent, change, seen };
  }

  const shifted = (x: number, y: number) => [x, y, x + 10, y + 10];

  it('reports an untouched sibling\'s old and new copies when a child is added', () => {
    const { kids, parent, change, seen } = spacedByCount();
    kids.g = ['c1', 'c2'];
    parent.c2 = 'g';
    change(['c2'], ['g']);
    for (const want of [shifted(1000, 0), shifted(1000, 500), shifted(2000, 0), shifted(2000, 500)]) {
      expect(covers(seen, want), JSON.stringify(want)).toBe(true);
    }
  });

  it('reports the remaining child\'s old and new copies when a child is removed', () => {
    const { kids, parent, change, seen } = spacedByCount();
    kids.g = ['c1', 'c2'];
    parent.c2 = 'g';
    change(['c2'], ['g']);
    kids.g = ['c1'];
    delete parent.c2;
    change(['c2'], ['g']);
    for (const want of [shifted(2000, 0), shifted(2000, 500), shifted(1000, 0), shifted(1000, 500), shifted(2020, 0)]) {
      expect(covers(seen, want), JSON.stringify(want)).toBe(true);
    }
  });

  it('reports a sibling\'s copies when another child is reparented out', () => {
    const { kids, parent, change, seen } = spacedByCount();
    kids.g = ['c1', 'c2'];
    parent.c2 = 'g';
    change(['c2'], ['g']);
    kids.g = ['c2'];
    kids.root = ['h', 'c1'];
    parent.c1 = null;
    change(['c1'], ['g', null]);
    for (const want of [shifted(2020, 0), shifted(2020, 500), shifted(1020, 0), shifted(1020, 500), shifted(2000, 500)]) {
      expect(covers(seen, want), JSON.stringify(want)).toBe(true);
    }
  });
});

it('keeps the original copy transform for old damage', () => {
  const matrix: [number, number, number, number, number, number] = [1, 0, 0, 1, 1000, 0];
  const setup = movableSource(1000);
  setup.source.imagesOf = (id) => {
    if (id !== 'g') return null;
    matrix[4] = 1000;
    return [affineImage(matrix)];
  };
  const { tree, seen } = damaged(setup);
  matrix[4] = 2000;
  setup.moveChild(50);
  tree.ensure();
  expect(covers(seen, [1000, 0, 1010, 10])).toBe(true);
  expect(covers(seen, [1050, 0, 1060, 10])).toBe(true);
});

it('omits a copy that returns an empty box without writing coordinates', () => {
  const source = copiedSource([1, 0, 0, 1, 0, 0]);
  source.ownBox = (id, out, at) => id === 'g' ? BOX_NONE
    : writeBounds({ x: 100, y: 100, width: 10, height: 10 }, null, out, at);
  source.imagesOf = (id) => id === 'g' ? [() => BOX_NONE] : null;
  const tree = createReachTree(source);
  tree.ensure();
  expect(Array.from(tree.reachOf('g') as Float64Array)).toEqual([100, 100, 110, 110]);
  expect(tree.childrenMeeting(null, ['g'], { wanted: 1, regions: [{ box: [0, 0, 10, 10] }] })).toEqual([]);
});

it('filters contained children by their reach tags and whether they paint', () => {
  const source = copiedSource([1, 0, 0, 1, 0, 0]);
  source.childrenOf = (id) => id === null ? ['g', 'c', 'empty'] : [];
  source.parentOf = () => null;
  source.tagsOf = (id) => id === 'c' ? 2 : 1;
  const ownBox = source.ownBox;
  source.ownBox = (id, out, at) => id === 'empty' ? BOX_NONE : ownBox(id, out, at);
  const tree = createReachTree(source);
  tree.ensure();
  expect(tree.childrenMeeting(null, ['g', 'c', 'empty'], { wanted: 1, regions: [{ box: [-1, -1, 20000, 20000] }] })).toEqual(['g']);

  const kids = ['g', 'c'];
  source.childrenOf = (id) => id === null ? kids : [];
  source.tagsOf = (id) => id === 'c' ? 0 : 1;
  const wide = createReachTree(source, 2);
  wide.ensure();
  expect(wide.childrenMeeting(null, kids, { wanted: 1, regions: [{ box: [-1, -1, 20000, 20000] }] })).toEqual(['g']);
});

it('refreshes and damages parent paint on child-list edits', () => {
  const source = copiedSource([1, 0, 0, 1, 0, 0]);
  let children: NodeId[] = [];
  source.childrenOf = (id) => id === null ? ['g'] : id === 'g' ? children : [];
  source.parentOf = (id) => id === 'g' ? null : children.includes(asNodeId(id)) ? 'g' : undefined;
  source.imagesOf = () => null;
  source.ownBox = (id, out, at) => writeBounds({
    x: id === 'g' ? children.length * 100 : 1000, y: 0, width: 10, height: 10,
  }, null, out, at);
  let token = 0;
  source.changesSince = () => ({ token, ids: new Set([asNodeId('c')]), parents: new Set([asNodeId('g')]), structural: true });
  const seen: (number[] | 'all')[] = [];
  const tree = createReachTree(source, undefined, (box) => seen.push(box === 'all' ? box : Array.from(box)));
  tree.ensure();
  for (const next of [[asNodeId('c')], []]) {
    seen.length = 0;
    children = next;
    token++;
    tree.ensure();
    expect(covers(seen, [0, 0, 10, 10])).toBe(true);
    expect(covers(seen, [100, 0, 110, 10])).toBe(true);
    expect(tree.reachOf('g')?.[0]).toBe(next.length * 100);
  }
});

it('keeps half-space boundary hits in narrow and wide containers', () => {
  const kids = ['a', 'b', 'c', 'd'];
  const source = copiedSource([1, 0, 0, 1, 0, 0]);
  source.childrenOf = (id) => id === null ? kids : [];
  source.parentOf = () => null;
  source.ownBox = (_id, out, at) => writeBounds({ x: 0.1, y: 0.2, width: 0, height: 0 }, null, out, at);
  for (const wideAt of [2, 8]) {
    const tree = createReachTree(source, wideAt);
    tree.ensure();
    expect(tree.childrenMeeting(null, kids, {
      wanted: 1, regions: [{ planes: [{ normal: [-1, -1], offset: 0.3 }] }],
    })).toEqual(kids);
  }
});
