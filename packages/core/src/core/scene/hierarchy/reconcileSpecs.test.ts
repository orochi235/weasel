import { describe, expect, it } from 'vitest';
import { createScene } from '../scene';
import { reconcileSpecs } from './reconcileSpecs';
import { derivedDepOf, derivedPose } from '../posing/effectivePose';
import { pathFromD } from '@weasel-js/geom';
import { asNodeId, type AddNodeSpec, type RectPose } from '../types';

type D = { label?: string };
type Spec = AddNodeSpec<D, 'main', RectPose>;
const id = asNodeId;
const box = (k: string, x: number, extra: Partial<Spec> = {}): Spec => ({
  id: id(k), kind: 'mark', layer: 'main', pose: { x, y: 0, width: 10, height: 10 }, data: {}, ...extra,
});
const sceneOf = (specs: Spec[]) =>
  createScene<D, 'main', RectPose>({ systemLayers: [{ id: 'main' }], initial: specs });
const ids = (s: ReturnType<typeof sceneOf>) => [...s.renderOrder()];

describe('reconcileSpecs', () => {
  it('preserves live sibling order when the specs only drop a sibling', () => {
    const prev = [box('a', 0), box('b', 0), box('c', 0)];
    const scene = sceneOf(prev);
    scene.reorder(id('c'), 0);
    reconcileSpecs(scene, prev, [prev[0]!, prev[2]!]);
    expect(ids(scene)).toEqual(['c', 'a']);
  });

  it('keeps a dependency on a descendant rescued from a dropped group', () => {
    const prev = [box('g', 0, { kind: 'group' }), box('a', 0, { kind: 'group' }), box('b', 0, { parent: id('a') })];
    const scene = sceneOf(prev);
    scene.move(id('a'), id('g'));
    scene.setDependsOn(id('a'), [id('b')]);
    reconcileSpecs(scene, prev, prev.slice(1));
    expect(scene.get(id('a'))?.dependsOn).toEqual([id('b')]);
  });

  it('resolves a live reparent that would make the external tree cyclic', () => {
    const a = box('a', 0, { kind: 'group' });
    const b = box('b', 0, { kind: 'group' });
    const prev = [a, b];
    const scene = sceneOf(prev);
    scene.move(id('b'), id('a'));
    reconcileSpecs(scene, prev, [b, { ...a, parent: id('b') }]);
    expect(scene.roots).toEqual([id('b')]);
    expect(scene.childrenOf(id('b'))).toEqual([id('a')]);
  });

  it('adds, removes and updates by id', () => {
    const prev = [box('a', 0), box('b', 0)];
    const scene = sceneOf(prev);
    reconcileSpecs(scene, prev, [box('a', 5, { data: { label: 'x' } }), box('c', 0)]);
    expect(ids(scene)).toEqual(['a', 'c']);
    expect(scene.get(id('a'))!.pose.x).toBe(5);
    expect(scene.get(id('a'))!.data).toEqual({ label: 'x' });
  });

  it('leaves a field the scene changed alone when the specs did not change it', () => {
    const prev = [box('a', 0), box('b', 0)];
    const scene = sceneOf(prev);
    scene.setPose(id('a'), { x: 99, y: 0, width: 10, height: 10 });
    reconcileSpecs(scene, prev, [box('a', 0), box('b', 7)]);
    expect(scene.get(id('a'))!.pose.x).toBe(99);
    expect(scene.get(id('b'))!.pose.x).toBe(7);
  });

  it('records no undo step', () => {
    const prev = [box('a', 0)];
    const scene = sceneOf(prev);
    reconcileSpecs(scene, prev, [box('a', 5), box('b', 0)]);
    expect(scene.canUndo()).toBe(false);
  });

  it('moves a container without moving its unchanged child', () => {
    const prev: Spec[] = [box('g', 0, { kind: 'group' }), box('t', 2, { parent: id('g') })];
    const scene = sceneOf(prev);
    reconcileSpecs(scene, prev, [box('g', 50, { kind: 'group' }), box('t', 2, { parent: id('g') })]);
    expect(scene.get(id('g'))!.pose.x).toBe(50);
    expect(scene.get(id('t'))!.pose.x).toBe(2);
  });

  it('re-adds a node whose kind changed, with what its removal took', () => {
    const prev: Spec[] = [box('a', 0), box('e', 0, { dependsOn: [id('a')] })];
    const scene = sceneOf(prev);
    reconcileSpecs(scene, prev, [box('a', 0, { kind: 'group' }), box('e', 0, { dependsOn: [id('a')] })]);
    expect(scene.get(id('a'))!.kind).toBe('group');
    expect(scene.get(id('e'))).toBeDefined();
  });

  it('keeps what the scene did to a child its replaced parent took with it, where the specs did not change it', () => {
    const prev = [box('g', 0, { kind: 'group' }), box('c', 0, { parent: id('g') })];
    const scene = sceneOf(prev);
    scene.setPose(id('c'), { x: 40, y: 0, width: 10, height: 10 });
    reconcileSpecs(scene, prev, [box('g', 0, { kind: 'mark' }), box('c', 0, { parent: id('g'), data: { label: 'x' } })]);
    expect(scene.get(id('g'))!.kind).toBe('mark');
    expect(scene.get(id('c'))!.pose.x).toBe(40);
    expect(scene.get(id('c'))!.data).toEqual({ label: 'x' });
  });

  it('re-adds a node the scene lost', () => {
    const prev = [box('a', 0)];
    const scene = sceneOf(prev);
    scene.remove(id('a'));
    reconcileSpecs(scene, prev, prev);
    expect(scene.get(id('a'))).toBeDefined();
  });

  it('keeps the foundHidden next states when next also reorders the sources', () => {
    const fx = (foundHidden: number[]) => ({ pathEffect: { kind: 'tween', steps: 1, hideSources: true, foundHidden } }) as D;
    const prev = [box('a', 0), box('b', 0), box('t', 0, { dependsOn: [id('a'), id('b')], data: fx([1]) })];
    const scene = sceneOf(prev);
    reconcileSpecs(scene, prev, [box('a', 0), box('b', 0), box('t', 0, { dependsOn: [id('b'), id('a')], data: fx([0]) })]);
    expect(scene.get(id('t'))!.data).toEqual(fx([0]));
  });

  it('throws on a spec with no id', () => {
    const scene = sceneOf([]);
    const { id: _, ...anon } = box('a', 0);
    expect(() => reconcileSpecs(scene, [], [anon as Spec])).toThrow(/needs an id/);
  });

  it('keeps a replaced node selected, and deselects one it drops', () => {
    const prev: Spec[] = [box('a', 0), box('b', 0), box('c', 0)];
    const scene = sceneOf(prev);
    scene.setSelection([id('c'), id('a'), id('b')]);
    reconcileSpecs(scene, prev, [box('a', 0, { kind: 'group' }), box('c', 0)]);
    expect(scene.getSelection()).toEqual([id('c'), id('a')]);
  });

  it('keeps a replaced container scrolled, as its selection is kept', () => {
    const prev = [box('a', 0, { kind: 'group' })];
    const scene = sceneOf(prev);
    scene.scroll.set(id('a'), { x: 0, y: 30 });
    reconcileSpecs(scene, prev, [box('a', 0, { kind: 'group', pickable: false })]);
    expect(scene.get(id('a'))!.pickable).toBe(false);
    expect(scene.scroll.get(id('a'))).toEqual({ x: 0, y: 30 });
  });

  it('puts a node added among its siblings where next lists it', () => {
    const prev = [box('a', 0), box('c', 0)];
    const scene = sceneOf(prev);
    reconcileSpecs(scene, prev, [box('a', 0), box('b', 0), box('c', 0)]);
    expect(ids(scene)).toEqual(['a', 'b', 'c']);
  });

  it('follows a reorder in next, under a parent too', () => {
    const group = (k: string): Spec => ({ ...box(k, 0), kind: 'group' });
    const under = (k: string) => box(k, 0, { parent: id('g') });
    const prev = [group('g'), under('a'), under('b'), under('c')];
    const scene = sceneOf(prev);
    reconcileSpecs(scene, prev, [group('g'), under('c'), under('a'), under('b')]);
    expect(scene.childrenOf(id('g'))).toEqual(['c', 'a', 'b']);
  });

  it('keeps a reorder made in the scene while next lists the same order', () => {
    const prev = [box('a', 0), box('b', 0)];
    const scene = sceneOf(prev);
    scene.reorder(id('b'), 0);
    reconcileSpecs(scene, prev, [box('a', 5), box('b', 0)]);
    expect(ids(scene)).toEqual(['b', 'a']);
  });

  it('leaves a node no spec names in its place among the ones it reorders', () => {
    const prev = [box('a', 0), box('b', 0)];
    const scene = sceneOf(prev);
    scene.add(box('x', 0));
    scene.reorder(id('x'), 1);
    reconcileSpecs(scene, prev, [box('b', 0), box('a', 0)]);
    expect(ids(scene)).toEqual(['b', 'x', 'a']);
  });

  it('leaves a node no spec names in its place when a named one moves past it', () => {
    const prev = [box('a', 0), box('b', 0), box('c', 0)];
    const scene = sceneOf(prev);
    scene.add(box('x', 0));
    scene.reorder(id('x'), 1);
    reconcileSpecs(scene, prev, [box('b', 0), box('c', 0), box('a', 0)]);
    expect(ids(scene)).toEqual(['b', 'x', 'c', 'a']);
  });

  it('leaves two unnamed nodes in place through a reversal', () => {
    const prev = [box('a', 0), box('b', 0), box('c', 0)];
    const scene = sceneOf(prev);
    scene.add(box('x', 0));
    scene.reorder(id('x'), 1);
    scene.add(box('y', 0));
    scene.reorder(id('y'), 3);
    reconcileSpecs(scene, prev, [box('c', 0), box('b', 0), box('a', 0)]);
    expect(ids(scene)).toEqual(['c', 'x', 'b', 'y', 'a']);
  });
});

it("preserves a scene-authored child's layer when its parent moves to a lower layer", () => {
  type Layer = 'low' | 'main' | 'high';
  const prev: AddNodeSpec<D, Layer, RectPose>[] = [box('layer-parent', 0, { kind: 'group' })];
  const scene = createScene<D, Layer, RectPose>({
    systemLayers: [{ id: 'low' }, { id: 'main' }, { id: 'high' }],
    initial: prev,
  });
  scene.add({ ...box('live-layer-child', 0), layer: 'high', parent: id('layer-parent') });
  reconcileSpecs(scene, prev, [{ ...prev[0]!, layer: 'low' }]);
  expect(scene.get(id('layer-parent'))?.layer).toBe('low');
  expect(scene.get(id('live-layer-child'))?.layer).toBe('high');
});

it('keeps a node’s live pose, stacking, and scene-authored connections when its spec changes pickability', () => {
  const prev = [box('a', 0), box('b', 0)];
  const scene = sceneOf(prev);
  scene.add(box('child', 0, { parent: id('a') }));
  scene.add(box('edge', 0, { dependsOn: [id('a')] }));
  scene.setPose(id('a'), { x: 90, y: 0, width: 10, height: 10 });
  reconcileSpecs(scene, prev, [{ ...prev[0]!, pickable: false, data: { label: 'changed' } }, prev[1]!]);
  expect(scene.roots).toEqual(['a', 'b', 'edge']);
  expect(scene.childrenOf(id('a'))).toEqual(['child']);
  expect(scene.get(id('edge'))?.dependsOn).toEqual(['a']);
  expect(scene.get(id('a'))).toMatchObject({ pickable: false, data: { label: 'changed' }, pose: { x: 90 } });
});

it('refreshes derived geometry when reconciliation replaces its callbacks', () => {
  const oldPath = pathFromD('M0 0H5');
  const newPath = pathFromD('M0 0H9');
  const anchor = box('anchor', 0);
  const before = box('a', 0, { dependsOn: [id('anchor')], derivePose: () => box('a', 5).pose, derivePath: () => oldPath });
  const scene = sceneOf([anchor, before]);
  const node = scene.get(id('a'))!;
  expect(derivedPose(scene, node)!.x).toBe(5);
  expect(derivedDepOf(scene, node.id)!.path).toEqual(oldPath);
  reconcileSpecs(scene, [anchor, before], [anchor, { ...before, derivePose: () => box('a', 9).pose, derivePath: () => newPath }]);
  expect(derivedPose(scene, node)!.x).toBe(9);
  expect(derivedDepOf(scene, node.id)!.path).toEqual(newPath);
});
