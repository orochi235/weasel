import { describe, expect, it, vi } from 'vitest';
import { createSetLayerOp } from './setLayer';
import { defaultOpRegistry } from './registry';
import { createHistory } from './createHistory';
import { createScene } from 'core/scene/scene';
import { sceneMutators } from 'core/scene/store/sceneMutators';
import { asNodeId } from 'core/scene/types';

describe('createSetLayerOp', () => {
  it('applies the new layer to the adapter', () => {
    const setLayer = vi.fn();
    const op = createSetLayerOp({ id: 'a', from: 'main', to: 'overlay' });
    op.apply({ setLayer });
    expect(setLayer).toHaveBeenCalledWith('a', 'overlay');
  });

  it('inverts back to the original layer', () => {
    const setLayer = vi.fn();
    const op = createSetLayerOp({ id: 'a', from: 'main', to: 'overlay' });
    op.invert().apply({ setLayer });
    expect(setLayer).toHaveBeenCalledWith('a', 'main');
  });

  it('preserves label and coalesceKey through inversion', () => {
    const op = createSetLayerOp({
      id: 'a',
      from: 'main',
      to: 'overlay',
      label: 'Change layer',
      coalesceKey: 'layer:a',
    });
    const inv = op.invert();
    expect(inv.label).toBe('Change layer');
    expect(inv.coalesceKey).toBe('layer:a');
  });

  it('round-trips through the registry', () => {
    const a = vi.fn();
    const b = vi.fn();
    const original = createSetLayerOp({ id: 'a', from: 'main', to: 'overlay' });
    original.apply({ setLayer: a });
    const rebuilt = defaultOpRegistry.rebuild(original.name!, original.args)!;
    rebuilt.apply({ setLayer: b });
    expect(b.mock.calls).toEqual(a.mock.calls);
  });

  function nested() {
    const node = (id: string, layer: 'l1' | 'l2' | 'l3', parent?: string, kind: 'mark' | 'group' = 'mark') => ({
      id: asNodeId(id), kind, layer, pose: { x: 0, y: 0, width: 1, height: 1 }, data: {},
      ...(parent ? { parent: asNodeId(parent) } : {}),
    });
    const sc = createScene<unknown, 'l1' | 'l2' | 'l3'>({
      systemLayers: [{ id: 'l1' }, { id: 'l2' }, { id: 'l3' }],
      initial: [node('g', 'l1', undefined, 'group'), node('inner', 'l1', 'g', 'group'), node('c', 'l2', 'inner'), node('d', 'l1', 'inner')],
    });
    const layers = () => ['g', 'inner', 'c', 'd'].map((id) => sc.get(asNodeId(id))?.layer);
    return { sc, layers };
  }

  it('undoes a relayer of a mixed-layer subtree to each descendant\'s own layer, and redoes it', () => {
    const { sc, layers } = nested();
    const history = createHistory(sceneMutators(sc));
    history.apply(createSetLayerOp({ id: 'g', from: 'l1', to: 'l3' }));
    expect(layers()).toEqual(['l3', 'l3', 'l3', 'l3']);
    history.undo();
    expect(layers()).toEqual(['l1', 'l1', 'l2', 'l1']);
    history.redo();
    expect(layers()).toEqual(['l3', 'l3', 'l3', 'l3']);
  });

  it('restores the descendants\' layers from a rebuilt op', () => {
    const { sc, layers } = nested();
    const op = createSetLayerOp({ id: 'g', from: 'l1', to: 'l3' });
    op.apply(sceneMutators(sc));
    const rebuilt = defaultOpRegistry.rebuild(op.name!, JSON.parse(JSON.stringify(op.args)))!;
    rebuilt.invert().apply(sceneMutators(sc));
    expect(layers()).toEqual(['l1', 'l1', 'l2', 'l1']);
  });

  it('replays a coalesced return to the original root layer across rebuilt ops', () => {
    const { sc, layers } = nested();
    const adapter = sceneMutators(sc);
    const rebuild = (op: ReturnType<typeof createSetLayerOp>) =>
      defaultOpRegistry.rebuild(op.name!, JSON.parse(JSON.stringify(op.args)))!;
    const history = createHistory(adapter, { coalesceWindowMs: 100, now: () => 0 });
    const up = createSetLayerOp({ id: 'g', from: 'l1', to: 'l3' });
    const down = createSetLayerOp({ id: 'g', from: 'l3', to: 'l1' });
    history.apply(up);
    history.apply(down);
    expect(history.undoDepth()).toBe(1);
    history.undo();
    expect(layers()).toEqual(['l1', 'l1', 'l2', 'l1']);
    history.redo();
    expect(layers()).toEqual(['l1', 'l1', 'l1', 'l1']);
    rebuild(up).invert().apply(adapter);
    expect(layers()).toEqual(['l1', 'l1', 'l2', 'l1']);
    rebuild(down).apply(adapter);
    expect(layers()).toEqual(['l1', 'l1', 'l1', 'l1']);
  });

  it('skips restoring a descendant that moved out of the relayered subtree', () => {
    const { sc, layers } = nested();
    const history = createHistory(sceneMutators(sc));
    history.apply(createSetLayerOp({ id: 'g', from: 'l1', to: 'l3' }));
    sc.untracked(() => sc.move(asNodeId('c'), null));
    history.undo();
    expect(layers()).toEqual(['l1', 'l1', 'l3', 'l1']);
    history.redo();
    expect(layers()).toEqual(['l3', 'l3', 'l3', 'l3']);
  });

  it('skips a recorded descendant that is gone by undo', () => {
    const { sc, layers } = nested();
    const history = createHistory(sceneMutators(sc));
    history.apply(createSetLayerOp({ id: 'g', from: 'l1', to: 'l3' }));
    sc.untracked(() => sc.remove(asNodeId('c')));
    history.undo();
    expect(layers()).toEqual(['l1', 'l1', undefined, 'l1']);
  });
});

it('reports only the refusal when a restore fails on a root that was already on its layer', () => {
  const nodes: Record<string, { layer: string; parent: string | null }> = {
    g: { layer: 'high', parent: null }, c: { layer: 'high', parent: 'g' },
  };
  const calls: string[][] = [];
  const adapter = {
    getNode: (id: string) => nodes[id],
    getChildren: (id: string | null) => Object.keys(nodes).filter((k) => nodes[k]!.parent === id),
    setLayer(id: string, layer: string) {
      calls.push([id, layer]);
      if (id === 'c') throw new Error('c is locked');
      nodes[id]!.layer = layer;
    },
  };
  const op = createSetLayerOp({ id: 'g', from: 'low', to: 'high', restore: [{ id: 'c', layer: 'mid' }] });
  expect(() => op.apply(adapter)).toThrow('c is locked');
  expect(calls).toEqual([['g', 'high'], ['c', 'mid']]);
});
