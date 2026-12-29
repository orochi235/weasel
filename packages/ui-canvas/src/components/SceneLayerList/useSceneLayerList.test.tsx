import type { NodeId, SelectionApi } from '@weasel-js/routing';
import { asNodeId, createPageRun, createScene, type RectPose, sceneToAdapter } from '@weasel-js/core';
import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { LayerListItem } from '@weasel-js/ui/components/LayerList';
import { ANNOTATION_LAYER_ROW, useSceneLayerList, type SceneLayerListAnnotations } from './useSceneLayerList';

const box: RectPose = { x: 0, y: 0, width: 10, height: 10 };

/** Roots `a`, `g`, `b` back to front; `g` holds `g1`, `g2`. */
function setup() {
  const scene = createScene<{ name: string }, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  const add = (name: string, parent?: NodeId, kind: 'mark' | 'group' = 'mark') =>
    scene.add({ id: asNodeId(name), kind, layer: 'main', pose: box, data: { name }, ...(parent ? { parent } : {}) });
  add('a');
  const g = add('g', undefined, 'group');
  add('g1', g);
  add('g2', g);
  add('b');
  const selection = { current: [asNodeId('b')], set: vi.fn() } as unknown as SelectionApi;
  const adapter = sceneToAdapter(scene, {});
  const hook = renderHook(() =>
    useSceneLayerList({ scene, selection, adapter, itemFor: (n) => ({ label: n.data.name }) }),
  );
  return { scene, selection, hook };
}

const ids = (items: LayerListItem[]): unknown[] =>
  items.map((it) => (it.children ? [it.id, ids(it.children)] : it.id));

describe('useSceneLayerList', () => {
  it('lists the scene front to back, with a container holding its children', () => {
    const { hook } = setup();
    expect(ids(hook.result.current.items)).toEqual(['b', ['g', ['g2', 'g1']], 'a']);
  });

  it('reads and writes the selection', () => {
    const { hook, selection } = setup();
    expect(hook.result.current.selectedIds).toEqual(['b']);
    hook.result.current.onSelectionChange(['a']);
    expect(selection.set).toHaveBeenCalledWith(['a']);
  });

  it('moves a root to the front', () => {
    const { hook, scene } = setup();
    hook.result.current.onReorder({ ids: ['a'], parentId: null, index: 0 });
    expect(scene.roots).toEqual(['g', 'b', 'a']);
  });

  it('moves a root to the back', () => {
    const { hook, scene } = setup();
    hook.result.current.onReorder({ ids: ['b'], parentId: null, index: 2 });
    expect(scene.roots).toEqual(['b', 'a', 'g']);
  });

  it('reorders through the scene when no adapter is passed, as one undo step', () => {
    const { scene, selection } = setup();
    const hook = renderHook(() => useSceneLayerList({ scene, selection, itemFor: (n) => ({ label: n.data.name }) }));
    hook.result.current.onReorder({ ids: ['a'], parentId: null, index: 0 });
    expect(scene.roots).toEqual(['g', 'b', 'a']);
    scene.undo();
    expect(scene.roots).toEqual(['a', 'g', 'b']);
  });

  it('moves a child within its container', () => {
    const { hook, scene } = setup();
    hook.result.current.onReorder({ ids: ['g1'], parentId: 'g', index: 0 });
    expect(scene.childrenOf(asNodeId('g'))).toEqual(['g2', 'g1']);
  });

  it('moves a root into a container, and a child out of one', () => {
    const { hook, scene } = setup();
    hook.result.current.onReorder({ ids: ['b'], parentId: 'g', index: 0 });
    expect(scene.childrenOf(asNodeId('g'))).toEqual(['g1', 'g2', 'b']);
    hook.rerender();
    hook.result.current.onReorder({ ids: ['g1'], parentId: null, index: 0 });
    expect(scene.roots).toEqual(['a', 'g', 'g1']);
  });
});

describe('useSceneLayerList — hide, lock, rename', () => {
  it('hides and locks any node from its row, each one undo step', () => {
    const { hook, scene } = setup();
    hook.result.current.onVisibilityChange!({ a: false });
    hook.result.current.onLockChange!({ g: true });
    hook.rerender();
    const items = hook.result.current.items;
    expect(items.find((it) => it.id === 'a')).toMatchObject({ visible: false });
    expect(items.find((it) => it.id === 'g')).toMatchObject({ locked: true });
    expect(scene.isHidden(asNodeId('a'))).toBe(true);
    expect(scene.isLocked(asNodeId('g1'))).toBe(true);
    scene.undo();
    expect(scene.isLocked(asNodeId('g1'))).toBe(false);
    scene.undo();
    expect(scene.isHidden(asNodeId('a'))).toBe(false);
  });

  it('renames a row through `rename`, as one undoable data write, and offers none without it', () => {
    const { hook, scene } = setup();
    expect(hook.result.current.onRename).toBeUndefined();
    const selection = { current: [], set: vi.fn() } as unknown as SelectionApi;
    const named = renderHook(() => useSceneLayerList({
      scene, selection, itemFor: (n) => ({ label: n.data.name }), rename: (n, label) => ({ ...n.data, name: label }),
    }));
    named.result.current.onRename!('a', 'Apple');
    expect(scene.get(asNodeId('a'))!.data).toEqual({ name: 'Apple' });
    scene.undo();
    expect(scene.get(asNodeId('a'))!.data).toEqual({ name: 'a' });
  });
});

/** A content box and two notes on an annotation layer. */
function annotated(annotations?: SceneLayerListAnnotations) {
  const scene = createScene<{ name: string }, 'main' | 'notes', RectPose>({
    systemLayers: [{ id: 'main' }, { id: 'notes', annotation: true }],
  });
  scene.add({ id: asNodeId('box'), kind: 'mark', layer: 'main', pose: box, data: { name: 'box' } });
  scene.add({ id: asNodeId('n1'), kind: 'mark', layer: 'notes', pose: box, data: { name: 'n1' } });
  scene.add({ id: asNodeId('n2'), kind: 'mark', layer: 'notes', pose: box, data: { name: 'n2' } });
  const selection = { current: [asNodeId('box')], set: vi.fn() } as unknown as SelectionApi;
  const hook = renderHook(() =>
    useSceneLayerList({ scene, selection, itemFor: (n) => ({ label: n.data.name }), ...(annotations ? { annotations } : {}) }),
  );
  return { scene, selection, hook };
}

describe('useSceneLayerList — annotation layers', () => {
  const row = `${ANNOTATION_LAYER_ROW}notes`;

  it('leaves annotations out of the list by default', () => {
    const { hook } = annotated();
    expect(ids(hook.result.current.items)).toEqual(['box']);
    expect(hook.result.current.onRemove).toBeUndefined();
  });

  it('shows each annotation layer as a row holding its nodes, marked not printed', () => {
    const { hook } = annotated({ picked: null, pick: vi.fn(), labelOf: () => 'Measurements' });
    const items = hook.result.current.items;
    expect(ids(items)).toEqual([[row, ['n2', 'n1']], 'box']);
    expect(items[0]).toMatchObject({ label: 'Measurements', nonPrinting: true, removable: false });
    expect(items[0]!.children![0]).toMatchObject({ nonPrinting: true });
    expect(items[0]).toMatchObject({ renamable: false });
    expect(items[1]).toMatchObject({ removable: false });
  });

  it('picks an annotation row without touching the content selection', () => {
    const pick = vi.fn();
    const { hook, selection } = annotated({ picked: 'n1', pick });
    expect(hook.result.current.selectedIds).toEqual(['box', 'n1']);
    hook.result.current.onSelectionChange(['n2']);
    expect(pick).toHaveBeenCalledWith('n2');
    expect(selection.set).not.toHaveBeenCalled();
  });

  it('adds a Cmd-clicked content row to the selection while an annotation stays picked', () => {
    const pick = vi.fn();
    const { hook, scene, selection } = annotated({ picked: 'n1', pick });
    scene.add({ id: asNodeId('c'), kind: 'mark', layer: 'main', pose: box, data: { name: 'c' } });
    hook.rerender();
    hook.result.current.onSelectionChange(['box', 'n1', 'c']);
    expect(pick).not.toHaveBeenCalled();
    expect(selection.set).toHaveBeenCalledWith(['box', 'c']);
  });

  it('unpicks the annotation when its row leaves the selection', () => {
    const pick = vi.fn();
    const { hook, selection } = annotated({ picked: 'n1', pick });
    hook.result.current.onSelectionChange(['box']);
    expect(pick).toHaveBeenCalledWith(null);
    expect(selection.set).toHaveBeenCalledWith(['box']);
  });

  it('applies an Alt-click\'s changes as one undo step', () => {
    const { scene, selection } = setup();
    const hook = renderHook(() => useSceneLayerList({ scene, selection, itemFor: (n) => ({ label: n.data.name }) }));
    hook.result.current.onVisibilityChange({ a: false, b: false });
    expect(scene.isHidden(asNodeId('a')) && scene.isHidden(asNodeId('b'))).toBe(true);
    scene.undo();
    expect(scene.isHidden(asNodeId('a')) || scene.isHidden(asNodeId('b'))).toBe(false);
  });

  it('locks the annotation layer from its row, and hides one note from its own', () => {
    const { hook, scene } = annotated({ picked: null, pick: vi.fn() });
    hook.result.current.onLockChange!({ [row]: true });
    expect(scene.layers.find((l) => l.id === 'notes')?.locked).toBe(true);
    hook.rerender();
    expect(hook.result.current.items[0]).toMatchObject({ locked: true });
    hook.result.current.onVisibilityChange!({ n1: false });
    expect(scene.get(asNodeId('n1'))!.hidden).toBe(true);
    expect(scene.layers.find((l) => l.id === 'notes')?.visible).toBe(true);
  });

  it('reorders content at the top level past the annotation rows above it', () => {
    const { hook, scene } = annotated({ picked: null, pick: vi.fn() });
    scene.add({ id: asNodeId('c'), kind: 'mark', layer: 'main', pose: box, data: { name: 'c' } });
    hook.rerender();
    expect(ids(hook.result.current.items)).toEqual([[row, ['n2', 'n1']], 'c', 'box']);
    // Dropped above `c`: the second top-level gap, the annotation row being the first.
    hook.result.current.onReorder({ ids: ['box'], parentId: null, index: 1 });
    hook.rerender();
    expect(ids(hook.result.current.items)).toEqual([[row, ['n2', 'n1']], 'box', 'c']);
  });

  it('shows a note under a content parent only in its annotation layer', () => {
    const { scene, selection } = annotated();
    const parent = scene.add({ id: asNodeId('art'), kind: 'group', layer: 'main', pose: box, data: { name: 'Art' } });
    scene.add({ id: asNodeId('nested'), kind: 'mark', layer: 'notes', parent, pose: box, data: { name: 'Nested' } });
    const pick = vi.fn();
    const hook = renderHook(({ show }) => useSceneLayerList({
      scene, selection, itemFor: (n) => ({ label: n.data.name }),
      annotations: show ? { picked: null, pick } : undefined,
    }), { initialProps: { show: false } });
    expect(ids(hook.result.current.items)).toEqual([['art', []], 'box']);
    hook.rerender({ show: true });
    const [notes] = hook.result.current.items;
    expect(notes?.children?.find((item) => item.id === 'nested')).toMatchObject({ nonPrinting: true });
    expect(hook.result.current.canMove({ ids: ['nested'], parentId: row, index: 0 })).toBe(false);
  });

  it('moves a note only within its own layer\'s row, and never the row itself', () => {
    const { hook } = annotated({ picked: null, pick: vi.fn() });
    const { canMove } = hook.result.current;
    expect(canMove({ ids: ['n1'], parentId: row, index: 0 })).toBe(true);
    expect(canMove({ ids: ['n1'], parentId: null, index: 1 })).toBe(false);
    expect(canMove({ ids: ['box'], parentId: row, index: 0 })).toBe(false);
    expect(canMove({ ids: ['box'], parentId: null, index: 1 })).toBe(true);
    expect(canMove({ ids: [row], parentId: null, index: 1 })).toBe(false);
  });

  it('reorders the notes in an annotation layer\'s row', () => {
    const { hook } = annotated({ picked: null, pick: vi.fn() });
    hook.result.current.onReorder({ ids: ['n1'], parentId: row, index: 0 });
    hook.rerender();
    expect(ids(hook.result.current.items)).toEqual([[row, ['n1', 'n2']], 'box']);
  });

  it('reorders the children of a group on an annotation layer, and keeps content out of it', () => {
    const { hook, scene } = annotated({ picked: null, pick: vi.fn() });
    const note = (id: string, parent?: string) => scene.add({
      id: asNodeId(id), kind: parent ? 'mark' : 'group', layer: 'notes', pose: box, data: { name: id },
      ...(parent ? { parent: asNodeId(parent) } : {}),
    });
    note('ng');
    note('k1', 'ng');
    note('k2', 'ng');
    hook.rerender();
    const { canMove, onReorder } = hook.result.current;
    expect(canMove({ ids: ['k1'], parentId: 'ng', index: 0 })).toBe(true);
    expect(canMove({ ids: ['box'], parentId: 'ng', index: 0 })).toBe(false);
    onReorder({ ids: ['k1'], parentId: 'ng', index: 0 });
    expect(scene.childrenOf(asNodeId('ng'))).toEqual(['k2', 'k1']);
    hook.rerender();
    hook.result.current.onReorder({ ids: ['k1'], parentId: 'ng', index: 1 });
    expect(scene.childrenOf(asNodeId('ng'))).toEqual(['k1', 'k2']);
  });

  it('hides the annotation layer from its row, and removes a node from its row', () => {
    const pick = vi.fn();
    const { hook, scene } = annotated({ picked: 'n1', pick });
    hook.result.current.onVisibilityChange!({ [row]: false });
    expect(scene.layers.find((l) => l.id === 'notes')?.visible).toBe(false);
    hook.result.current.onRemove!('n1');
    expect(scene.get(asNodeId('n1'))).toBeUndefined();
    expect(pick).toHaveBeenCalledWith(null);
    hook.result.current.onRemove!('box');
    expect(scene.get(asNodeId('box'))).toBeDefined();
  });
});

describe('useSceneLayerList in a paged scene', () => {
  function paged(pasteboard = false) {
    const scene = createScene<{ name: string }, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const run = createPageRun(scene, [{ id: 'p1', width: 50, height: 50 }, { id: 'p2', name: 'Back', width: 50, height: 50 }], { pasteboard });
    for (const [id, page] of [['a', 'p1'], ['b', 'p1'], ['c', 'p2']] as const) {
      scene.add({ id: asNodeId(id), kind: 'mark', layer: 'main', parent: asNodeId(page), pose: box, data: { name: id } });
    }
    const itemFor = vi.fn((n: { data: { name: string } }) => ({ label: n.data.name }));
    const selection = { current: [], set: vi.fn() } as unknown as SelectionApi;
    const hook = renderHook(() => useSceneLayerList({ scene, selection, itemFor }));
    return { scene, run, hook, itemFor, selection };
  }

  it('lists each page as a fixed row holding what is on it, and the run as what it holds', () => {
    const { hook, itemFor } = paged();
    expect(ids(hook.result.current.items)).toEqual([['p2', ['c']], ['p1', ['b', 'a']]]);
    expect(hook.result.current.items.map((it) => [it.label, it.fixed])).toEqual([['Back', true], ['Page 1', true]]);
    expect(itemFor.mock.calls.map(([n]) => n.data.name)).toEqual(['c', 'b', 'a']);
  });

  it('reorders on a page among that page\'s children', () => {
    const { hook, scene } = paged();
    hook.result.current.onReorder({ ids: ['a'], parentId: 'p1', index: 0 });
    expect(scene.childrenOf(asNodeId('p1'))).toEqual(['b', 'a']);
  });

  it('selects no page from a page row', () => {
    const { hook, selection } = paged();
    hook.result.current.onSelectionChange(['p1', 'a']);
    expect(selection.set).toHaveBeenCalledWith(['a']);
  });

  it('keeps a pasteboard root among the roots when it is reordered at the top level', () => {
    const { hook, scene, run } = paged(true);
    for (const id of ['x', 'y']) {
      scene.add({ id: asNodeId(id), kind: 'mark', layer: 'main', pose: box, data: { name: id } });
    }
    hook.rerender();
    hook.result.current.onReorder({ ids: ['x'], parentId: null, index: 0 });
    expect(scene.get(asNodeId('x'))!.parent).toBeNull();
    expect(scene.roots).toEqual([run, 'y', 'x']);
  });

  it('sends a top-level drop of a root and a grouped node to one parent, whichever row leads', () => {
    for (const order of [['x', 'gk'], ['gk', 'x']]) {
      const { hook, scene, run } = paged();
      scene.add({ id: asNodeId('x'), kind: 'mark', layer: 'main', pose: box, data: { name: 'x' } });
      scene.add({ id: asNodeId('g'), kind: 'group', layer: 'main', parent: asNodeId('p1'), pose: box, data: { name: 'g' } });
      scene.add({ id: asNodeId('gk'), kind: 'mark', layer: 'main', parent: asNodeId('g'), pose: box, data: { name: 'gk' } });
      hook.rerender();
      hook.result.current.onReorder({ ids: order, parentId: null, index: 0 });
      expect([scene.get(asNodeId('x'))!.parent, scene.get(asNodeId('gk'))!.parent]).toEqual([run, run]);
    }
  });

  it('places a top-level drop where it lands when the run shares the top level with a pasteboard root', () => {
    const { hook, scene, run } = paged(true);
    scene.add({ id: asNodeId('k'), kind: 'mark', layer: 'main', parent: run, pose: box, data: { name: 'k' } });
    scene.add({ id: asNodeId('x'), kind: 'mark', layer: 'main', pose: box, data: { name: 'x' } });
    hook.rerender();
    expect(ids(hook.result.current.items)).toEqual(['x', 'k', ['p2', ['c']], ['p1', ['b', 'a']]]);
    hook.result.current.onReorder({ ids: ['k'], parentId: null, index: 2 });
    expect(scene.childrenOf(run)).toEqual(['p1', 'k', 'p2']);
    expect(scene.roots).toEqual([run, 'x']);
  });
});

describe('useSceneLayerList — a solo across annotation layers and nodes', () => {
  function soloScene(withAdapter: boolean) {
    const scene = createScene<{ name: string }, 'main' | 'notes' | 'marks', RectPose>({
      systemLayers: [{ id: 'main' }, { id: 'notes', annotation: true }, { id: 'marks', annotation: true }],
    });
    for (const [id, layer] of [['a', 'main'], ['b', 'main'], ['n', 'notes'], ['m', 'marks']] as const) {
      scene.add({ id: asNodeId(id), kind: 'mark', layer, pose: box, data: { name: id } });
    }
    const selection = { current: [], set: vi.fn() } as unknown as SelectionApi;
    const adapter = withAdapter ? { adapter: sceneToAdapter(scene, {}) } : {};
    const hook = renderHook(() => useSceneLayerList({
      scene, selection, ...adapter, itemFor: (n) => ({ label: n.data.name }), annotations: { picked: null, pick: vi.fn() },
    }));
    return { scene, hook };
  }
  const notes = `${ANNOTATION_LAYER_ROW}notes`;
  const marks = `${ANNOTATION_LAYER_ROW}marks`;

  for (const withAdapter of [false, true]) {
    it(`undoes and redoes a visibility solo as one step${withAdapter ? ' through an adapter' : ''}`, () => {
      const { scene, hook } = soloScene(withAdapter);
      const state = () => [
        scene.layers.find((l) => l.id === 'notes')!.visible, scene.layers.find((l) => l.id === 'marks')!.visible,
        scene.isHidden(asNodeId('a')), scene.isHidden(asNodeId('b')),
      ];
      hook.result.current.onVisibilityChange({ [notes]: false, [marks]: false, b: false });
      expect(state()).toEqual([false, false, false, true]);
      scene.undo();
      expect(state()).toEqual([true, true, false, false]);
      scene.redo();
      expect(state()).toEqual([false, false, false, true]);
    });

    it(`undoes and redoes a lock solo as one step${withAdapter ? ' through an adapter' : ''}`, () => {
      const { scene, hook } = soloScene(withAdapter);
      const state = () => [
        scene.layers.find((l) => l.id === 'notes')!.locked, scene.layers.find((l) => l.id === 'marks')!.locked,
        scene.get(asNodeId('a'))!.locked === true, scene.get(asNodeId('b'))!.locked === true,
      ];
      hook.result.current.onLockChange({ [notes]: true, [marks]: true, b: true });
      expect(state()).toEqual([true, true, false, true]);
      scene.undo();
      expect(state()).toEqual([false, false, false, false]);
      scene.redo();
      expect(state()).toEqual([true, true, false, true]);
    });
  }

  it('records a layers-only toggle as one step', () => {
    const { scene, hook } = soloScene(false);
    hook.result.current.onVisibilityChange({ [notes]: false, [marks]: false });
    scene.undo();
    expect(scene.layers.filter((l) => l.visible).length).toBe(3);
  });
});

describe('useSceneLayerList — empty containers', () => {
  it('keeps an emptied group a container, so its last child can be dropped back in', () => {
    const scene = createScene<{ name: string }, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const g = scene.add({ id: asNodeId('g'), kind: 'group', layer: 'main', pose: box, data: { name: 'g' } });
    scene.add({ id: asNodeId('k'), kind: 'mark', layer: 'main', parent: g, pose: box, data: { name: 'k' } });
    const selection = { current: [], set: vi.fn() } as unknown as SelectionApi;
    const hook = renderHook(() => useSceneLayerList({ scene, selection, itemFor: (n) => ({ label: n.data.name }) }));
    hook.result.current.onReorder({ ids: ['k'], parentId: null, index: 0 });
    hook.rerender();
    expect(hook.result.current.items.find((it) => it.id === 'g')!.children).toEqual([]);
    expect(hook.result.current.items.find((it) => it.id === 'k')!.children).toBeUndefined();
    expect(hook.result.current.canMove({ ids: ['k'], parentId: 'g', index: 0 })).toBe(true);
    hook.result.current.onReorder({ ids: ['k'], parentId: 'g', index: 0 });
    expect(scene.childrenOf(g)).toEqual(['k']);
  });

  it('lists an empty page as a container that takes a drop', () => {
    const scene = createScene<{ name: string }, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    createPageRun(scene, [{ id: 'p1', width: 50, height: 50 }, { id: 'p2', width: 50, height: 50 }]);
    scene.add({ id: asNodeId('a'), kind: 'mark', layer: 'main', parent: asNodeId('p1'), pose: box, data: { name: 'a' } });
    const selection = { current: [], set: vi.fn() } as unknown as SelectionApi;
    const hook = renderHook(() => useSceneLayerList({ scene, selection, itemFor: (n) => ({ label: n.data.name }) }));
    expect(hook.result.current.items.find((it) => it.id === 'p2')!.children).toEqual([]);
    hook.result.current.onReorder({ ids: ['a'], parentId: 'p2', index: 0 });
    expect(scene.childrenOf(asNodeId('p2'))).toEqual(['a']);
  });
});

describe('useSceneLayerList — layer order', () => {
  /** Content layers `low` under `high`; group `gl` on `low`, group `gh` on `high`, marks `sl` and `sh` one on each. */
  function layered() {
    const scene = createScene<{ name: string }, 'low' | 'high', RectPose>({ systemLayers: [{ id: 'low' }, { id: 'high' }] });
    for (const [id, layer, kind] of [['gl', 'low', 'group'], ['gh', 'high', 'group'], ['sl', 'low', 'mark'], ['sh', 'high', 'mark']] as const) {
      scene.add({ id: asNodeId(id), kind, layer, pose: box, data: { name: id } });
    }
    const selection = { current: [], set: vi.fn() } as unknown as SelectionApi;
    const hook = renderHook(() => useSceneLayerList({ scene, selection, itemFor: (n) => ({ label: n.data.name }) }));
    return { scene, hook };
  }

  it('lists higher-layer siblings first at the root, in groups, and on pages', () => {
    const { hook, scene } = layered();
    createPageRun(scene, [{ id: 'p1', width: 50, height: 50 }], { pasteboard: true });
    for (const parent of [undefined, asNodeId('gl'), asNodeId('p1')]) {
      for (const layer of ['high', 'low'] as const) {
        const id = asNodeId(`${parent ?? 'root'}-${layer}`);
        scene.add({ id, kind: 'mark', layer, parent, pose: box, data: { name: id } });
      }
    }
    hook.rerender();
    const { items, canMove } = hook.result.current;
    expect(items.map((row) => row.id).indexOf('root-high')).toBeLessThan(items.findIndex((row) => row.id === 'root-low'));
    for (const parent of ['gl', 'p1']) {
      expect(items.find((row) => row.id === parent)?.children?.map((row) => row.id)).toEqual([`${parent}-high`, `${parent}-low`]);
      expect(canMove({ ids: [`${parent}-low`], parentId: parent, index: 0 })).toBe(false);
    }
  });

  it('refuses moves of locked rows and moves into locked containers', () => {
    const { hook, scene } = layered();
    scene.setLayerLocked('high', true);
    expect(hook.result.current.canMove({ ids: ['sh'], parentId: 'gl', index: 0 })).toBe(false);
    expect(hook.result.current.canMove({ ids: ['sh', 'sl'], parentId: 'gl', index: 0 })).toBe(false);
    scene.setLayerLocked('low', true);
    scene.setLayerLocked('high', false);
    expect(hook.result.current.canMove({ ids: ['sh'], parentId: 'gl', index: 0 })).toBe(false);
    scene.setLayerLocked('low', false);
    scene.add({ id: asNodeId('child'), kind: 'mark', layer: 'low', parent: asNodeId('gl'), pose: box, data: { name: 'Child' } });
    scene.setLocked(asNodeId('gl'), true);
    expect(hook.result.current.canMove({ ids: ['child'], parentId: null, index: 4 })).toBe(false);
  });

  it('refuses a drop that would put a node under a parent on a higher layer, and takes the other direction', () => {
    const { hook, scene } = layered();
    expect(hook.result.current.canMove({ ids: ['sl'], parentId: 'gh', index: 0 })).toBe(false);
    expect(hook.result.current.canMove({ ids: ['sh'], parentId: 'gl', index: 0 })).toBe(true);
    expect(hook.result.current.canMove({ ids: ['sl'], parentId: 'gl', index: 0 })).toBe(true);
    hook.result.current.onReorder({ ids: ['sh'], parentId: 'gl', index: 0 });
    expect(scene.get(asNodeId('sh'))!.parent).toBe('gl');
  });

  it('refuses a multi-row drop when any one row would land below its parent\'s layer', () => {
    const { hook } = layered();
    expect(hook.result.current.canMove({ ids: ['sh', 'sl'], parentId: 'gh', index: 0 })).toBe(false);
    expect(hook.result.current.canMove({ ids: ['sh', 'gh'], parentId: 'gl', index: 0 })).toBe(true);
  });
});

describe('useSceneLayerList — a mixed-parent drag keeps its list order', () => {
  it('lands residents and joiners as one block in list order, at the root and in a group, undone as one step', () => {
    // Roots back to front: a, g, b; g holds g1, g2. The list reads b, g (g2, g1), a.
    for (const drag of [['b', 'g1'], ['g2', 'a']]) {
      const { scene, selection } = setup();
      const hook = renderHook(() => useSceneLayerList({ scene, selection, itemFor: (n) => ({ label: n.data.name }) }));
      const before = [...scene.roots];
      hook.result.current.onReorder({ ids: drag, parentId: null, index: 0 });
      // The front of the list is the back of the scene's order: the block reads in list order from the front.
      expect(scene.roots.slice(-2)).toEqual([...drag].reverse());
      scene.undo();
      expect(scene.roots).toEqual(before);
    }
  });

  it('keeps list order for a block dropped inside a group', () => {
    for (const drag of [['b', 'g1'], ['g1', 'b']]) {
      const { scene, selection } = setup();
      const hook = renderHook(() => useSceneLayerList({ scene, selection, itemFor: (n) => ({ label: n.data.name }) }));
      hook.result.current.onReorder({ ids: drag, parentId: 'g', index: 0 });
      expect(scene.childrenOf(asNodeId('g'))).toEqual(['g2', ...[...drag].reverse()]);
      scene.undo();
      expect(scene.childrenOf(asNodeId('g'))).toEqual(['g1', 'g2']);
    }
  });
});
