import { describe, it, expect } from 'vitest';
import { createDependentsIndex, sceneDependentsOf } from './dependents';
import { createScene } from '../scene';
import { asNodeId, type RectPose } from '../types';

const a = asNodeId('a'), b = asNodeId('b'), c = asNodeId('c');

describe('createDependentsIndex', () => {
  it('records dependents and returns them for each dependency', () => {
    const idx = createDependentsIndex();
    idx.add(c, [a, b]);
    expect([...idx.dependentsOf(a)]).toEqual([c]);
    expect([...idx.dependentsOf(b)]).toEqual([c]);
    expect([...idx.dependentsOf(c)]).toEqual([]);
  });

  it('removes a node from every dependency it registered against', () => {
    const idx = createDependentsIndex();
    idx.add(c, [a, b]);
    idx.remove(c);
    expect([...idx.dependentsOf(a)]).toEqual([]);
    expect([...idx.dependentsOf(b)]).toEqual([]);
  });

  it('walks transitively — a label depending on an edge depending on a node', () => {
    const idx = createDependentsIndex();
    idx.add(b, [a]);   // edge b depends on node a
    idx.add(c, [b]);   // label c depends on edge b
    expect([...idx.transitiveDependentsOf(a)].sort()).toEqual([b, c]);
  });

  it('terminates on a dependency cycle rather than looping forever', () => {
    const idx = createDependentsIndex();
    idx.add(b, [a]);
    idx.add(a, [b]);
    expect([...idx.transitiveDependentsOf(a)].sort()).toEqual([a, b]);
  });

  it('re-registering an id replaces its dependencies rather than accumulating them', () => {
    const idx = createDependentsIndex();
    idx.add(c, [a]);
    idx.add(c, [b]);
    expect([...idx.dependentsOf(a)]).toEqual([]);
    expect([...idx.dependentsOf(b)]).toEqual([c]);
  });

  it('re-registering with an empty list clears the previous registration', () => {
    const idx = createDependentsIndex();
    idx.add(c, [a]);
    idx.add(c, []);
    expect([...idx.dependentsOf(a)]).toEqual([]);
  });

  it('removing a node forgets what it declared but not what declares it', () => {
    const idx = createDependentsIndex();
    idx.add(b, [a]);   // edge b depends on node a
    idx.add(c, [b]);   // label c depends on edge b
    idx.remove(b);
    expect([...idx.dependentsOf(a)]).toEqual([]);
    expect([...idx.transitiveDependentsOf(a)]).toEqual([]);
    // c never stopped depending on b, so removing b must not discard that.
    expect([...idx.dependentsOf(b)]).toEqual([c]);
  });

  it('drops a dependency edge only once the dependent itself is removed', () => {
    const idx = createDependentsIndex();
    idx.add(b, [a]);
    idx.add(c, [b]);
    idx.remove(b);
    idx.remove(c);
    expect([...idx.dependentsOf(b)]).toEqual([]);
  });
});

describe('sceneDependentsOf', () => {
  const box: RectPose = { x: 0, y: 0, width: 10, height: 10 };
  const scene = () => createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' as const }] });

  it('answers the chain of dependsOn, not a dependent\'s children', () => {
    const s = scene();
    const a = s.add({ kind: 'mark', layer: 'main', pose: box, data: {} });
    const other = s.add({ kind: 'mark', layer: 'main', pose: box, data: {} });
    const edge = s.add({ kind: 'group', layer: 'main', pose: box, data: {}, dependsOn: [a, other] });
    s.add({ kind: 'mark', parent: edge, layer: 'main', pose: box, data: {} });
    const label = s.add({ kind: 'mark', layer: 'main', pose: box, data: {}, dependsOn: [edge] });
    expect([...sceneDependentsOf(s, a)].sort()).toEqual([edge, label].sort());
  });

  it('finds dependents before their source arrives and after it is removed', () => {
    const s = scene();
    const source = asNodeId('later');
    const mark = { kind: 'mark', layer: 'main', pose: box, data: {} } as const;
    const reader = s.add({ ...mark, dependsOn: [source] });
    const downstream = s.add({ ...mark, dependsOn: [reader] });
    expect(sceneDependentsOf(s, source)).toEqual([reader, downstream]);
    expect(sceneDependentsOf(s, asNodeId('unreferenced'))).toEqual([]);

    s.add({ ...mark, id: source });
    s.removeMany([source], { keep: [reader] });
    expect(s.get(source)).toBeUndefined();
    expect(sceneDependentsOf(s, source)).toEqual([reader, downstream]);
  });

  it('leaves out what derives from a node inside it', () => {
    const s = scene();
    const g = s.add({ kind: 'group', layer: 'main', pose: box, data: {} });
    const child = s.add({ kind: 'mark', parent: g, layer: 'main', pose: box, data: {} });
    s.add({ kind: 'mark', layer: 'main', pose: box, data: {}, dependsOn: [child] });
    expect(sceneDependentsOf(s, g)).toEqual([]);
  });
});

describe('Scene.removalClosure', () => {
  const box = { x: 0, y: 0, width: 10, height: 10 };
  const scene = () => createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' as const }] });

  it('gives back an id not yet in the scene alone, though a node already names it', () => {
    const s = scene();
    const later = asNodeId('later');
    const live = s.add({ kind: 'mark', layer: 'main', pose: box, data: {} });
    const edge = s.add({ kind: 'mark', layer: 'main', pose: box, data: {}, dependsOn: [later] });
    const label = s.add({ kind: 'mark', layer: 'main', pose: box, data: {}, dependsOn: [live] });
    expect([...s.removalClosure([later])]).toEqual([later]);
    expect([...s.removalClosure([later, live])]).toEqual([later, live, label]);
    expect(s.get(edge)).toBeDefined();
  });
});

describe('undoing an add whose node depends on itself', () => {
  const box = { x: 0, y: 0, width: 10, height: 10 };

  it('takes the node away and redo puts it back', () => {
    const s = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' as const }] });
    const self = asNodeId('self');
    s.add({ kind: 'mark', id: self, layer: 'main', pose: box, data: {}, dependsOn: [self] });
    s.undo();
    expect(s.get(self)).toBeUndefined();
    s.redo();
    expect(s.get(self)?.dependsOn).toEqual([self]);
  });
});


it('owns dependency lists submitted by add and retarget', () => {
  const scene = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  const mark = { kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 1, height: 1 }, data: {} } as const;
  const first = scene.add(mark);
  const second = scene.add(mark);
  const draft = [first];
  const reader = scene.add({ ...mark, dependsOn: draft });
  draft.splice(0, 1, second);
  expect(scene.get(reader)?.dependsOn).toEqual([first]);
  scene.setDependsOn(reader, draft);
  draft.splice(0, 1, first);
  expect(scene.get(reader)?.dependsOn).toEqual([second]);
  expect([...sceneDependentsOf(scene, second)]).toEqual([reader]);
  scene.undo();
  expect(scene.get(reader)?.dependsOn).toEqual([first]);
  scene.redo();
  expect(scene.get(reader)?.dependsOn).toEqual([second]);
  scene.setDependsOn(reader, draft);
  expect(scene.get(reader)?.dependsOn).toEqual([first]);
});
