import { describe, expect, it } from 'vitest';
import { affineImage, writeBounds } from './boxes2d';
import { createReachTree } from './reachTree';
import { asNodeId, type NodeId } from 'core/scene/types';
import type { ReachSource } from './reachTypes';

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
  it('treats a copy that carries a child past every finite box as reaching everywhere', () => {
    const tree = createReachTree(copiedSource([1e305, 0, 0, 1e305, 0, 0]));
    tree.ensure();
    const far = { wanted: 1, regions: [{ box: [-5e5, -5e5, -5e5 + 10, -5e5 + 10] }] };
    expect(tree.childrenMeeting(null, ['g'], far)).toEqual(['g']);
  });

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
