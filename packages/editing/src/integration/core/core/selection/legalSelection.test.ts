import { describe, expect, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { createScene } from '@weasel-js/core/engine';
import { asNodeId } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import { legalSelectionForTests as legalSelection, settleSelectionForTests as settleSelection } from '@weasel-js/core/test-seams';
import { useSelection } from '@weasel-js/editing';
import { createSelectionStore } from '@weasel-js/select';

const ids = (list: string[]) => list.map(asNodeId);
const none = { shift: false, meta: false, ctrl: false };
const POSE = { x: 0, y: 0, width: 1, height: 1 };

function makeScene() {
  const scene = createScene<Record<string, never>, 'main'>({ systemLayers: [{ id: 'main' }] });
  const add = (id: string, parent?: string, kind: 'mark' | 'group' = 'mark') => scene.add({
    id: asNodeId(id), kind, layer: 'main', data: {}, pose: { ...POSE },
    ...(parent ? { parent: asNodeId(parent) } : {}),
  } as never);
  add('g', undefined, 'group'); add('a', 'g'); add('c'); add('d');
  return scene;
}

describe('legalSelection', () => {
  function mount() {
    const scene = makeScene();
    const { result } = renderHook(() => useSelection({ mode: 'multiple' }));
    return { scene, api: result.current, view: legalSelection(result.current, scene.selectable) };
  }

  it('keeps only outermost ids on every write path', () => {
    const { api, view } = mount();
    view.set(ids(['a', 'g']));
    expect(api.get()).toEqual(ids(['g']));
    view.toggle(asNodeId('a'));
    expect(api.get()).toEqual(ids(['g']));
    view.adapterMethods.setSelection(ids(['g', 'a', 'c']));
    expect(api.get()).toEqual(ids(['g', 'c']));
  });

  it('keeps no locked, hidden or missing node, as the scene keeps none', () => {
    const { scene, api, view } = mount();
    scene.setLocked(asNodeId('c'), true);
    scene.setHidden(asNodeId('d'), true);
    view.set(ids(['g', 'c', 'd', 'gone']));
    expect(api.get()).toEqual(ids(['g']));
  });

  it('writes legal ranges once per click and keeps the original anchor', () => {
    const scene = makeScene();
    scene.add({ id: asNodeId('e'), kind: 'mark', layer: 'main', data: {}, pose: POSE });
    const order = ids(['a', 'c', 'd', 'e']);
    scene.setHidden(asNodeId('c'), true);
    const store = createSelectionStore<NodeId>([]);
    const { result } = renderHook(() => useSelection({ mode: 'multiple', order: () => order, scene: store }));
    const view = legalSelection(result.current, scene.selectable);
    const seen: (readonly NodeId[])[] = [];
    store.subscribe(() => seen.push(store.getSelection()));
    act(() => {
      view.applyClick(asNodeId('a'), none);
      view.applyClick(asNodeId('d'), { ...none, shift: true });
      view.applyClick(asNodeId('e'), { ...none, shift: true });
    });
    expect(seen).toEqual([ids(['a']), ids(['a', 'd']), ids(['a', 'd', 'e'])]);
  });

  it('absorbs a selected child when its ancestor is clicked in', () => {
    const { api, view } = mount();
    api.set(ids(['a']));
    view.applyClick(asNodeId('g'), { ...none, shift: true });
    expect(api.get()).toEqual(ids(['g']));
  });

  it('reads a node the scene locks out of an api that keeps it', () => {
    const { scene, api, view } = mount();
    act(() => api.set(ids(['c', 'd'])));
    const first = view.get();
    expect(first).toEqual(ids(['c', 'd']));
    expect(view.get()).toBe(first);
    scene.setLocked(asNodeId('c'), true);
    expect(api.get()).toEqual(ids(['c', 'd']));
    expect(view.get()).toEqual(ids(['d']));
    expect(view.get()).toBe(view.get());
    expect(view.contains(asNodeId('c'))).toBe(false);
    expect(view.adapterMethods.getSelection()).toEqual(ids(['d']));
  });

  it('is one view per api and scene', () => {
    const { scene, api, view } = mount();
    expect(legalSelection(api, scene.selectable)).toBe(view);
  });

  it('keeps one view for each rule it is given over one api', () => {
    const { scene, api } = mount();
    const other = (list: readonly NodeId[]) => list;
    const first = legalSelection(api, scene.selectable);
    const second = legalSelection(api, other);
    expect(legalSelection(api, scene.selectable)).toBe(first);
    expect(legalSelection(api, other)).toBe(second);
  });

  it('never hands the store a node it cannot select', () => {
    const scene = makeScene();
    const store = createSelectionStore<NodeId>([]);
    const { result } = renderHook(() => useSelection({ mode: 'multiple', scene: store }));
    const view = legalSelection(result.current, scene.selectable);
    act(() => view.set(ids(['d'])));
    scene.setLocked(asNodeId('c'), true);
    const seen: NodeId[][] = [];
    store.subscribe(() => seen.push([...store.getSelection()]));
    act(() => {
      view.add(asNodeId('c'));
      view.toggle(asNodeId('c'));
      view.applyClick(asNodeId('c'), [{ ...none, meta: true }, { ...none, ctrl: true }].find((m) => view.intentOf(m) === 'toggle')!);
    });
    expect(seen.every((list) => !list.includes(asNodeId('c')))).toBe(true);
    expect(store.getSelection()).toEqual(ids(['d']));
    act(() => view.applyClick(asNodeId('c'), none));
    expect(seen.every((list) => !list.includes(asNodeId('c')))).toBe(true);
    expect(store.getSelection()).toEqual([]);
  });
});

describe('settleSelection', () => {
  it('drops what an edit put out of reach, and leaves a legal selection alone', () => {
    const scene = makeScene();
    const { result } = renderHook(() => useSelection({ mode: 'multiple' }));
    const api = result.current;
    act(() => api.set(ids(['c', 'd'])));
    const before = api.get();
    settleSelection(api, scene.selectable);
    expect(api.get()).toBe(before);
    scene.setHidden(asNodeId('c'), true);
    scene.remove(asNodeId('d'));
    act(() => settleSelection(api, scene.selectable));
    expect(api.get()).toEqual([] as NodeId[]);
  });
});
