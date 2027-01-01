import { describe, expect, it, vi } from 'vitest';
import { removeKeeping } from './cascade';
import { createInsertOp } from './create';
import { createDeleteOp } from './delete';
import { defaultOpRegistry } from './registry';
import { createHistory } from './createHistory';
import { makeScene, POSE } from 'core/scene/testing/makeScene';
import { asNodeId } from 'core/scene/types';
import { sceneMutators } from 'core/scene/store/sceneMutators';

interface Obj { id: string; value: number; parent: string | null }

/** Tree-backed fake adapter. `removeNode` cascades the subtree, matching
 *  `scene.remove` — a fake that drops a single id hides the very bug these
 *  tests exist for. */
function makeAdapter(initial: Obj[] = []) {
  const nodes = new Map<string, Obj>(initial.map((o) => [o.id, o]));
  const order: Record<string, string[]> = {};
  for (const o of initial) {
    const key = o.parent ?? 'ROOT';
    (order[key] ??= []).push(o.id);
  }
  const removes: string[] = [];
  const adapter = {
    getNode: (id: string) => nodes.get(id),
    getChildren: (parentId: string | null) => (order[parentId ?? 'ROOT'] ?? []).slice(),
    insertNode: (o: Obj, index?: number) => {
      nodes.set(o.id, o);
      const key = o.parent ?? 'ROOT';
      const list = (order[key] ??= []);
      list.splice(index ?? list.length, 0, o.id);
    },
    removeNode: (id: string) => {
      removes.push(id);
      const stack = [id];
      while (stack.length > 0) {
        const cur = stack.pop()!;
        stack.push(...(order[cur] ?? []));
        delete order[cur];
        const node = nodes.get(cur);
        if (node) {
          const siblings = order[node.parent ?? 'ROOT'];
          if (siblings) siblings.splice(siblings.indexOf(cur), 1);
        }
        nodes.delete(cur);
      }
    },
    nodes,
    order,
    removes,
  };
  return adapter;
}

const leaf = (id: string, value: number, parent: string | null = null): Obj => ({ id, value, parent });

describe('createDeleteOp', () => {
  it('applies as remove', () => {
    const adapter = makeAdapter([leaf('a', 1)]);
    createDeleteOp<Obj>({ node: adapter.getNode('a')!, index: 0 }).apply(adapter as never);
    expect(adapter.removes).toEqual(['a']);
  });

  it('restores the node as it stood when it was removed, not as the op was handed it', () => {
    const adapter = makeAdapter([leaf('a', 1)]);
    const op = createDeleteOp<Obj>({ node: { id: 'a' } as Obj, index: 0 });
    adapter.nodes.set('a', { id: 'a', value: 7, parent: null });
    op.apply(adapter as never);
    op.invert().apply(adapter as never);
    expect(adapter.getNode('a')).toEqual({ id: 'a', value: 7, parent: null });
    expect(defaultOpRegistry.rebuild('delete', JSON.parse(JSON.stringify(op.args)))!.invert().args).toMatchObject({
      node: { id: 'a', value: 7, parent: null },
    });
  });

  it('inverts to an insert', () => {
    const adapter = makeAdapter([leaf('a', 1)]);
    const op = createDeleteOp<Obj>({ node: adapter.getNode('a')!, index: 0 });
    op.apply(adapter as never);
    op.invert().apply(adapter as never);
    expect([...adapter.nodes.values()]).toEqual([leaf('a', 1)]);
  });

  it('restores the whole subtree, not just the removed root', () => {
    const adapter = makeAdapter([
      leaf('g', 0),
      leaf('c1', 1, 'g'),
      leaf('c2', 2, 'g'),
      leaf('deep', 3, 'c1'),
    ]);
    const op = createDeleteOp<Obj>({ node: adapter.getNode('g')!, index: 0 });

    op.apply(adapter as never);
    expect(adapter.nodes.size).toBe(0);

    op.invert().apply(adapter as never);
    expect([...adapter.nodes.keys()].sort()).toEqual(['c1', 'c2', 'deep', 'g']);
    expect(adapter.getChildren('g')).toEqual(['c1', 'c2']);
    expect(adapter.getChildren('c1')).toEqual(['deep']);
  });

  it('re-inserts the root at its captured index', () => {
    const adapter = makeAdapter([leaf('a', 1), leaf('b', 2), leaf('c', 3)]);
    const op = createDeleteOp<Obj>({ node: adapter.getNode('b')!, index: 1 });
    op.apply(adapter as never);
    op.invert().apply(adapter as never);
    expect(adapter.getChildren(null)).toEqual(['a', 'b', 'c']);
  });

  it('mirrors the captured subtree into args so a rebuilt op can invert', () => {
    const adapter = makeAdapter([leaf('g', 0), leaf('c1', 1, 'g')]);
    const op = createDeleteOp<Obj>({ node: adapter.getNode('g')!, index: 0 });
    op.apply(adapter as never);

    const rebuilt = createDeleteOp<Obj>(op.args as never);
    rebuilt.invert().apply(adapter as never);
    expect(adapter.getChildren('g')).toEqual(['c1']);
  });

  it('names the inverse of a cascading delete, so it rebuilds from its args', () => {
    const adapter = makeAdapter([leaf('a', 0), leaf('g', 1), leaf('c1', 2, 'g'), leaf('c2', 3, 'g')]);
    const op = createDeleteOp<Obj>({ node: adapter.getNode('g')!, index: 1 });
    op.apply(adapter as never);
    const inverse = op.invert();
    expect(inverse.name).toBe('insert');

    const rebuilt = defaultOpRegistry.rebuild(inverse.name!, JSON.parse(JSON.stringify(inverse.args)))!;
    rebuilt.apply(adapter as never);
    expect(adapter.getChildren(null)).toEqual(['a', 'g']);
    expect(adapter.getChildren('g')).toEqual(['c1', 'c2']);
    rebuilt.invert().apply(adapter as never);
    expect([...adapter.nodes.keys()]).toEqual(['a']);
  });

  it('inverting the inverse gives back a delete of the whole subtree', () => {
    const adapter = makeAdapter([leaf('g', 0), leaf('c1', 1, 'g')]);
    const op = createDeleteOp<Obj>({ node: adapter.getNode('g')!, index: 0 });
    op.apply(adapter as never);
    const inverse = op.invert();
    inverse.apply(adapter as never);
    inverse.invert().apply(adapter as never);
    expect(adapter.nodes.size).toBe(0);
  });

  it('skips descendants a non-cascading removeNode left in place', () => {
    const flat = makeAdapter([leaf('g', 0), leaf('c1', 1, 'g')]);
    flat.removeNode = (id: string) => { flat.nodes.delete(id); };
    const op = createDeleteOp<Obj>({ node: flat.getNode('g')!, index: 0 });

    op.apply(flat as never);
    expect([...flat.nodes.keys()]).toEqual(['c1']);

    op.invert().apply(flat as never);
    expect(flat.getChildren('g')).toEqual(['c1']);
  });

  it('captures nothing for a node the adapter does not hold', () => {
    const adapter = makeAdapter();
    const insertNode = vi.spyOn(adapter, 'insertNode');
    const node = leaf('a', 1);
    const op = createDeleteOp<Obj>({ node, index: 0 });
    op.apply(adapter as never);
    expect((op.args as { cascaded?: unknown }).cascaded).toEqual([]);
    op.invert().apply(adapter as never);
    expect(insertNode).not.toHaveBeenCalled();
  });
});

describe('createDeleteOp over nodes that store no parent', () => {
  it('restores a middle child to the slot its tree held', () => {
    const children = ['a', 'b', 'c'];
    const nodes = new Map(['g', ...children].map((id) => [id, { id }]));
    const adapter = {
      getNode: (id: string) => nodes.get(id),
      getChildren: (parent: string | null) => parent === null ? ['g'] : parent === 'g' ? children.slice() : [],
      removeNode(id: string) {
        children.splice(children.indexOf(id), 1);
        nodes.delete(id);
      },
      insertNode(node: { id: string }, index = children.length) {
        nodes.set(node.id, node);
        children.splice(index, 0, node.id);
      },
    };
    const op = createDeleteOp({ node: nodes.get('b')! });
    op.apply(adapter);
    op.invert().apply(adapter);
    expect(children).toEqual(['a', 'b', 'c']);
  });

  it('passes the captured parent to a store that keeps parent links outside the node record', () => {
    const g = { id: 'g' }, c = { id: 'c' };
    const nodes = new Map([['g', g], ['c', c]]);
    const parents = new Map<string, string | null>([['g', null], ['c', 'g']]);
    const adapter = {
      getNode: (id: string) => nodes.get(id),
      getChildren: (parent: string | null) => [...parents].filter(([, p]) => p === parent).map(([id]) => id),
      removeNode: () => { nodes.clear(); parents.clear(); },
      insertNode: (node: { id: string }, _index?: number, _fnKeys?: unknown, parent?: string | null) => {
        nodes.set(node.id, node);
        parents.set(node.id, parent ?? null);
      },
    };
    const op = createDeleteOp({ node: g });
    op.apply(adapter);
    defaultOpRegistry.rebuild(op.name!, JSON.parse(JSON.stringify(op.args)))!.invert().apply(adapter);
    expect(adapter.getChildren(null)).toEqual(['g']);
    expect(adapter.getChildren('g')).toEqual(['c']);
  });

  it('captures the subtree once, parent first', () => {
    const order: Record<string, string[]> = { ROOT: ['g'], g: ['c1', 'c2'] };
    const nodes = new Map(['g', 'c1', 'c2'].map((id) => [id, { id }]));
    const adapter = {
      getNode: (id: string) => nodes.get(id),
      getChildren: (parentId: string | null) => (order[parentId ?? 'ROOT'] ?? []).slice(),
      removeNode: () => { nodes.clear(); },
    };
    const op = createDeleteOp<{ id: string }>({ node: { id: 'g' } });
    op.apply(adapter);
    const cascaded = (op.args as { cascaded: { node: { id: string }; index: number }[] }).cascaded;
    expect(cascaded.map((e) => [e.node.id, e.index])).toEqual([['g', 0], ['c1', 0], ['c2', 1]]);
  });
});

describe('createDeleteOp — slot anchoring', () => {
  it('records the following sibling, and null when the node was last', () => {
    const adapter = makeAdapter([leaf('a', 1), leaf('b', 2), leaf('c', 3)]);
    const mid = createDeleteOp<Obj>({ node: adapter.getNode('b')!, index: 1 });
    const last = createDeleteOp<Obj>({ node: adapter.getNode('c')!, index: 2 });
    mid.apply(adapter as never);
    last.apply(adapter as never);

    expect((mid.args as { slot: { before?: string | null } }).slot.before).toBe('c');
    expect((last.args as { slot: { before?: string | null } }).slot.before).toBeNull();
  });

  it('distinguishes an unobserved slot from a tail slot across JSON', () => {
    // A node its parent does not list has no slot to observe.
    const unobserved = createDeleteOp<Obj>({ node: leaf('a', 1), index: 0 });
    unobserved.apply(makeAdapter() as never);

    const adapter = makeAdapter([leaf('a', 1), leaf('b', 2)]);
    const tail = createDeleteOp<Obj>({ node: adapter.getNode('b')!, index: 1 });
    tail.apply(adapter as never);

    const round = (op: { args?: unknown }): { slot: { before?: string | null } } =>
      JSON.parse(JSON.stringify(op.args));
    expect('before' in round(unobserved).slot).toBe(false);
    expect(round(tail).slot.before).toBeNull();
  });

  it('re-inserts before the anchor even when the list has shifted underneath', () => {
    const adapter = makeAdapter([leaf('a', 1), leaf('b', 2), leaf('c', 3), leaf('d', 4)]);
    const del = createDeleteOp<Obj>({ node: adapter.getNode('b')!, index: 1 });
    del.apply(adapter as never);
    // A separate edit removes a's slot, so b's recorded index 1 is now wrong.
    adapter.removeNode('a');
    expect(adapter.order.ROOT).toEqual(['c', 'd']);

    del.invert().apply(adapter as never);

    expect(adapter.order.ROOT).toEqual(['b', 'c', 'd']);
  });

  it('falls back to the recorded index when the anchor is gone too', () => {
    const adapter = makeAdapter([leaf('a', 1), leaf('b', 2), leaf('c', 3)]);
    const del = createDeleteOp<Obj>({ node: adapter.getNode('b')!, index: 1 });
    del.apply(adapter as never);
    adapter.removeNode('c');
    expect(adapter.order.ROOT).toEqual(['a']);

    del.invert().apply(adapter as never);

    expect(adapter.order.ROOT).toEqual(['a', 'b']);
  });

  it('appends when the node was last', () => {
    const adapter = makeAdapter([leaf('a', 1), leaf('b', 2), leaf('c', 3)]);
    const del = createDeleteOp<Obj>({ node: adapter.getNode('c')!, index: 2 });
    del.apply(adapter as never);
    adapter.removeNode('a');

    del.invert().apply(adapter as never);

    expect(adapter.order.ROOT).toEqual(['b', 'c']);
  });

  it('honors the supplied index when no anchor was observed', () => {
    const adapter = makeAdapter([leaf('a', 1), leaf('c', 3)]);
    createDeleteOp<Obj>({ node: leaf('b', 2), index: 1 }).invert().apply(adapter as never);
    expect(adapter.order.ROOT).toEqual(['a', 'b', 'c']);
  });

  it('captures the slot under the live parent when handed a copy with a stale parent', () => {
    const adapter = makeAdapter([leaf('p', 0), leaf('g', 0), leaf('x', 1, 'g'), leaf('a', 2, 'g'), leaf('y', 3, 'g')]);
    const op = createDeleteOp<Obj>({ node: leaf('a', 2, 'p'), index: 1 });
    op.apply(adapter as never);
    expect((op.args as { slot: unknown }).slot).toEqual({ index: 1, before: 'y' });
  });

  it('removes nothing and undoes to nothing on a cascade-reading adapter that no longer holds the node', () => {
    const adapter = { ...makeAdapter([leaf('a', 1)]), getRemovalClosure: (ids: readonly string[]) => [...ids] };
    const op = createDeleteOp<Obj>({ node: leaf('b', 2), index: 0 });
    expect(op.apply(adapter as never)).toBe('noop');
    expect(adapter.removes).toEqual([]);
    op.invert().apply(adapter as never);
    expect([...adapter.nodes.keys()]).toEqual(['a']);
  });

  it('leaves the seed alone when the alternate root is absent', () => {
    const node = leaf('a', 1);
    const adapter = makeAdapter([node]);
    const op = createDeleteOp({ node, roots: ['b'] });
    expect(op.apply(adapter)).toBe('noop');
    defaultOpRegistry.rebuild(op.name!, JSON.parse(JSON.stringify(op.args)))!.invert().apply(adapter);
    expect(adapter.removes).toEqual([]);
    expect([...adapter.nodes.values()]).toEqual([node]);
  });

  it.each(['missing', 'kept', 'already removed'] as const)('undoes a %s root to nothing, including after serialization', (state) => {
    const node = leaf('a', 1);
    const adapter = makeAdapter(state === 'missing' ? [] : [node]);
    const op = createDeleteOp({ node, ...(state === 'kept' ? { keep: ['a'] } : {}) });
    if (state === 'already removed') op.apply(adapter);
    adapter.removes.length = 0;
    expect(op.apply(adapter)).toBe('noop');
    expect(adapter.removes).toEqual([]);
    op.invert().apply(adapter);
    defaultOpRegistry.rebuild(op.name!, JSON.parse(JSON.stringify(op.args)))!.invert().apply(adapter);
    expect([...adapter.nodes.keys()]).toEqual(state === 'kept' ? ['a'] : []);
  });

  it('deletes a dependent its anchor\'s delete already took, in one batch, and undo brings both back', () => {
    const s = makeScene();
    const a = s.add({ kind: 'mark', layer: 'structures', pose: POSE, data: { label: 'a' } });
    const d = s.add({ kind: 'mark', layer: 'structures', pose: { ...POSE, x: 5 }, data: { label: 'd' }, dependsOn: [a] });
    const m = sceneMutators(s);
    s.applyBatch([createDeleteOp({ node: m.getNode(a)! }), createDeleteOp({ node: m.getNode(d)! })], 'Delete', m);
    expect(s.get(a)).toBeUndefined();
    expect(s.get(d)).toBeUndefined();
    s.history.undo();
    expect(s.get(a)?.data).toEqual({ label: 'a' });
    expect(s.get(d)?.dependsOn).toEqual([a]);
    expect(s.roots).toEqual([a, d]);
  });
});

describe('createDeleteOp anchors every detached node it takes', () => {
  it('restores a root before a sibling already put back by another edit', () => {
    const s = makeScene();
    const a = s.add({ kind: 'mark', layer: 'structures', pose: POSE, data: { label: 'a' } });
    const b = s.add({ kind: 'mark', layer: 'structures', pose: POSE, data: { label: 'b' }, dependsOn: [a] });
    const c = s.add({ kind: 'mark', layer: 'structures', pose: POSE, data: { label: 'c' } });
    const m = sceneMutators(s);
    const op = createDeleteOp({ node: m.getNode(a)! });
    op.apply(m);
    s.add({ id: b, index: 0, kind: 'mark', layer: 'structures', pose: POSE, data: { label: 'b' }, dependsOn: [a] });
    op.invert().apply(m);
    expect(s.roots).toEqual([a, b, c]);
  });

  it('puts a cascaded dependent back before the sibling that followed it, after another root left', () => {
    const s = makeScene();
    const add = (label: string, dependsOn?: string[]) => s.add({
      kind: 'mark', layer: 'structures', pose: POSE, data: { label }, ...(dependsOn ? { dependsOn: dependsOn as never } : {}),
    });
    const x = add('x');
    const a = add('a');
    const b = add('b');
    const c = add('c', [a]);
    const d = add('d');
    const m = sceneMutators(s);
    const op = createDeleteOp({ node: m.getNode(a)! });
    op.apply(m);
    expect(s.roots).toEqual([x, b, d]);
    s.untracked(() => s.remove(x));
    op.invert().apply(m);
    expect(s.roots).toEqual([a, b, c, d]);
    const rebuilt = defaultOpRegistry.rebuild(op.name!, JSON.parse(JSON.stringify(op.args)))!;
    rebuilt.apply(m);
    rebuilt.invert().apply(m);
    expect(s.roots).toEqual([a, b, c, d]);
  });
});

it('undoing a delete puts the node before the sibling that stayed, once those ahead of it are gone', () => {
  for (const rebuilt of [false, true]) {
    const s = makeScene();
    for (const id of ['a', 'b', 'c', 'target', 'dependent', 'tail', 'last']) {
      s.add({
        id: asNodeId(id), kind: 'mark', layer: 'structures', pose: POSE, data: { label: id },
        ...(id === 'dependent' ? { dependsOn: [asNodeId('target')] } : {}),
      });
    }
    const m = sceneMutators(s);
    const op = createDeleteOp({ node: m.getNode('target')! });
    op.apply(m);
    s.removeMany([asNodeId('a'), asNodeId('b')]);
    (rebuilt ? defaultOpRegistry.rebuild(op.name!, JSON.parse(JSON.stringify(op.args)))! : op).invert().apply(m);
    expect(s.roots).toEqual(['c', 'target', 'dependent', 'tail', 'last']);
  }
});

describe('createDeleteOp on an adapter that removes only the subtree', () => {
  /** `makeAdapter`, refusing a child put under a parent that is not there, as a strict tree does. */
  function strict() {
    const adapter = makeAdapter([leaf('g', 0), leaf('c', 1, 'g'), leaf('d', 2, 'g')]);
    const insert = adapter.insertNode;
    adapter.insertNode = (o: Obj, index?: number) => {
      if (o.parent !== null && !adapter.nodes.has(o.parent)) throw new Error(`no parent "${o.parent}"`);
      insert(o, index);
    };
    return adapter;
  }

  it('deletes a group then its child in one batch, and undo brings both back', () => {
    const adapter = strict();
    const history = createHistory(adapter);
    history.applyOps([
      createDeleteOp<Obj>({ node: adapter.getNode('g')! }),
      createDeleteOp<Obj>({ node: adapter.getNode('c')! }),
    ], 'Delete');
    expect(adapter.nodes.size).toBe(0);
    history.undo();
    expect([...adapter.nodes.keys()].sort()).toEqual(['c', 'd', 'g']);
    expect(adapter.getChildren('g')).toEqual(['c', 'd']);
    history.redo();
    expect(adapter.nodes.size).toBe(0);
  });

  it('deletes a group then its child across two entries, and the second records nothing', () => {
    const adapter = strict();
    const history = createHistory(adapter);
    const child = adapter.getNode('c')!;
    history.apply(createDeleteOp<Obj>({ node: adapter.getNode('g')! }));
    const second = createDeleteOp<Obj>({ node: child });
    expect(second.apply(adapter as never)).toBe('noop');
    history.undo();
    expect(adapter.getChildren('g')).toEqual(['c', 'd']);
  });
});

describe('single-node cascade removal', () => {
  it('undoes every explicitly inserted node even where removal leaves children', () => {
    const adapter = makeAdapter();
    adapter.removeNode = (id) => { adapter.nodes.delete(id); };
    const group = leaf('g', 0);
    const child = leaf('c', 1, 'g');
    const op = createInsertOp({ node: group, cascaded: [{ node: group, index: 0 }, { node: child, index: 0 }] });
    op.apply(adapter);
    op.invert().apply(adapter);
    expect([...adapter.nodes.keys()]).toEqual([]);
  });

  it('restores earlier removals when a later root refuses', () => {
    const adapter = makeAdapter([leaf('a', 0), leaf('b', 1)]);
    const remove = adapter.removeNode;
    adapter.removeNode = (id) => {
      if (id === 'a') throw new Error('locked');
      remove(id);
    };
    expect(() => removeKeeping(adapter, ['a', 'b'], new Set())).toThrow('locked');
    expect(adapter.getChildren(null)).toEqual(['a', 'b']);
  });

  it('puts back the full kept branch and forwards its function keys', () => {
    const adapter = makeAdapter([leaf('source', 0), leaf('g', 1), leaf('c', 2, 'g')]);
    const store = {
      ...adapter,
      getRemovalClosure: (_ids: readonly string[], keep?: readonly string[]) =>
        keep?.includes('g') ? ['source'] : ['source', 'g', 'c'],
      removeNode(id: string) { adapter.removeNode(id); adapter.removeNode('g'); },
      insertNode: vi.fn(adapter.insertNode),
      getFnKeys: () => [{ id: 'g' }],
    };
    const keep = new Set(['g']);
    expect(() => removeKeeping({ ...store, insertNode: undefined }, ['source'], keep)).toThrow('insertNode');
    expect(adapter.removes).toEqual([]);
    removeKeeping(store, ['source'], keep);
    expect(adapter.getChildren(null)).toEqual(['g']);
    expect(adapter.getChildren('g')).toEqual(['c']);
    expect(store.insertNode).toHaveBeenCalledWith(leaf('g', 1), undefined, { id: 'g' }, null);
  });
});
