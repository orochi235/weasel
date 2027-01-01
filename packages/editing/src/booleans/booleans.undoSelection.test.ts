/**
 * Regression: undoing a boolean op must restore the selection that produced
 * it. Mirrors WeaselDraw's wiring — a scene-backed `BooleansAdapter` whose
 * `applyOps` commits through the scene — because the loss happens in the
 * commit path, not in `applyBooleanOp`.
 */
import { describe, it, expect } from 'vitest';
import { createScene, asNodeId, defaultCommitAdapter } from '@weasel-js/core/engine';
import { boundsOfPath, type Path, pathInWorld } from '@weasel-js/geom';
import { applyBooleanOp, type BooleansAdapter } from './booleans';
import { commitBooleanPieces, resolveBooleanOperands, type BooleanOperands } from './custom';

interface Data { path?: Path; fill?: string }
type Layer = 'default';
type Pose = { x: number; y: number; width: number; height: number };

/** `commit: 'batch'` is what WeaselDraw shipped — ops re-applied inside
 *  `scene.batch`, so only the scene's own mutations reach the entry.
 *  `commit: 'applyBatch'` hands the batch to the scene, ops and all. */
function setup(commit: 'batch' | 'applyBatch') {
  const scene = createScene<Data, Layer, Pose>({ systemLayers: [{ id: 'default' }] });
  let nextId = 0;

  const adapter: BooleansAdapter = {
    getSelection: () => [...scene.getSelection()],
    setSelection: (ids) => { scene.setSelection(ids); },
    getWorldPath: (id) => {
      const node = scene.get(asNodeId(id));
      if (!node || node.kind !== 'mark' || !node.data.path) return undefined;
      return pathInWorld(node.data.path, node.pose);
    },
    compareZ: (a, b) => {
      const order = [...scene.renderOrder()];
      return order.indexOf(asNodeId(a)) - order.indexOf(asNodeId(b));
    },
    createPathNode: (path) => {
      const b = boundsOfPath(path);
      return {
        id: `b-${nextId++}`,
        kind: 'mark',
        layer: 'default',
        pose: { x: b.x, y: b.y, width: b.width, height: b.height },
        data: { path, fill: '#888' },
        parent: null,
      } as { id: string };
    },
    getNode: (id) => scene.get(asNodeId(id)) ?? undefined,
    getParent: (id) => scene.get(asNodeId(id))?.parent ?? null,
    getChildren: defaultCommitAdapter(scene).getChildren,
    setChildOrder: defaultCommitAdapter(scene).setChildOrder,
    insertNode: (node, index?: number) => {
      const n = node as { id: string; kind: 'mark'; layer: Layer; pose: Pose; data: Data };
      scene.add({
        id: asNodeId(n.id),
        kind: n.kind,
        layer: n.layer,
        pose: n.pose,
        data: n.data,
        ...(index !== undefined ? { index } : {}),
      });
    },
    removeNode: (id) => { scene.remove(asNodeId(id)); },
    applyOps: (ops, label) => {
      if (commit === 'applyBatch') {
        scene.applyBatch(ops, label ?? 'Booleans', { ...defaultCommitAdapter(scene), ...adapter });
        return;
      }
      scene.batch(label ?? 'Booleans', () => {
        for (const op of ops) op.apply(adapter);
      });
    },
  };

  return {
    scene,
    adapter,
    sel: () => [...scene.getSelection()],
    select: (ids: string[]) => { scene.setSelection(ids.map(asNodeId)); },
  };
}

describe.each(['batch', 'applyBatch'] as const)('undo over a boolean op (%s commit)', (commit) => {
  it('restores the operand nodes', () => {
    const { scene, adapter, select } = setup(commit);
    scene.add({ id: asNodeId('a'), kind: 'mark', layer: 'default', pose: { x: 0, y: 0, width: 60, height: 60 }, data: { path: { kind: 'rect', x: 0, y: 0, width: 60, height: 60 } as Path } });
    scene.add({ id: asNodeId('b'), kind: 'mark', layer: 'default', pose: { x: 40, y: 40, width: 60, height: 60 }, data: { path: { kind: 'rect', x: 0, y: 0, width: 60, height: 60 } as Path } });
    select(['a', 'b']);

    expect(applyBooleanOp(adapter, 'union').kind).toBe('applied');
    expect(scene.get(asNodeId('a'))).toBeUndefined();

    scene.undo();
    expect(scene.get(asNodeId('a'))).toBeDefined();
    expect(scene.get(asNodeId('b'))).toBeDefined();
  });

  it('keeps the result below an untouched sibling when deletion cascades', () => {
    const { scene, adapter, select } = setup(commit);
    const pose = { x: 0, y: 0, width: 10, height: 10 };
    const data = { path: { kind: 'rect', ...pose } as Path };
    const a = asNodeId('a');
    scene.add({ id: a, kind: 'mark', layer: 'default', pose, data });
    scene.add({ id: asNodeId('dependent'), kind: 'mark', layer: 'default', pose, data, dependsOn: [a], index: 0 });
    scene.add({ id: asNodeId('b'), kind: 'mark', layer: 'default', pose, data });
    scene.add({ id: asNodeId('untouched'), kind: 'mark', layer: 'default', pose, data });
    const order = () => adapter.getChildren(null);
    expect(order()).toEqual(['dependent', 'a', 'b', 'untouched']);
    select(['a', 'b']);
    expect(applyBooleanOp(adapter, 'union').kind).toBe('applied');
    expect(order()).toEqual(['b-0', 'untouched']);
    scene.undo();
    expect(order()).toEqual(['dependent', 'a', 'b', 'untouched']);
    scene.redo();
    expect(order()).toEqual(['b-0', 'untouched']);
  });

  it('restores the selection that produced it', () => {
    const { scene, adapter, sel, select } = setup(commit);
    scene.add({ id: asNodeId('a'), kind: 'mark', layer: 'default', pose: { x: 0, y: 0, width: 60, height: 60 }, data: { path: { kind: 'rect', x: 0, y: 0, width: 60, height: 60 } as Path } });
    scene.add({ id: asNodeId('b'), kind: 'mark', layer: 'default', pose: { x: 40, y: 40, width: 60, height: 60 }, data: { path: { kind: 'rect', x: 0, y: 0, width: 60, height: 60 } as Path } });
    select(['a', 'b']);

    applyBooleanOp(adapter, 'union');
    expect(sel()).toHaveLength(1);

    scene.undo();
    expect(sel()).toEqual([asNodeId('a'), asNodeId('b')]);
  });
});

describe('a custom Boolean commit over saved operands', () => {
  const box = (scene: ReturnType<typeof setup>['scene'], id: string, x: number) =>
    scene.add({ id: asNodeId(id), kind: 'mark', layer: 'default', pose: { x, y: 0, width: 60, height: 60 }, data: { path: { kind: 'rect', x: 0, y: 0, width: 60, height: 60 } as Path } });
  const saved = (h: ReturnType<typeof setup>): BooleanOperands => {
    box(h.scene, 'a', 0);
    box(h.scene, 'b', 40);
    box(h.scene, 'c', 200);
    h.select(['a', 'b']);
    const operands = resolveBooleanOperands(h.adapter);
    if ('kind' in operands) throw new Error(operands.kind);
    return operands;
  };
  const piece = (operands: BooleanOperands) => [{ path: operands.sources[0]!.path, sourceId: operands.sources[0]!.id, producedBy: 'union' as const }];

  it('records the selection at the commit for undo, not the one the operands were read from', () => {
    const h = setup('applyBatch');
    const operands = saved(h);
    h.select(['c']);
    expect(commitBooleanPieces(h.adapter, operands, piece(operands), 'Cut').kind).toBe('applied');
    h.scene.undo();
    expect(h.sel()).toEqual([asNodeId('c')]);
  });

  it('changes nothing when a source moved or was deleted since the operands were read', () => {
    for (const edit of ['move', 'delete'] as const) {
      const h = setup('applyBatch');
      const operands = saved(h);
      if (edit === 'move') h.scene.setPose(asNodeId('b'), { x: 50, y: 0, width: 60, height: 60 });
      else h.scene.remove(asNodeId('b'));
      expect(commitBooleanPieces(h.adapter, operands, piece(operands), 'Cut')).toEqual({ kind: 'noop', reason: 'operands-changed' });
      expect(h.scene.get(asNodeId('a'))).toBeDefined();
    }
  });

  it('rejects a piece naming a node outside the operands', () => {
    const h = setup('applyBatch');
    const operands = saved(h);
    const valid = piece(operands);
    expect(commitBooleanPieces(h.adapter, operands, [
      ...valid, { ...valid[0]!, sourceId: asNodeId('c') },
    ], 'Cut')).toEqual({ kind: 'noop', reason: 'operands-changed' });
    expect(h.scene.get(asNodeId('a'))).toBeDefined();
  });

  it('still commits after an edit that leaves the geometry and paint alone', () => {
    const h = setup('applyBatch');
    const operands = saved(h);
    h.scene.update(asNodeId('b'), { data: { path: { kind: 'rect', x: 0, y: 0, width: 60, height: 60 } as Path, fill: '#888' } });
    expect(commitBooleanPieces(h.adapter, operands, piece(operands), 'Cut').kind).toBe('applied');
  });
});
