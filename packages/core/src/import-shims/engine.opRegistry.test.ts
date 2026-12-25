/**
 * The kit's op factories reach a host that imports only the engine entry. Nothing here may import
 * `core/ops` or the barrel: either would load the op modules and hide a factory the entry misses.
 */
import { describe, expect, it } from 'vitest';
import { asNodeId, createOpRegistry, createScene, defaultOpRegistry, loadScene, sceneMutators } from './engine';
import type { LayoutStrategy, RectPose } from './engine';

const KIT_NAMES = [
  'insert', 'delete', 'transform', 'setSelection', 'setData', 'setText', 'setPath', 'setLayer', 'setLayout',
  'setDependsOn', 'setHidden', 'setLocked', 'reparent', 'reorder', 'moveToIndex', 'setChildOrder', 'arrange',
];

describe('the kit op factories through the engine entry', () => {
  it('holds every kit factory in the default registry', () => {
    for (const name of KIT_NAMES) expect(defaultOpRegistry.has(name), name).toBe(true);
  });

  it('resolves none of them in a registry made with no parent', () => {
    const own = createOpRegistry({ parent: null });
    for (const name of KIT_NAMES) expect(own.has(name), name).toBe(false);
  });

  it('undoes and redoes a restored setLayout op naming its layout by key', () => {
    const C = asNodeId('C');
    const CONTAINER: RectPose = { x: 100, y: 100, width: 50, height: 200 };
    const LOOSE: RectPose = { x: 0, y: 0, width: 5, height: 5 };
    const stack: LayoutStrategy<RectPose> = {
      snap: { pickTarget: () => null },
      childPoses: (container, children) => new Map(children.map((c, i) => [c.id, {
        x: container.bounds.x, y: container.bounds.y + i * 10, width: container.bounds.width, height: 10,
      }])),
      getDropTargets: () => [], reflowPoses: () => new Map(), commitDrop: () => [],
    };
    const registry = { layout: { stack } };
    const scene = createScene<null, 'l', RectPose>({
      systemLayers: [{ id: 'l' }],
      registry,
      initial: [{ id: C, kind: 'group', layer: 'l', pose: CONTAINER, data: null }],
    });
    scene.add({ id: asNodeId('b'), kind: 'mark', layer: 'l', pose: LOOSE, data: null, parent: C });
    const op = defaultOpRegistry.rebuild('setLayout', { id: 'C', from: null, to: 'stack' });
    expect(op).not.toBeNull();
    op!.apply(sceneMutators(scene));
    scene.history.recordEntry([op!], 'Lay out');
    const saved = JSON.parse(JSON.stringify({ doc: scene.toJSON(), history: scene.serializeHistory() }));

    const back = loadScene<null, 'l', RectPose>(saved.doc, { registry });
    back.setHistoryAdapter(() => sceneMutators(back));
    back.restoreHistory(saved.history);
    expect(back.layoutOf(C)).toBe(stack);
    back.undo();
    expect(back.layoutOf(C)).toBeNull();
    back.redo();
    expect(back.layoutOf(C)).toBe(stack);
    // Laid out again: the stack's 50 × 10 slot, not the 5 × 5 it was added at.
    expect(back.get(asNodeId('b'))!.pose).toMatchObject({ width: 50, height: 10 });
  });
});
