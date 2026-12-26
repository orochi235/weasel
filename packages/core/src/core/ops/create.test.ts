import { describe, expect, it } from 'vitest';
import { createInsertOp } from './create';
import { createDeleteOp } from './delete';
import { createHistory } from './createHistory';
import { defaultOpRegistry } from './registry';
import { makeScene, POSE, type Layer } from 'core/scene/testing/makeScene';
import { sceneMutators } from 'core/scene/sceneMutators';
import { asNodeId } from 'core/scene/types';

interface Obj { id: string; value: number }

function makeAdapter() {
  const inserts: Obj[] = [];
  const removes: string[] = [];
  return {
    getNode: (): Obj | undefined => undefined,
    getChildren: (): string[] => [],
    insertNode: (o: Obj) => inserts.push(o),
    removeNode: (id: string) => removes.push(id),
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
    const adapter = makeAdapter();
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
