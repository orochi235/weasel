import { describe, it, expect } from 'vitest';
import { applyBooleanOp, previewBooleanOp, type BooleansAdapter } from './booleans';
import { boundsOfPath, pathContainsPoint, type Path } from '@weasel-js/geom';
import { NodeOutlineError, type NodeOutline, asNodeId } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import type { Op } from '@weasel-js/history';
import { IDENTITY_POSE_COMPOSITION, createScene, defaultCommitAdapter } from '@weasel-js/core/engine';
import { rootsTreeForTests as rootsTree } from '@weasel-js/core/test-seams';

function rect(id: string, x: number, y: number, w: number, h: number) {
  return {
    id: id as NodeId,
    path: { kind: 'rect', x, y, width: w, height: h } as Path,
  };
}

function makeAdapter(nodes: { id: NodeId; path: Path }[]): {
  adapter: BooleansAdapter;
  state: {
    inserted: { id: string; path: Path }[];
    removed: string[];
    selection: NodeId[];
    batches: { ops: Op[]; label: string }[];
  };
} {
  const state = {
    inserted: [] as { id: string; path: Path }[],
    removed: [] as string[],
    selection: [] as NodeId[],
    batches: [] as { ops: Op[]; label: string }[],
  };
  let nextId = 1;
  const idx = new Map(nodes.map((n, i) => [n.id, i]));
  const paths = new Map(nodes.map((n) => [n.id, n.path]));
  const live = new Map<string, { id: string }>(nodes.map((n) => [n.id, n]));
  const adapter: BooleansAdapter = {
    ...rootsTree([], (id) => live.get(id)),
    getSelection: () => nodes.map((n) => n.id),
    getWorldPath: (id) => paths.get(id),
    compareZ: (a, b) => (idx.get(a) ?? 0) - (idx.get(b) ?? 0),
    createPathNode: (path, producedBy) => {
      const node = { id: `result_${nextId++}`, path };
      // Carry the path through for assertions.
      (node as any).path = path;
      (node as any).producedBy = producedBy;
      return node;
    },
    insertNode: (node) => { live.set(node.id, node); state.inserted.push(node as any); },
    removeNode: (id) => { live.delete(id); state.removed.push(id); },
    setSelection: (ids) => { state.selection = ids; },
    applyOps: (ops, label) => {
      state.batches.push({ ops, label: label ?? '' });
      for (const op of ops) op.apply(adapter);
    },
  };
  return { adapter, state };
}

describe('applyBooleanOp', () => {
  it('union: deletes inputs, inserts one result, selects the result, one batch', () => {
    const h = makeAdapter([
      rect('a', 0, 0, 10, 10),
      rect('b', 5, 5, 10, 10),
    ]);
    const result = applyBooleanOp(h.adapter, 'union');
    expect(result.kind).toBe('applied');
    expect(h.state.batches).toHaveLength(1);
    expect(h.state.removed.sort()).toEqual(['a', 'b']);
    expect(h.state.inserted).toHaveLength(1);
    expect(h.state.selection).toEqual([h.state.inserted[0].id]);
  });

  it('captures full nodes via adapter.getNode so undo restores fields (regression)', () => {
    // Adapters that expose `getNode` should have the full obj round-trip
    // through the delete op's invert path. Without it, undo restores only
    // `{ id }` stubs and consumers reading `path`/`fill`/etc. crash.
    const fullA = { id: 'a' as NodeId, path: rect('a', 0, 0, 10, 10).path, fill: '#f00', custom: 'A' };
    const fullB = { id: 'b' as NodeId, path: rect('b', 5, 5, 10, 10).path, fill: '#0f0', custom: 'B' };
    const h = makeAdapter([
      { id: fullA.id, path: fullA.path },
      { id: fullB.id, path: fullB.path },
    ]);
    h.adapter.getNode = (id) => (h.state.removed.includes(id) ? undefined : id === fullA.id ? fullA : id === fullB.id ? fullB : undefined);
    applyBooleanOp(h.adapter, 'union');
    const deleteOps = h.state.batches[0].ops.filter((o) => o.label === undefined || !('insert' in o));
    // Invert each delete op and apply — should restore the full object.
    const restored: { id: string }[] = [];
    const restoringAdapter = {
      ...rootsTree(),
      insertNode: (n: { id: string }) => restored.push(n),
      removeNode: () => { /* ignore — we're only asserting inserts here */ },
      setSelection: () => { /* select-op inverts also fire on undo */ },
    };
    for (const op of h.state.batches[0].ops) {
      const inv = op.invert();
      inv.apply(restoringAdapter);
    }
    const inserted = restored.find((n) => n.id === 'a');
    expect(inserted).toBeDefined();
    expect((inserted as typeof fullA).fill).toBe('#f00');
    expect((inserted as typeof fullA).custom).toBe('A');
    expect((inserted as typeof fullA).path).toBeDefined();
    void deleteOps;
  });

  it('no-op when selection has 0 paths', () => {
    const h = makeAdapter([]);
    const result = applyBooleanOp(h.adapter, 'union');
    expect(result.kind).toBe('noop');
    expect(h.state.batches).toHaveLength(0);
  });

  it('no-op when selection has only non-path nodes (getWorldPath returns undefined)', () => {
    const nodes = [{ id: 'g1' as NodeId, path: null as any }];
    const adapter: BooleansAdapter = {
      ...rootsTree(nodes.map((n) => n.id)),
      getSelection: () => nodes.map((n) => n.id),
      getWorldPath: () => undefined,
      compareZ: () => 0,
      createPathNode: () => ({ id: 'x' }),
      applyOps: () => {},
    };
    const result = applyBooleanOp(adapter, 'union');
    expect(result.kind).toBe('noop');
  });
});

describe('BooleansAdapter', () => {
  it('needs a way to commit: applyOps, or the mutators applying the ops calls', () => {
    const reads = {
      ...rootsTree([]),
      getSelection: () => [],
      getWorldPath: () => undefined,
      compareZ: () => 0,
      createPathNode: () => ({ id: 'x' }),
    };
    // @ts-expect-error neither applyOps nor insertNode, removeNode, and setSelection
    const neither: BooleansAdapter = reads;
    const mutators: BooleansAdapter = { ...reads, insertNode: () => {}, removeNode: () => {}, setSelection: () => {} };
    // A preview reads alone.
    expect(previewBooleanOp(reads, 'union').kind).toBe('noop');
    expect([neither, mutators]).toHaveLength(2);
  });
});

describe('applyBooleanOp — operation-specific behavior', () => {
  it('subtract: noop when < 2 paths selected', () => {
    const h = makeAdapter([rect('a', 0, 0, 10, 10)]);
    const result = applyBooleanOp(h.adapter, 'subtract');
    expect(result).toEqual({ kind: 'noop', reason: 'too-few-for-subtract' });
    expect(h.state.batches).toHaveLength(0);
  });

  it('subtract: result is back − front (z-order: back first)', () => {
    // 'a' at index 0 (back), 'b' at index 1 (front)
    const h = makeAdapter([
      rect('a', 0, 0, 10, 10),
      rect('b', 5, 5, 10, 10),
    ]);
    const result = applyBooleanOp(h.adapter, 'subtract');
    expect(result.kind).toBe('applied');
    expect(h.state.inserted).toHaveLength(1);
    const path = h.state.inserted[0]!.path;
    expect(pathContainsPoint(path, 2, 2)).toBe(true);
    expect(pathContainsPoint(path, 12, 12)).toBe(false);
  });

  it('intersect of disjoint inputs: noop with reason empty-result', () => {
    const h = makeAdapter([
      rect('a', 0, 0, 5, 5),
      rect('b', 10, 10, 5, 5),
    ]);
    const result = applyBooleanOp(h.adapter, 'intersect');
    expect(result).toEqual({ kind: 'noop', reason: 'empty-result' });
    expect(h.state.batches).toHaveLength(0);
  });

  it('divide: emits one node per region (3 for two overlapping rects)', () => {
    const h = makeAdapter([
      rect('a', 0, 0, 10, 10),
      rect('b', 5, 5, 10, 10),
    ]);
    const result = applyBooleanOp(h.adapter, 'divide');
    expect(result.kind).toBe('applied');
    expect(h.state.inserted).toHaveLength(3);
    expect(h.state.selection).toHaveLength(3);
  });

  it('crop: clips sources to the topmost path, emits N-1 results, deletes all sources including the mask', () => {
    // a, b sit below; mask on top covers only the right halves of both.
    const h = makeAdapter([
      rect('a', 0, 0, 10, 10),
      rect('b', 0, 10, 10, 10),
      rect('mask', 5, 0, 20, 20),
    ]);
    const result = applyBooleanOp(h.adapter, 'crop');
    expect(result.kind).toBe('applied');
    expect(h.state.inserted).toHaveLength(2);
    // All three sources should be removed (mask is consumed too).
    expect(h.state.removed.sort()).toEqual(['a', 'b', 'mask']);
    expect(h.state.selection).toHaveLength(2);
  });

  it('crop: noop when sources lie entirely outside the mask', () => {
    const h = makeAdapter([
      rect('a', 0, 0, 5, 5),
      rect('b', 100, 100, 5, 5), // far from mask
      rect('mask', 50, 50, 5, 5), // disjoint from both sources
    ]);
    const result = applyBooleanOp(h.adapter, 'crop');
    expect(result.kind).toBe('noop');
    if (result.kind === 'noop') expect(result.reason).toBe('empty-result');
  });

  it('passes the op kind to createPathNode as producedBy', () => {
    // Adapters that want layer-icon provenance (e.g. WeaselDraw) read
    // the second arg of createPathNode to tag the minted node.
    const h = makeAdapter([
      rect('a', 0, 0, 10, 10),
      rect('b', 5, 5, 10, 10),
    ]);
    applyBooleanOp(h.adapter, 'intersect');
    expect(h.state.inserted).toHaveLength(1);
    expect((h.state.inserted[0] as any).producedBy).toBe('intersect');
    const h2 = makeAdapter([
      rect('a', 0, 0, 10, 10),
      rect('b', 5, 5, 10, 10),
    ]);
    applyBooleanOp(h2.adapter, 'divide');
    for (const n of h2.state.inserted) {
      expect((n as any).producedBy).toBe('divide');
    }
  });

  it('one batch is dispatched per applied op (single undo step)', () => {
    const h = makeAdapter([
      rect('a', 0, 0, 10, 10),
      rect('b', 5, 5, 10, 10),
    ]);
    applyBooleanOp(h.adapter, 'union');
    expect(h.state.batches).toHaveLength(1);
    expect(h.state.batches[0].label).toBe('Union');
  });
});

// Z-order-aware harness: the adapter's tree lists the paths, so the kit emits
// an `ops.moveToIndex` after the inserts to drop results into the topmost
// source's z-slot.
function makeZOrderedAdapter(initialOrder: { id: string; path: Path }[]) {
  // A single ordered list under parentId=null. Newly-inserted nodes append
  // to the end. `setChildOrder` replaces the order outright.
  const order: string[] = initialOrder.map((n) => n.id);
  const paths = new Map(initialOrder.map((n) => [n.id, n.path]));
  let nextId = 1;
  const adapter: BooleansAdapter = {
    getNode: (id) => (order.includes(id) ? { id } : undefined),
    getSelection: () => initialOrder.map((n) => n.id as NodeId),
    getWorldPath: (id) => paths.get(id),
    compareZ: (a, b) => order.indexOf(a) - order.indexOf(b),
    createPathNode: (path) => {
      const id = `result_${nextId++}`;
      paths.set(id, path);
      return { id };
    },
    insertNode: (node, index) => { if (!order.includes(node.id)) order.splice(index ?? order.length, 0, node.id); },
    removeNode: (id) => {
      const i = order.indexOf(id);
      if (i >= 0) order.splice(i, 1);
      paths.delete(id);
    },
    getChildren: (parentId) => (parentId === null ? order.slice() : []),
    setChildOrder: (_parentId, ids) => { order.length = 0; order.push(...ids); },
    getParent: (_id) => null,
    setSelection: () => {},
    applyOps: (ops) => {
      for (const op of ops) op.apply(adapter);
    },
  };
  return { adapter, order };
}

describe('applyBooleanOp — z-position among root siblings', () => {
  it('places the union result at the topmost source\'s z-slot', () => {
    // Bottom-up order: a, b, c, d. Selection: b and c. Topmost in
    // selection = c at index 2.
    const h = makeZOrderedAdapter([
      rect('a', 0, 0, 10, 10),
      rect('b', 0, 0, 10, 10),
      rect('c', 5, 5, 10, 10),
      rect('d', 0, 0, 10, 10),
    ]);
    // Restrict selection to b + c only.
    h.adapter.getSelection = () => ['b' as NodeId, 'c' as NodeId];
    applyBooleanOp(h.adapter, 'union');
    // After deletes + insert + move: order is [a, result, d] with the
    // result occupying what was c's slot (index 2 pre-batch → index 1
    // post-deletes since 'b' at index 1 was also removed).
    expect(h.order).toHaveLength(3); // a, result, d
    expect(h.order[0]).toBe('a');
    expect(h.order[2]).toBe('d');
    // The middle slot is the new result node.
    expect(h.order[1]).toMatch(/^result_/);
  });

  it('keeps an untouched sibling between the sources of divide pieces', () => {
    const h = makeZOrderedAdapter([
      rect('a', 0, 0, 10, 10),
      rect('b', 0, 0, 10, 10),
      rect('c', 5, 5, 10, 10),
      rect('d', 0, 0, 10, 10),
    ]);
    h.adapter.getSelection = () => ['a' as NodeId, 'c' as NodeId];
    applyBooleanOp(h.adapter, 'divide');
    expect(h.order).toHaveLength(5);
    expect(h.order[0]).toMatch(/^result_/);
    expect(h.order[1]).toBe('b');
    expect(h.order[2]).toMatch(/^result_/);
    expect(h.order[3]).toMatch(/^result_/);
    expect(h.order[4]).toBe('d');
  });

  it('leaves the result where the insert put it when no parent lists the sources', () => {
    // `makeAdapter`'s tree is empty, so no source has a slot to take.
    const h = makeAdapter([
      rect('a', 0, 0, 10, 10),
      rect('b', 5, 5, 10, 10),
    ]);
    const result = applyBooleanOp(h.adapter, 'union');
    expect(result.kind).toBe('applied');
    // Confirm the batch doesn't include a MoveToIndex op (just delete +
    // insert + setSelection = 4 ops total).
    expect(h.state.batches[0].ops).toHaveLength(4);
  });
});

describe('applyBooleanOp — z-position from getParent / getChildren', () => {
  // Render order and sibling order disagree inside `g`: `top` and `g0`'s child
  // come first in render order, so a render index is never a sibling index.
  function nested() {
    const scene = createScene<{ path?: Path }, 'default', Path>({ composition: IDENTITY_POSE_COMPOSITION, systemLayers: [{ id: 'default' }] });
    const add = (id: string, x: number, parent?: string) => scene.add({
      id: asNodeId(id), kind: 'mark', layer: 'default',
      pose: { kind: 'rect', x, y: 0, width: 10, height: 10 },
      data: { path: { kind: 'rect', x, y: 0, width: 10, height: 10 } },
      ...(parent ? { parent: asNodeId(parent) } : {}),
    });
    const box = { kind: 'rect', x: 0, y: 0, width: 0, height: 0 } as Path;
    add('top', 100);
    scene.add({ id: asNodeId('g0'), kind: 'group', layer: 'default', pose: box, data: {} });
    add('g0a', 200, 'g0');
    scene.add({ id: asNodeId('g'), kind: 'group', layer: 'default', pose: box, data: {} });
    add('below', 300, 'g');
    add('a', 0, 'g');
    add('b', 5, 'g');
    add('above', 400, 'g');
    const sources: string[] = [];
    let n = 0;
    const adapter: BooleansAdapter = {
      ...defaultCommitAdapter(scene),
      getWorldPath: (id) => scene.get(asNodeId(id))?.data.path,
      compareZ: (x, y) => {
        const order = [...scene.renderOrder()];
        return order.indexOf(asNodeId(x)) - order.indexOf(asNodeId(y));
      },
      createPathNode: (path, _op, sourceId) => {
        sources.push(sourceId);
        const parent = scene.get(asNodeId(sourceId))?.parent;
        return { id: `r${n++}`, kind: 'mark', layer: 'default', pose: path, data: { path }, parent } as { id: string };
      },
      applyOps: (ops, label) => { scene.applyBatch(ops, label ?? 'Booleans', adapter); },
    };
    scene.setSelection([asNodeId('a'), asNodeId('b')]);
    return { scene, adapter, sources };
  }

  it('hands createPathNode the topmost source, whose slot the result takes', () => {
    const { adapter, sources } = nested();
    applyBooleanOp(adapter, 'union');
    expect(sources).toEqual(['b']);
  });

  it('places the result at the topmost source\'s sibling index', () => {
    const { scene, adapter } = nested();
    const result = applyBooleanOp(adapter, 'union');
    const ids = result.kind === 'applied' ? result.resultIds : [];
    expect([...scene.childrenOf(asNodeId('g'))]).toEqual(['below', ...ids, 'above']);
    expect([...scene.roots]).toEqual(['top', 'g0', 'g']);
  });

  it('restores each source to its sibling index on undo', () => {
    const { scene, adapter } = nested();
    applyBooleanOp(adapter, 'union');
    scene.undo();
    expect([...scene.childrenOf(asNodeId('g'))]).toEqual(['below', 'a', 'b', 'above']);
  });
});

describe('applyBooleanOp with an outline operand', () => {
  // A node with no path of its own whose painter outlines it: an 'I' stem.
  const STEM: Path = { kind: 'rect', x: 90, y: 20, width: 12, height: 110 };
  const outline = (path: () => Path): NodeOutline => ({
    stroked: false, path, parts: () => [{ path: path(), fill: null }], load: () => Promise.resolve(),
  });

  function withOutline(o: NodeOutline) {
    const h = makeAdapter([
      { id: 'bar' as NodeId, path: { kind: 'rect', x: -50, y: 40, width: 300, height: 10 } },
      { id: 'label' as NodeId, path: undefined as unknown as Path },
    ]);
    h.adapter.getOutline = (id) => (id === 'label' ? o : undefined);
    return h;
  }

  it('reads a node\'s outline as its operand geometry', () => {
    const h = withOutline(outline(() => STEM));
    const result = applyBooleanOp(h.adapter, 'intersect');
    expect(result.kind).toBe('applied');
    const b = boundsOfPath(h.state.inserted[0].path);
    expect(b.width).toBeCloseTo(12, 3);
    expect(b.height).toBeCloseTo(10, 3);
  });

  it('drops an outline that inks nothing as an operand whether or not strokes are counted', () => {
    const blank = { kind: 'polygon', commands: [] } as unknown as Path;
    const ignored = applyBooleanOp(withOutline(outline(() => blank)).adapter, 'intersect');
    for (const strokes of ['unfilled', 'include'] as const) {
      expect(applyBooleanOp(withOutline(outline(() => blank)).adapter, 'intersect', { strokes })).toEqual(ignored);
    }
  });

  it('fails without mutating anything when an outline cannot be built', () => {
    const h = withOutline(outline(() => {
      throw new NodeOutlineError('no face', { summary: 'cannot', pending: false });
    }));
    const result = applyBooleanOp(h.adapter, 'union');
    expect(result.kind).toBe('failed');
    if (result.kind !== 'failed') return;
    expect(result.error).toBeInstanceOf(NodeOutlineError);
    expect(h.state.batches).toHaveLength(0);
  });
});
