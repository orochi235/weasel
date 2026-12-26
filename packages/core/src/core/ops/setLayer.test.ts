import { describe, expect, it, vi } from 'vitest';
import { createSetLayerOp } from './setLayer';
import { defaultOpRegistry } from './registry';
import { createHistory } from './createHistory';
import { createScene } from 'core/scene/scene';
import { sceneMutators } from 'core/scene/sceneMutators';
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
    const layers = () => ['g', 'inner', 'c', 'd'].map((id) => sc.get(asNodeId(id))!.layer);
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

  it('skips a recorded descendant that is gone by undo', () => {
    const { sc, layers } = nested();
    const history = createHistory(sceneMutators(sc));
    history.apply(createSetLayerOp({ id: 'g', from: 'l1', to: 'l3' }));
    sc.untracked(() => sc.remove(asNodeId('c')));
    history.undo();
    expect(layers().filter((_, i) => i !== 2)).toEqual(['l1', 'l1', 'l1']);
  });
});
