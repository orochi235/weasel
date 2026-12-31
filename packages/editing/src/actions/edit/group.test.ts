/**
 * Tests for groupAction / ungroupAction descriptors and groupAction behavior.
 */
import { describe, it, expect, vi } from 'vitest';
import { stubDepsForTests as stubDeps, circleForTests as circle, CIRCLE_POSE_DESCRIPTORForTests as CIRCLE_POSE_DESCRIPTOR, type CirclePoseForTests as CirclePose } from '@weasel-js/core/test-seams';
import { groupAction, ungroupAction } from './group';
import { IDENTITY_POSE_COMPOSITION, createScene, UNION_OF_CHILDREN } from '@weasel-js/core/engine';
import { unionOfChildrenVia } from '@weasel-js/core';
import type { Op } from '@weasel-js/history';
import type { ImmediateInvoker, NodeId } from '@weasel-js/routing';
import { BETWEEN_GESTURES } from '@weasel-js/routing';

describe('groupAction (descriptor)', () => {
  it('id="group", label="Group"', () => {
    expect(groupAction.id).toBe('group');
    expect(groupAction.label).toBe('Group');
  });

  it('defaultBinding = { kind: "key", key: "g", mods: { mod: true } }', () => {
    expect(groupAction.defaultBinding).toEqual([{ spec: { kind: 'key', key: 'g', mods: { mod: true }, phase: BETWEEN_GESTURES }, opts: { id: 'group.key' } }]);
  });

  it('invoker.timing = "immediate"', () => {
    expect(groupAction.invoker?.timing).toBe('immediate');
  });
});

describe('ungroupAction (descriptor)', () => {
  it('id="ungroup", label="Ungroup"', () => {
    expect(ungroupAction.id).toBe('ungroup');
    expect(ungroupAction.label).toBe('Ungroup');
  });

  it('defaultBinding = { kind: "key", key: "g", mods: { mod: true, shift: true } }', () => {
    expect(ungroupAction.defaultBinding).toEqual([{ spec: { kind: 'key', key: 'g', mods: { mod: true, shift: true }, phase: BETWEEN_GESTURES }, opts: { id: 'ungroup.key' } }]);
  });

  it('invoker.timing = "immediate"', () => {
    expect(ungroupAction.invoker?.timing).toBe('immediate');
  });
});

// ---------------------------------------------------------------------------
// Behavior tests
// ---------------------------------------------------------------------------

type Layer = 'main';
interface Data { label?: string }

function makeScene() {
  return createScene<Data, Layer>({ systemLayers: [{ id: 'main' }] });
}

/** Minimal selection stub backed by a mutable id list. */
function makeSelection(ids: NodeId[]) {
  let current = [...ids];
  return {
    get: () => [...current],
    set: (next: NodeId[]) => { current = [...next]; },
    current,
  };
}

describe('groupAction.run', () => {
  it('wraps a same-layer 2-node selection in a container holding both ids in order, with the union AABB pose', () => {
    const scene = makeScene();
    const a = scene.add({ kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 10, height: 10 }, data: {} });
    const b = scene.add({ kind: 'mark', layer: 'main', pose: { x: 20, y: 30, width: 10, height: 10 }, data: {} });
    const selection = makeSelection([a, b]);

    (groupAction.invoker as ImmediateInvoker).run({ scene, operands: selection } as never, undefined as never);

    const sel = selection.get();
    expect(sel).toHaveLength(1);
    const containerId = sel[0]!;
    const container = scene.get(containerId)!;
    expect(container.kind).toBe('group');
    expect(scene.childrenOf(containerId)).toEqual([a, b]);
    expect(container.pose).toEqual({ x: 0, y: 0, width: 30, height: 40 });
  });

  it('re-expresses each member in the container\'s frame, so nothing moves on screen', () => {
    const scene = makeScene();
    const a = scene.add({ kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 10, height: 10 }, data: {} });
    const b = scene.add({ kind: 'mark', layer: 'main', pose: { x: 20, y: 30, width: 10, height: 10 }, data: {} });
    const selection = makeSelection([a, b]);

    (groupAction.invoker as ImmediateInvoker).run({ scene, operands: selection } as never, undefined as never);

    expect(scene.get(a)!.pose).toEqual({ x: 0, y: 0, width: 10, height: 10 });
    expect(scene.get(b)!.pose).toEqual({ x: 20, y: 30, width: 10, height: 10 });
  });

  it('no-ops on an empty selection (no nodes added)', () => {
    const scene = makeScene();
    scene.add({ kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 10, height: 10 }, data: {} });
    const before = scene.nodes.size;
    const selection = makeSelection([]);

    (groupAction.invoker as ImmediateInvoker).run({ scene, operands: selection } as never, undefined as never);

    expect(scene.nodes.size).toBe(before);
    expect(selection.get()).toEqual([]);
  });

  it('produces exactly one undo entry (single batch) without applyOps', () => {
    const scene = makeScene();
    const a = scene.add({ kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 10, height: 10 }, data: {} });
    const b = scene.add({ kind: 'mark', layer: 'main', pose: { x: 20, y: 30, width: 10, height: 10 }, data: {} });
    const selection = makeSelection([a, b]);

    (groupAction.invoker as ImmediateInvoker).run({ scene, operands: selection } as never, undefined as never);

    const containerId = selection.get()[0]!;
    expect(scene.get(containerId)!.kind).toBe('group');

    // One undo collapses the whole group operation (container removed, children
    // reparented back to root).
    scene.undo();
    expect(scene.get(containerId)).toBeUndefined();
    expect(scene.get(a)!.parent).toBe(null);
    expect(scene.get(b)!.parent).toBe(null);
  });
});

describe('groupAction.run — applyOps routing', () => {
  it('routes commit through the consumer applyOps hook once with insert + reparent ops + "Group" label, and still sets selection', () => {
    const scene = makeScene();
    const a = scene.add({ kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 10, height: 10 }, data: {} });
    const b = scene.add({ kind: 'mark', layer: 'main', pose: { x: 20, y: 30, width: 10, height: 10 }, data: {} });
    const selection = makeSelection([a, b]);
    const applyOps = vi.fn<(ops: Op[], label: string) => void>();

    (groupAction.invoker as ImmediateInvoker).run({ scene, operands: selection, applyOps } as never, undefined as never);

    // applyOps owns the commit — exactly one call with the right label.
    expect(applyOps).toHaveBeenCalledOnce();
    const [ops, label] = applyOps.mock.calls[0]!;
    expect(label).toBe('Group');

    // First op inserts the fresh container (kind=container, layer=main, union
    // AABB pose, parent=null since the two members share the root).
    expect(ops[0]!.name).toBe('insert');
    const containerNode = (ops[0]!.args as {
      node: { id: string; kind: string; layer: string; pose: unknown; parent: NodeId | null };
    }).node;
    expect(containerNode.id).toBeTruthy();
    expect(containerNode.kind).toBe('group');
    expect(containerNode.layer).toBe('main');
    expect(containerNode.parent).toBe(null);
    expect(containerNode.pose).toEqual({ x: 0, y: 0, width: 30, height: 40 });

    // Then each selected id, in order, reparents under the new container and
    // takes its pose in that container's frame.
    expect(ops.map((op) => op.name)).toEqual(['insert', 'reparent', 'transform', 'reparent', 'transform', 'setSelection']);
    const r1 = ops[1]!.args as { id: string; fromParentId: NodeId | null; toParentId: NodeId | null };
    const r2 = ops[3]!.args as { id: string; fromParentId: NodeId | null; toParentId: NodeId | null };
    expect(r1.id).toBe(a);
    expect(r1.fromParentId).toBe(null);
    expect(r1.toParentId).toBe(containerNode.id);
    expect(r2.id).toBe(b);
    expect(r2.fromParentId).toBe(null);
    expect(r2.toParentId).toBe(containerNode.id);

    // The same batch selects the new container, so undo restores the members.
    expect((ops.at(-1)!.args as { to: readonly string[] }).to).toEqual([containerNode.id]);

    // The scene's own fallback path is untouched — applyOps owns the commit.
    expect(scene.get(a as NodeId)!.parent).toBe(null);
  });

  it('does not call applyOps on an empty selection', () => {
    const scene = makeScene();
    scene.add({ kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 10, height: 10 }, data: {} });
    const selection = makeSelection([]);
    const applyOps = vi.fn<(ops: Op[], label: string) => void>();

    (groupAction.invoker as ImmediateInvoker).run({ scene, operands: selection, applyOps } as never, undefined as never);

    expect(applyOps).not.toHaveBeenCalled();
  });
});

describe('ungroupAction.run', () => {
  it('dissolves a container, reparenting its children to the container parent and selecting them', () => {
    const scene = makeScene();
    const a = scene.add({ kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 10, height: 10 }, data: {} });
    const b = scene.add({ kind: 'mark', layer: 'main', pose: { x: 20, y: 30, width: 10, height: 10 }, data: {} });
    const selection = makeSelection([a, b]);

    // First group the two nodes, then ungroup the resulting container.
    (groupAction.invoker as ImmediateInvoker).run({ scene, operands: selection } as never, undefined as never);
    const containerId = selection.get()[0]!;
    selection.set([containerId]);

    (ungroupAction.invoker as ImmediateInvoker).run({ scene, operands: selection } as never, undefined as never);

    expect(scene.get(containerId)).toBeUndefined();
    expect(scene.get(a)!.parent).toBe(null);
    expect(scene.get(b)!.parent).toBe(null);
    expect(selection.get()).toEqual([a, b]);
  });

  it('no-ops on a selected leaf (non-container)', () => {
    const scene = makeScene();
    const a = scene.add({ kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 10, height: 10 }, data: {} });
    const selection = makeSelection([a]);

    (ungroupAction.invoker as ImmediateInvoker).run({ scene, operands: selection } as never, undefined as never);

    expect(scene.get(a)).toBeDefined();
    expect(scene.get(a)!.kind).toBe('mark');
  });

  it('reparents a nested container and leaf up to the dissolved container parent', () => {
    const scene = makeScene();
    // Build container A holding leaf `a` and a nested container B (holding leaf `b`).
    const a = scene.add({ kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 10, height: 10 }, data: {} });
    const b = scene.add({ kind: 'mark', layer: 'main', pose: { x: 20, y: 30, width: 10, height: 10 }, data: {} });

    // Group b into container B, then group a + B into container A.
    let selection = makeSelection([b]);
    (groupAction.invoker as ImmediateInvoker).run({ scene, operands: selection } as never, undefined as never);
    const containerB = selection.get()[0]!;

    selection = makeSelection([a, containerB]);
    (groupAction.invoker as ImmediateInvoker).run({ scene, operands: selection } as never, undefined as never);
    const containerA = selection.get()[0]!;

    selection.set([containerA]);
    (ungroupAction.invoker as ImmediateInvoker).run({ scene, operands: selection } as never, undefined as never);

    expect(scene.get(containerA)).toBeUndefined();
    // a and B both float up to A's parent (root).
    expect(scene.get(a)!.parent).toBe(null);
    expect(scene.get(containerB)!.parent).toBe(null);
    // B itself is untouched: still a container still holding b.
    expect(scene.get(containerB)!.kind).toBe('group');
    expect(scene.childrenOf(containerB)).toEqual([b]);
    expect(selection.get()).toEqual([a, containerB]);
  });
});

describe('groupAction.run — undo restores paint order', () => {
  it('returns a grouped node to its original root slot, not the end', () => {
    const scene = makeScene();
    const pose = { x: 0, y: 0, width: 10, height: 10 };
    const a = scene.add({ kind: 'mark', layer: 'main', pose, data: {} });
    const b = scene.add({ kind: 'mark', layer: 'main', pose, data: {} });
    const c = scene.add({ kind: 'mark', layer: 'main', pose, data: {} });
    const selection = makeSelection([b]);

    (groupAction.invoker as ImmediateInvoker).run({ scene, operands: selection } as never, undefined as never);
    scene.undo();

    expect([...scene.roots]).toEqual([a, b, c]);
  });

  it('returns a node grouped out of a container to its original child slot', () => {
    const scene = makeScene();
    const pose = { x: 0, y: 0, width: 10, height: 10 };
    const box = scene.add({ kind: 'group', layer: 'main', pose, data: {} });
    const a = scene.add({ kind: 'mark', layer: 'main', pose, data: {}, parent: box });
    const b = scene.add({ kind: 'mark', layer: 'main', pose, data: {}, parent: box });
    const c = scene.add({ kind: 'mark', layer: 'main', pose, data: {}, parent: box });
    const selection = makeSelection([b]);

    (groupAction.invoker as ImmediateInvoker).run({ scene, operands: selection } as never, undefined as never);
    scene.undo();

    expect([...scene.childrenOf(box)]).toEqual([a, b, c]);
  });
});

describe('groupAction.run — undo restores document order for a multi-node group', () => {
  function fiveRoots() {
    const scene = makeScene();
    const pose = { x: 0, y: 0, width: 10, height: 10 };
    const mk = () => scene.add({ kind: 'mark', layer: 'main', pose, data: {} });
    const [a, b, c, d, e] = [mk(), mk(), mk(), mk(), mk()];
    return { scene, a: a!, b: b!, c: c!, d: d!, e: e! };
  }

  it('returns a contiguous run to its original root slots', () => {
    const { scene, a, b, c, d, e } = fiveRoots();
    const selection = makeSelection([b, c, d]);

    (groupAction.invoker as ImmediateInvoker).run({ scene, operands: selection } as never, undefined as never);
    scene.undo();

    expect([...scene.roots]).toEqual([a, b, c, d, e]);
  });

  it('returns a scattered set to its original root slots', () => {
    const { scene, a, b, c, d, e } = fiveRoots();
    const selection = makeSelection([b, d]);

    (groupAction.invoker as ImmediateInvoker).run({ scene, operands: selection } as never, undefined as never);
    scene.undo();

    expect([...scene.roots]).toEqual([a, b, c, d, e]);
  });

  it('puts the group in its frontmost member\'s slot, under what stacked above every member', () => {
    const { scene, a, b, c, d, e } = fiveRoots();
    const selection = makeSelection([b, d]);

    (groupAction.invoker as ImmediateInvoker).run({ scene, operands: selection } as never, undefined as never);
    const containerId = selection.get()[0]!;

    expect([...scene.roots]).toEqual([a, c, containerId, e]);
  });

  it('keeps the members\' stacking inside the group, whatever order they were selected in', () => {
    const { scene, b, c, d } = fiveRoots();
    const selection = makeSelection([d, b, c]);

    (groupAction.invoker as ImmediateInvoker).run({ scene, operands: selection } as never, undefined as never);

    expect([...scene.childrenOf(selection.get()[0]!)]).toEqual([b, c, d]);
  });

  it('redo re-groups, and a second undo restores order again', () => {
    const { scene, a, b, c, d, e } = fiveRoots();
    const selection = makeSelection([b, c, d]);

    (groupAction.invoker as ImmediateInvoker).run({ scene, operands: selection } as never, undefined as never);
    const containerId = selection.get()[0]!;
    scene.undo();
    scene.redo();

    expect([...scene.roots]).toEqual([a, containerId, e]);
    expect([...scene.childrenOf(containerId)]).toEqual([b, c, d]);

    scene.undo();

    expect([...scene.roots]).toEqual([a, b, c, d, e]);
  });
});

describe('groupAction — non-rect poses', () => {
  it('groups circles into a circle-posed container that survives toJSON', () => {
    const union = unionOfChildrenVia(CIRCLE_POSE_DESCRIPTOR);
    const scene = createScene<object, 'main', CirclePose>({ composition: IDENTITY_POSE_COMPOSITION,
      systemLayers: [{ id: 'main' }],
      registry: { derivePose: { [UNION_OF_CHILDREN]: union } },
    });
    const a = scene.add({ kind: 'mark', layer: 'main', pose: circle(0, 0, 10), data: {} });
    const b = scene.add({ kind: 'mark', layer: 'main', pose: circle(40, 0, 10), data: {} });
    const selection = makeSelection([a, b]);
    (groupAction.invoker as ImmediateInvoker).run(
      { scene, operands: selection, poseDescriptor: CIRCLE_POSE_DESCRIPTOR } as never,
      undefined as never,
    );
    const g = selection.get()[0]!;
    expect(scene.get(g)!.pose).toEqual(circle(20, 0, 10));
    expect(() => scene.toJSON()).not.toThrow();
  });
});

describe('ungroupAction enabled', () => {
  it('needs a container in the selection', () => {
    const scene = makeScene();
    const leaf = scene.add({ kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 1, height: 1 }, data: {} });
    const box = scene.add({ kind: 'group', layer: 'main', pose: { x: 0, y: 0, width: 1, height: 1 }, data: {} });
    expect(ungroupAction.enabled?.(stubDeps({ scene, operands: makeSelection([leaf]) }))).toBe('not-applicable');
    expect(ungroupAction.enabled?.(stubDeps({ scene, operands: makeSelection([leaf, box]) }))).toBe(true);
  });
});

describe('groupAction — per-node descriptors', () => {
  it("sizes the container to each member's own descriptor", () => {
    type Box = { x: number; y: number; width: number; height: number };
    const rect = {
      getBounds: (p: Box) => p,
      remapBounds: (p: Box) => p,
      fromBounds: (b: Box) => ({ ...b }),
    };
    // A ball draws the circle its box circumscribes.
    const ball = {
      ...rect,
      getBounds: (p: Box) => {
        const r = Math.max(p.width, p.height) / 2;
        return { x: p.x + p.width / 2 - r, y: p.y + p.height / 2 - r, width: 2 * r, height: 2 * r };
      },
    };
    const poseDescriptor = { ...rect, forNode: (node: { data: unknown }) => ((node.data as Data).label === 'ball' ? ball : undefined) };
    const scene = makeScene();
    const a = scene.add({ kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 40, height: 10 }, data: { label: 'ball' } });
    const b = scene.add({ kind: 'mark', layer: 'main', pose: { x: 50, y: 0, width: 10, height: 10 }, data: {} });
    const selection = makeSelection([a, b]);
    (groupAction.invoker as ImmediateInvoker).run({ scene, operands: selection, poseDescriptor } as never, undefined as never);
    expect(scene.get(selection.get()[0]!)!.pose).toEqual({ x: 0, y: -15, width: 60, height: 40 });
  });
});
