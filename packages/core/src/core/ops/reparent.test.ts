import { createScene } from 'core/scene/scene';
import { sceneMutators } from 'core/scene/store/sceneMutators';
import { asNodeId } from 'core/scene/types';
import { describe, expect, it } from 'vitest';
import { createReparentOp } from './reparent';
import { createInsertOp } from './create';
import { defaultOpRegistry } from './registry';

describe('createReparentOp', () => {
  function makeAdapter() {
    const calls: { id: string; parentId: string | null }[] = [];
    return {
      setParent: (id: string, parentId: string | null) => calls.push({ id, parentId }),
      getChildren: (): string[] => [],
      setChildOrder: () => {},
      calls,
    };
  }

  it('apply calls setParent(id, toParentId)', () => {
    const op = createReparentOp({ id: 'a', fromParentId: 'old', toParentId: 'new' });
    const adapter = makeAdapter();
    op.apply(adapter as never);
    expect(adapter.calls).toEqual([{ id: 'a', parentId: 'new' }]);
  });

  it('invert swaps fromParentId and toParentId', () => {
    const op = createReparentOp({ id: 'a', fromParentId: 'old', toParentId: 'new' });
    const adapter = makeAdapter();
    op.invert().apply(adapter as never);
    expect(adapter.calls).toEqual([{ id: 'a', parentId: 'old' }]);
  });

  it('handles null parents on either side', () => {
    const adapter = makeAdapter();
    createReparentOp({ id: 'a', fromParentId: null, toParentId: 'new' }).invert().apply(adapter as never);
    createReparentOp({ id: 'b', fromParentId: 'old', toParentId: null }).apply(adapter as never);
    expect(adapter.calls).toEqual([
      { id: 'a', parentId: null },
      { id: 'b', parentId: null },
    ]);
  });

  it('undoes to the parent the node had, read from the adapter, over a stale fromParentId', () => {
    const parents = new Map<string, string | null>([['a', 'real'], ['x', 'real']]);
    const children = (p: string | null) => [...parents].filter(([, q]) => q === p).map(([id]) => id);
    const order = new Map<string | null, string[]>();
    const adapter = {
      getParent: (id: string) => parents.get(id) ?? null,
      getChildren: (p: string | null) => order.get(p) ?? children(p),
      setParent: (id: string, p: string | null) => { parents.set(id, p); order.delete(p); },
      setChildOrder: (p: string | null, ids: string[]) => { order.set(p, ids); },
    };
    const op = createReparentOp({ id: 'a', fromParentId: 'stale', toParentId: 'new' });
    op.apply(adapter as never);
    expect(parents.get('a')).toBe('new');
    op.invert().apply(adapter as never);
    expect(parents.get('a')).toBe('real');
    expect(adapter.getChildren('real')).toEqual(['a', 'x']);
  });

  describe('back into the parent it has', () => {
    function inP() {
      const order = new Map<string | null, string[]>([['P', ['a', 'x']]]);
      return {
        getParent: () => 'P',
        getChildren: (p: string | null) => (order.get(p) ?? []).slice(),
        setParent: () => {},
        setChildOrder: (p: string | null, ids: string[]) => { order.set(p, ids); },
      };
    }

    it('reports a no-op at the slot it holds', () => {
      expect(createReparentOp({ id: 'a', fromParentId: 'P', toParentId: 'P', toIndex: 0 }).apply(inP())).toBe(false);
    });

    it('reports a no-op with no destination slot when the order stays', () => {
      expect(createReparentOp({ id: 'a', fromParentId: 'Q', toParentId: 'P' }).apply(inP())).toBe(false);
    });

    it('reports a write that moves it among its siblings', () => {
      expect(createReparentOp({ id: 'a', fromParentId: 'P', toParentId: 'P', toIndex: 1 }).apply(inP())).toBeUndefined();
    });
  });

  it('default label is "Reparent"', () => {
    const op = createReparentOp({ id: 'a', fromParentId: null, toParentId: 'p' });
    expect(op.label).toBe('Reparent');
  });

  it('explicit label overrides default and propagates through invert', () => {
    const op = createReparentOp({ id: 'a', fromParentId: null, toParentId: 'p', label: 'Custom' });
    expect(op.label).toBe('Custom');
    expect(op.invert().label).toBe('Custom');
  });

  it('coalesceKey is stable per id', () => {
    const op1 = createReparentOp({ id: 'a', fromParentId: null, toParentId: 'p' });
    const op2 = createReparentOp({ id: 'a', fromParentId: 'p', toParentId: 'q' });
    expect(op1.coalesceKey).toBe('reparent:a');
    expect(op2.coalesceKey).toBe('reparent:a');
    expect(op1.invert().coalesceKey).toBe('reparent:a');
  });

  it('different ids get different coalesceKeys', () => {
    expect(createReparentOp({ id: 'a', fromParentId: null, toParentId: 'p' }).coalesceKey).toBe('reparent:a');
    expect(createReparentOp({ id: 'b', fromParentId: null, toParentId: 'p' }).coalesceKey).toBe('reparent:b');
  });
});

describe('createReparentOp — sibling index', () => {
  /** Ordered fake: setParent appends, setChildOrder rewrites a sibling list. */
  function makeOrderedAdapter(order: Record<string, string[]>) {
    return {
      order,
      setParent(id: string, parentId: string | null) {
        for (const key of Object.keys(order)) {
          const i = order[key].indexOf(id);
          if (i >= 0) order[key].splice(i, 1);
        }
        (order[parentId ?? 'ROOT'] ??= []).push(id);
      },
      getChildren: (parentId: string | null) => (order[parentId ?? 'ROOT'] ?? []).slice(),
      setChildOrder: (parentId: string | null, ids: string[]) => { order[parentId ?? 'ROOT'] = ids.slice(); },
    };
  }

  it('apply places the node at toIndex instead of appending', () => {
    const a = makeOrderedAdapter({ ROOT: ['x'], p: ['m', 'n'] });
    createReparentOp({ id: 'x', fromParentId: null, toParentId: 'p', toIndex: 1 }).apply(a as never);
    expect(a.order.p).toEqual(['m', 'x', 'n']);
  });

  it('invert restores the node to fromIndex', () => {
    const a = makeOrderedAdapter({ ROOT: ['a', 'b', 'c'], p: [] });
    const op = createReparentOp({ id: 'b', fromParentId: null, toParentId: 'p', fromIndex: 1 });
    op.apply(a as never);
    expect(a.order.ROOT).toEqual(['a', 'c']);

    op.invert().apply(a as never);
    expect(a.order.ROOT).toEqual(['a', 'b', 'c']);
  });

  it('invert swaps the from- and to-slots', () => {
    const op = createReparentOp({
      id: 'a', fromParentId: null, toParentId: 'p', fromIndex: 2, toIndex: 0,
    });
    expect(op.invert().args).toMatchObject({
      fromSlot: { index: 0 },
      toSlot: { index: 2 },
    });
  });

  it('appends when no index is given', () => {
    const a = makeOrderedAdapter({ ROOT: ['x'], p: ['m', 'n'] });
    createReparentOp({ id: 'x', fromParentId: null, toParentId: 'p' }).apply(a as never);
    expect(a.order.p).toEqual(['m', 'n', 'x']);
  });
});

describe('createReparentOp — slot anchoring', () => {
  function makeOrderedAdapter(order: Record<string, string[]>) {
    return {
      order,
      setParent(id: string, parentId: string | null) {
        for (const key of Object.keys(order)) {
          const i = order[key].indexOf(id);
          if (i >= 0) order[key].splice(i, 1);
        }
        (order[parentId ?? 'ROOT'] ??= []).push(id);
      },
      getChildren: (parentId: string | null) => (order[parentId ?? 'ROOT'] ?? []).slice(),
      setChildOrder: (parentId: string | null, ids: string[]) => { order[parentId ?? 'ROOT'] = ids.slice(); },
    };
  }

  it('observes the from-slot on apply, overriding a caller-supplied index', () => {
    const a = makeOrderedAdapter({ ROOT: ['x', 'y', 'z'], p: [] });
    const op = createReparentOp({ id: 'y', fromParentId: null, toParentId: 'p', fromIndex: 99 });
    op.apply(a as never);

    expect((op.args as { fromSlot: { index: number; before?: string | null } }).fromSlot)
      .toEqual({ index: 1, before: 'z' });
  });

  it('undo of a whole batch restores every node, replayed in reverse', () => {
    const a = makeOrderedAdapter({ ROOT: ['a', 'b', 'c', 'd', 'e'], p: [] });
    const ops = ['b', 'c', 'd'].map((id) =>
      createReparentOp({ id, fromParentId: null, toParentId: 'p' }));
    for (const op of ops) op.apply(a as never);
    expect(a.order.ROOT).toEqual(['a', 'e']);

    // History inverts a batch in reverse order.
    for (const op of [...ops].reverse()) op.invert().apply(a as never);

    expect(a.order.ROOT).toEqual(['a', 'b', 'c', 'd', 'e']);
  });

  it('returns a node that was last to the end', () => {
    const a = makeOrderedAdapter({ ROOT: ['a', 'b'], p: [] });
    const op = createReparentOp({ id: 'b', fromParentId: null, toParentId: 'p' });
    op.apply(a as never);
    op.invert().apply(a as never);
    expect(a.order.ROOT).toEqual(['a', 'b']);
  });
});

describe('createReparentOp writes only what moves', () => {
  /** A tree whose writes are logged: setParent appends, as the scene's does. */
  function tree(initial: Record<string, string[]>) {
    const order = new Map<string | null, string[]>(Object.entries(initial).map(([k, v]) => [k === 'ROOT' ? null : k, v.slice()]));
    const writes: string[] = [];
    const parentOf = (id: string) => [...order].find(([, ids]) => ids.includes(id))?.[0] ?? null;
    return {
      writes,
      getParent: parentOf,
      getChildren: (p: string | null) => (order.get(p) ?? []).slice(),
      setParent(id: string, p: string | null) {
        writes.push(`setParent ${id}`);
        const from = parentOf(id);
        order.set(from, (order.get(from) ?? []).filter((c) => c !== id));
        order.set(p, [...(order.get(p) ?? []), id]);
      },
      setChildOrder(p: string | null, ids: string[]) {
        writes.push(`setChildOrder ${ids.join(',')}`);
        order.set(p, ids.slice());
      },
    };
  }

  it('writes nothing, and reports a no-op, for a node kept at the slot it holds', () => {
    const adapter = tree({ g: ['a', 'b', 'c'] });
    const op = createReparentOp({ id: 'a', fromParentId: 'g', toParentId: 'g', toIndex: 0 });
    expect(op.apply(adapter as never)).toBe(false);
    expect(adapter.writes).toEqual([]);
  });

  it('writes one reorder for a move within its parent', () => {
    const adapter = tree({ g: ['a', 'b', 'c'] });
    const op = createReparentOp({ id: 'a', fromParentId: 'g', toParentId: 'g', toIndex: 1 });
    expect(op.apply(adapter as never)).toBeUndefined();
    expect(adapter.writes).toEqual(['setChildOrder b,a,c']);
    op.invert().apply(adapter as never);
    expect(adapter.getChildren('g')).toEqual(['a', 'b', 'c']);
  });

  it('still places a node last after a move to the end goes through JSON', () => {
    const adapter = tree({ ROOT: ['n'], g: ['a', 'b'] });
    const op = createReparentOp({ id: 'n', fromParentId: null, toParentId: 'g', toIndex: Infinity });
    const rebuilt = defaultOpRegistry.rebuild(op.name!, JSON.parse(JSON.stringify(op.args)))!;
    rebuilt.apply(adapter as never);
    expect(adapter.getChildren('g')).toEqual(['a', 'b', 'n']);
  });

  it('still inserts a node last after an insert at the end goes through JSON', () => {
    const order = ['a', 'b'];
    const adapter = {
      getNode: (id: string) => (order.includes(id) ? { id } : undefined),
      getChildren: (p: string | null) => (p === null ? order.slice() : []),
      insertNode: (node: { id: string }, index?: number) => { order.splice(index === undefined ? order.length : Math.min(index, order.length), 0, node.id); },
      removeNode: (id: string) => { order.splice(order.indexOf(id), 1); },
    };
    const op = createInsertOp({ node: { id: 'n' }, index: Infinity });
    defaultOpRegistry.rebuild(op.name!, JSON.parse(JSON.stringify(op.args)))!.apply(adapter);
    expect(order).toEqual(['a', 'b', 'n']);
  });
});

it('uses the moved child’s lock when reparenting to a slot in the same parent', () => {
  const scene = createScene({ systemLayers: [{ id: 'default' }] });
  const pose = { x: 0, y: 0, width: 1, height: 1 };
  const parent = scene.add({ id: asNodeId('p'), kind: 'group', layer: 'default', pose, data: null });
  const locked = scene.add({ id: asNodeId('a'), kind: 'mark', layer: 'default', parent, pose, data: null, locked: true });
  const free = scene.add({ id: asNodeId('b'), kind: 'mark', layer: 'default', parent, pose, data: null });
  const adapter = sceneMutators(scene);
  const move = (id: string, toIndex: number) => createReparentOp({ id, fromParentId: parent, toParentId: parent, toIndex });
  expect(() => move(locked, 1).apply(adapter)).toThrow(/locked/i);
  expect(scene.childrenOf(parent)).toEqual([locked, free]);
  scene.unlocked(() => move(locked, 1).apply(adapter));
  expect(scene.childrenOf(parent)).toEqual([free, locked]);
  move(free, 1).apply(adapter);
  expect(scene.childrenOf(parent)).toEqual([locked, free]);
});
