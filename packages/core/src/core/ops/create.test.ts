import { sceneDerivedPathOf } from '../../canvas/nodeDraw/derivedPath';
import { describe, expect, it } from 'vitest';
import { createInsertOp } from './create';
import { createDeleteOp } from './delete';
import { createHistory } from './createHistory';
import { defaultOpRegistry } from './registry';
import { makeScene, POSE, type Layer } from 'core/scene/testing/makeScene';
import { sceneMutators } from 'core/scene/store/sceneMutators';
import { asNodeId } from 'core/scene/types';
import type { Op } from '@weasel-js/history';

interface Obj { id: string; value: number }

function makeAdapter(initial?: Obj) {
  const nodes = new Map(initial ? [[initial.id, initial]] : []);
  const inserts: Obj[] = [];
  const removes: string[] = [];
  return {
    getNode: (id: string) => nodes.get(id),
    getChildren: (): string[] => [],
    insertNode: (o: Obj) => { nodes.set(o.id, o); inserts.push(o); },
    removeNode: (id: string) => { nodes.delete(id); removes.push(id); },
    inserts,
    removes,
  };
}

describe('createInsertOp', () => {
  it('applies as insert', () => {
    const obj: Obj = { id: 'a', value: 1 };
    const adapter = makeAdapter();
    createInsertOp<Obj>({ node: obj }).apply(adapter as any);
    expect(adapter.inserts).toEqual([obj]);
  });

  it('inverts to a remove', () => {
    const obj: Obj = { id: 'a', value: 1 };
    const adapter = makeAdapter(obj);
    createInsertOp<Obj>({ node: obj }).invert().apply(adapter as any);
    expect(adapter.removes).toEqual(['a']);
  });
});

describe('createInsertOp takes back only what it inserted', () => {
  const spec = (id: string, layer: Layer, dependsOn?: string[]) => ({
    id: asNodeId(id), kind: 'mark' as const, layer, pose: POSE, data: { label: id },
    ...(dependsOn ? { dependsOn: dependsOn.map(asNodeId) } : {}),
  });

  it('reports a no-op, and undoes to nothing, when every node it would insert is present', () => {
    const s = makeScene();
    s.add({ ...spec('g', 'structures'), kind: 'group' });
    s.add({ ...spec('c', 'structures'), parent: asNodeId('g') });
    const m = sceneMutators(s);
    const g = m.getNode('g')!;
    const c = m.getNode('c')!;
    const op = createInsertOp({ node: g, cascaded: [{ node: g, index: 0 }, { node: c, index: 0 }] });
    expect(op.apply(m)).toBe('noop');
    op.invert().apply(m);
    expect(s.get(asNodeId('g'))).toBeDefined();
    expect(s.get(asNodeId('c'))).toBeDefined();
    const rebuilt = defaultOpRegistry.rebuild(op.name!, JSON.parse(JSON.stringify(op.args)))!;
    rebuilt.invert().apply(m);
    expect(s.get(asNodeId('g'))).toBeDefined();
  });

  it('leaves a node it skipped when a failed cascade insert rolls back', () => {
    const s = makeScene();
    s.add(spec('S', 'structures'));
    s.add(spec('D', 'structures', ['S']));
    s.add(spec('E', 'plantings', ['S']));
    const m = sceneMutators(s);
    const del = createDeleteOp({ node: m.getNode('S')! });
    del.apply(m);
    expect(s.get(asNodeId('D'))).toBeUndefined();
    s.add(spec('D', 'structures', ['S']));
    s.setLayerLocked('plantings', true);
    expect(() => del.invert().apply(m)).toThrow();
    expect(s.get(asNodeId('S'))).toBeUndefined();
    expect(s.get(asNodeId('D'))?.dependsOn).toEqual(['S']);
  });

  it('undoes a fresh insert without taking a dependent that named it ahead of time', () => {
    const s = makeScene();
    s.add(spec('M', 'structures', ['x']));
    const history = createHistory(sceneMutators(s));
    history.apply(createInsertOp({ node: { ...spec('x', 'structures'), parent: null } }));
    expect(s.get(asNodeId('x'))).toBeDefined();
    history.undo();
    expect(s.get(asNodeId('x'))).toBeUndefined();
    expect(s.get(asNodeId('M'))?.dependsOn).toEqual(['x']);
    history.redo();
    expect(s.get(asNodeId('x'))).toBeDefined();
    expect(s.roots).toEqual(['M', 'x']);
    history.undo();
    expect(s.roots).toEqual(['M']);
  });
});

describe('undoing an insert leaves the nodes it did not add untouched', () => {
  const spec = (id: string, layer: Layer = 'structures', dependsOn?: string[]) => ({
    id: asNodeId(id), kind: 'mark' as const, layer, pose: POSE, data: { label: id }, parent: null,
    ...(dependsOn ? { dependsOn: dependsOn.map(asNodeId) } : {}),
  });
  const reloaded = (op: Op) => defaultOpRegistry.rebuild(op.name!, JSON.parse(JSON.stringify(op.args)))!;
  type S = ReturnType<typeof makeScene>;
  const has = (s: S, ...ids: string[]) => ids.filter((id) => s.get(asNodeId(id)) !== undefined);

  /** Run `check` on the live op, once applied, and on one rebuilt from its args. */
  const bothWays = (build: () => { s: S; op: Op }, check: (s: S, op: Op) => void) => {
    for (const through of [(op: Op) => op, reloaded]) {
      const { s, op } = build();
      op.apply(sceneMutators(s));
      check(s, through(op));
    }
  };

  it('with a locked dependent that was waiting on the inserted id', () => {
    bothWays(() => {
      const s = makeScene();
      s.add(spec('M', 'structures', ['x']));
      s.setLocked(asNodeId('M'), true);
      return { s, op: createInsertOp({ node: spec('x') }) };
    }, (s, op) => {
      const undo = op.invert();
      undo.apply(sceneMutators(s));
      expect(has(s, 'x', 'M')).toEqual(['M']);
      reloaded(undo).invert().apply(sceneMutators(s));
      expect(has(s, 'x', 'M')).toEqual(['x', 'M']);
    });
  });

  it('rolling back past a locked dependent it skipped', () => {
    const s = makeScene();
    s.add(spec('S'));
    s.add(spec('D', 'structures', ['S']));
    s.add(spec('E', 'plantings', ['S']));
    const m = sceneMutators(s);
    const del = createDeleteOp({ node: m.getNode('S')! });
    del.apply(m);
    s.add(spec('D', 'structures', ['S']));
    s.setLocked(asNodeId('D'), true);
    s.setLayerLocked('plantings', true);
    expect(() => del.invert().apply(m)).toThrow(/locked/);
    expect(has(s, 'S', 'D', 'E')).toEqual(['D']);
  });

  it('keeping the node itself, with its override and its place in the selection', () => {
    bothWays(() => {
      const s = makeScene();
      s.add(spec('M', 'structures', ['x']));
      return { s, op: createInsertOp({ node: spec('x') }) };
    }, (s, op) => {
      const m = s.get(asNodeId('M'));
      s.overrides.set(asNodeId('M'), { pose: { ...POSE, x: 99 } });
      s.setSelection([asNodeId('M')]);
      op.invert().apply(sceneMutators(s));
      expect(s.get(asNodeId('M'))).toBe(m);
      expect(s.overrides.read(asNodeId('M'))?.pose).toEqual({ ...POSE, x: 99 });
      expect(s.getSelection()).toEqual(['M']);
    });
  });

  it('refusing, with nothing changed, where one now sits under an inserted group', () => {
    const s = makeScene();
    s.add(spec('D', 'structures', ['G']));
    const history = createHistory(sceneMutators(s));
    history.apply(createInsertOp({ node: { ...spec('G'), kind: 'group' as const } }));
    s.move(asNodeId('D'), asNodeId('G'));
    expect(() => history.undo()).toThrow(/cannot remove node "G" and leave its child "D"/i);
    expect(s.get(asNodeId('D'))?.parent).toBe('G');
    expect(history.canUndo()).toBe(true);
    s.move(asNodeId('D'), null);
    history.undo();
    expect(has(s, 'G', 'D')).toEqual(['D']);
  });

  it('taking only the child restored under a group that was there', () => {
    bothWays(() => {
      const s = makeScene();
      s.add({ ...spec('g'), kind: 'group' });
      s.add({ ...spec('c'), parent: asNodeId('g') });
      const m = sceneMutators(s);
      const del = createDeleteOp({ node: m.getNode('g')! });
      del.apply(m);
      s.add({ ...spec('g'), kind: 'group' });
      return { s, op: del.invert() };
    }, (s, op) => {
      expect(has(s, 'g', 'c')).toEqual(['g', 'c']);
      const undo = op.invert();
      undo.apply(sceneMutators(s));
      expect(has(s, 'g', 'c')).toEqual(['g']);
      reloaded(undo).invert().apply(sceneMutators(s));
      expect(s.childrenOf(asNodeId('g'))).toEqual(['c']);
    });
  });

  it('taking an inserted dependent the declared node no longer reaches', () => {
    bothWays(() => {
      const s = makeScene();
      s.add(spec('A'));
      s.add(spec('B', 'structures', ['A']));
      s.add(spec('C', 'structures', ['B']));
      const m = sceneMutators(s);
      const del = createDeleteOp({ node: m.getNode('A')! });
      del.apply(m);
      s.add(spec('A'));
      s.add(spec('B'));
      return { s, op: del.invert() };
    }, (s, op) => {
      expect(has(s, 'A', 'B', 'C')).toEqual(['A', 'B', 'C']);
      op.invert().apply(sceneMutators(s));
      expect(has(s, 'A', 'B', 'C')).toEqual(['A', 'B']);
    });
  });
});

describe('Scene.removeMany with keep', () => {
  const add = (s: ReturnType<typeof makeScene>, id: string, dependsOn: string[] = []) => s.add({
    id: asNodeId(id), kind: 'mark', layer: 'structures', pose: POSE, data: { label: id }, dependsOn: dependsOn.map(asNodeId),
  });

  it('leaves a kept dependent and what only it reaches, and undoes and redoes', () => {
    const s = makeScene();
    add(s, 'a');
    add(s, 'b', ['a']);
    add(s, 'c', ['b']);
    add(s, 'd', ['a']);
    const keep = [asNodeId('b')];
    expect(s.removalClosure([asNodeId('a')], { keep })).toEqual(['a', 'd']);
    s.removeMany([asNodeId('a')], { keep });
    expect(s.roots).toEqual(['b', 'c']);
    s.undo();
    expect(s.roots).toEqual(['a', 'b', 'c', 'd']);
    s.redo();
    expect(s.roots).toEqual(['b', 'c']);
  });

  it('derives a kept dependent again without its source, and again with it back', () => {
    const s = makeScene();
    add(s, 'a');
    s.add({
      id: asNodeId('b'), kind: 'mark', layer: 'structures', pose: POSE, data: { label: 'b' }, dependsOn: [asNodeId('a')],
      derivePath: (_n, deps) => (deps[0] ? { kind: 'rect', x: 0, y: 0, width: 1, height: 1 } : null),
    });
    const path = () => sceneDerivedPathOf(s)(s.get(asNodeId('b'))!);
    expect(path()).not.toBeNull();
    s.removeMany([asNodeId('a')], { keep: [asNodeId('b')] });
    expect(path()).toBeNull();
    s.undo();
    expect(path()).not.toBeNull();
  });
});

it.each([false, true])('replays only the cascade members its first apply inserted (restored: %s)', (restore) => {
  const s = makeScene();
  const make = (id: string) => ({ id: asNodeId(id), kind: 'mark' as const, layer: 'structures' as const, pose: POSE, data: { label: id } });
  const first = make('first');
  const existing = make('existing');
  s.add(existing);
  const history = createHistory(sceneMutators(s));
  history.apply(createInsertOp({ node: first, cascaded: [{ node: first, index: 0 }, { node: existing, index: 1 }] }));
  history.undo();
  s.remove(existing.id);
  if (restore) history.restore(JSON.parse(JSON.stringify(history.serialize())));
  for (let pass = 0; pass < 2; pass++) {
    history.redo();
    expect(s.roots).toEqual([first.id]);
    history.undo();
    expect(s.roots).toEqual([]);
  }
});

describe('cascade insertion locks', () => {
  const part = (id: string, layer: Layer = 'structures') => ({
    id: asNodeId(id), kind: 'mark' as const, layer, pose: POSE, data: { label: id },
  });

  it('leaves no locked node behind when another entry cannot be placed', () => {
    const s = makeScene();
    const first = { ...part('first'), locked: true };
    const second = { ...part('second'), locked: false, parent: asNodeId('missing') };
    const op = createInsertOp({ node: first, cascaded: [{ node: first, index: 0 }, { node: second, index: 0 }] });
    expect(() => op.apply(sceneMutators(s))).toThrow();
    expect(s.get(first.id)).toBeUndefined();

    s.setLayerLocked('plantings', true);
    const planted = part('planted', 'plantings');
    const lockedLayer = createInsertOp({ node: first, cascaded: [{ node: first, index: 0 }, { node: planted, index: 0 }] });
    expect(() => lockedLayer.apply(sceneMutators(s))).toThrow(/locked/);
    expect(s.get(first.id)).toBeUndefined();
  });

  it.each([false, true])('restores the children of a locked group as one insert (restored: %s)', (restore) => {
    const s = makeScene();
    const group = { ...part('group'), kind: 'group' as const, locked: true };
    s.add(group);
    const child = { ...part('child'), parent: group.id };
    s.unlocked(() => s.add(child));
    const m = sceneMutators(s);
    const history = createHistory(m);
    s.unlocked(() => history.apply(createDeleteOp({ node: m.getNode(group.id)! })));
    if (restore) history.restore(JSON.parse(JSON.stringify(history.serialize())));
    history.undo();
    expect(s.get(group.id)?.locked).toBe(true);
    expect(s.childrenOf(group.id)).toEqual([child.id]);
  });

  it.each([false, true])('undoes a locked insert in standalone history (restored: %s)', (restore) => {
    const s = makeScene();
    const node = { ...part('locked'), locked: true };
    const m = sceneMutators(s);
    const history = createHistory(m);
    history.apply(createInsertOp({ node }));
    expect(() => createDeleteOp({ node }).apply(m)).toThrow(/locked/);
    if (restore) history.restore(JSON.parse(JSON.stringify(history.serialize())));
    history.undo();
    expect(s.get(node.id)).toBeUndefined();
    history.redo();
    expect(s.get(node.id)?.locked).toBe(true);
  });
});
