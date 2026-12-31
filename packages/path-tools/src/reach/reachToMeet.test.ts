import { describe, expect, it, vi } from 'vitest';
import { pathFromD, pathToAnchors, type PolygonPath } from '@weasel-js/geom';
import { ActionDisabledReason, type ImmediateInvoker, type NodeId } from '@weasel-js/routing';
import { asNodeId } from '@weasel-js/core';
import type { Op } from '@weasel-js/history';
import { createEditAnchorsDepForTests as makeEditAnchorsDep } from '@weasel-js/core/test-seams';
import { reachToMeetAction } from './reachToMeet';

interface StubNode { id: NodeId; kind: 'mark'; layer: string; pose: unknown; data: unknown; parent: NodeId | null }

/** Nodes storing their polygon as the pose, back to front in the order given. */
function setup(paths: Record<string, string>, selected: string[] = [], extra: Record<string, unknown> = {}) {
  const nodes = new Map<string, StubNode>();
  for (const [id, d] of Object.entries(paths)) {
    nodes.set(id, { id: asNodeId(id), kind: 'mark', layer: 'main', pose: pathFromD(d), data: {}, parent: null });
  }
  const scene = {
    overrides: { read: () => undefined },
    get: (id: NodeId) => nodes.get(id),
    childrenOf: () => [],
    get roots() { return [...nodes.keys()].map(asNodeId); },
    renderOrderNodes: () => [...nodes.values()],
  };
  let current = selected;
  const selection = { get: () => current, set: vi.fn((next: string[]) => { current = next; }) };
  const batches: Array<{ ops: Op[]; label: string }> = [];
  const applyOps = vi.fn((ops: Op[], label: string) => { batches.push({ ops, label }); });
  const deps = { scene, operands: selection, applyOps, ...extra } as never;
  return { deps, batches, operands: selection, nodes };
}

/** `setup` in path edit on `editing`, with `selected` anchors selected; edits land on the node's pose. */
function inPathEdit(paths: Record<string, string>, editing: string, selected: number[]) {
  const edits: Array<{ path: PolygonPath; label: string }> = [];
  const holder: { nodes?: Map<string, StubNode> } = {};
  const editAnchors = makeEditAnchorsDep({
    editingId: editing,
    getEditablePath: (id) => holder.nodes!.get(id)?.pose as PolygonPath,
    applyEdit: (id, path, label) => {
      holder.nodes!.get(id)!.pose = path;
      edits.push({ path: path as PolygonPath, label });
    },
  });
  editAnchors.setSelectedAnchors(selected);
  const t = setup(paths, [editing], { editAnchors });
  holder.nodes = t.nodes;
  return { ...t, editAnchors, edits };
}

const poseOf = (op: Op) => Array.from(((op.args as { to: PolygonPath }).to).coords);
const run = (a: { invoker?: unknown }, deps: never, params?: Record<string, unknown>) =>
  (a.invoker as ImmediateInvoker).run(deps, params);

describe('reachToMeetAction', () => {
  it('asks the run its params make whether it would change anything', () => {
    // Shrunk by the scene-command property: the default ease meets a stroke here, and a tighter one does not.
    const { deps, batches } = setup({ dot: 'M0 0 L0 0', dot2: 'M0 0 L0 0', bend: 'M-1 0 C-0.75 -0.5 0 0 0 0 L0 19' }, ['bend']);
    const eased = { easeTurn: 0.2 };
    expect(reachToMeetAction.enabled!(deps, undefined, undefined, eased)).toBe(ActionDisabledReason.NotApplicable);
    run(reachToMeetAction, deps, eased);
    expect(batches).toHaveLength(0);
    expect(reachToMeetAction.enabled!(deps)).toBe(true);
    expect(reachToMeetAction.enabled!(deps, undefined, undefined, {})).toBe(true);
    run(reachToMeetAction, deps, {});
    expect(batches).toHaveLength(1);
  });

  it("carries a selected path's open ends to the strokes they point at", () => {
    const { deps, batches } = setup({ seg: 'M13 0 H17', w1: 'M10 -10 V10', w2: 'M20 -10 V10' }, ['seg']);
    expect(reachToMeetAction.enabled!(deps)).toBe(true);
    run(reachToMeetAction, deps);
    expect(batches[0].label).toBe('Reach');
    expect(poseOf(batches[0].ops[0])).toEqual([10, 0, 20, 0]);
  });

  it('in path edit, extends only the selected end', () => {
    const { deps, edits } = inPathEdit({ seg: 'M13 0 H17', w1: 'M10 -10 V10', w2: 'M20 -10 V10' }, 'seg', [1]);
    run(reachToMeetAction, deps);
    expect(edits.map((e) => e.label)).toEqual(['Reach']);
    expect(Array.from(edits[0].path.coords)).toEqual([13, 0, 20, 0]);
  });

  it('in path edit, keeps the selection on the end it carried on, past the anchors it added', () => {
    const paths = { arc: 'M0 0 A50 50 0 0 1 25 6.69872981', wall: 'M-200 120 H400' };
    const before = pathToAnchors(pathFromD(paths.arc)).anchors[0].length;
    const { deps, edits, editAnchors } = inPathEdit(paths, 'arc', [before - 1]);
    run(reachToMeetAction, deps);
    expect(edits).toHaveLength(1);
    const after = pathToAnchors(edits[0].path).anchors[0].length;
    expect(after).toBeGreaterThan(before);
    expect([...editAnchors.selectedAnchors]).toEqual([after - 1]);
  });

  it('given a click, extends only the end of the stroke nearest it', () => {
    const { deps, batches } = setup({ seg: 'M13 0 H17', w1: 'M10 -10 V10', w2: 'M20 -10 V10' });
    run(reachToMeetAction, deps, { press: { x: 14, y: 1 }, radiusPx: 3 });
    expect(poseOf(batches[0].ops[0])).toEqual([10, 0, 17, 0]);
    expect(reachToMeetAction.enabled!(deps, { x: 14, y: 1 })).toBe(true);
  });

  it('eases a curved end out of its bend by default, and runs it straight given that shape', () => {
    const paths = { arc: 'M0 0 A50 50 0 0 1 25 6.69872981', wall: 'M-200 120 H400' };
    const cmds = (op: Op) => Array.from(((op.args as { to: PolygonPath }).to).commands);
    const eased = setup(paths, ['arc']);
    run(reachToMeetAction, eased.deps);
    const straight = setup(paths, ['arc']);
    run(reachToMeetAction, straight.deps, { shape: 'straight' });
    const before = Array.from(pathFromD(paths.arc).commands).length;
    expect(cmds(straight.batches[0].ops[0])).toHaveLength(before + 1);
    expect(cmds(eased.batches[0].ops[0]).length).toBeGreaterThan(before + 1);
    expect(reachToMeetAction.params).toBeDefined();
  });

  it('outside path edit, carries per-anchor widths onto the anchors an end grows', () => {
    const paths = { arc: 'M0 0 A50 50 0 0 1 25 6.69872981', wall: 'M-200 120 H400' };
    const count = pathToAnchors(pathFromD(paths.arc)).anchors[0].length;
    const widths = Array.from({ length: count }, (_, i) => i + 1);
    const { deps, batches, nodes } = setup(paths, ['arc']);
    nodes.get('arc')!.data = { stroke: { paint: { color: '#000' }, width: 1, vertexWidths: widths } };
    run(reachToMeetAction, deps);
    const setData = batches[0].ops[1];
    const after = pathToAnchors((batches[0].ops[0].args as { to: PolygonPath }).to).anchors[0].length;
    expect(after).toBeGreaterThan(count);
    const carried = ((setData?.args as { to: { stroke: { vertexWidths?: unknown[] } } })?.to.stroke.vertexWidths) ?? [];
    expect(carried).toHaveLength(after);
    expect(carried.slice(0, count)).toEqual(widths);
  });

  it('is unavailable when no end meets anything', () => {
    const { deps } = setup({ seg: 'M13 0 H17', far: 'M0 40 H40' }, ['seg']);
    expect(reachToMeetAction.enabled!(deps)).toBe(ActionDisabledReason.NotApplicable);
  });

  it('given a click, passes over a locked or hidden stroke, and runs on past a hidden one', () => {
    const { deps, batches } = setup({ seg: 'M13 0 H17', w1: 'M10 -10 V10', w2: 'M20 -10 V10', top: 'M13 1 H17' });
    const scene = (deps as { scene: Record<string, unknown> }).scene;
    scene.isLocked = (id: string) => id === 'top';
    scene.isHidden = (id: string) => id === 'w2';
    run(reachToMeetAction, deps, { press: { x: 14, y: 0 }, radiusPx: 3 });
    expect((batches[0].ops[0].args as { id: string }).id).toBe('seg');
    expect(poseOf(batches[0].ops[0])).toEqual([10, 0, 17, 0]);
  });

  describe('given a click on a compound stroke, takes the nearest end of the contours within reach', () => {
    const subOf = (op: Op, sub: number) =>
      pathToAnchors((op.args as { to: PolygonPath }).to).anchors[sub].map((a) => [a.x, a.y]);
    const walls = { w1: 'M0 -10 V10', w2: 'M30 -10 V10' };

    it('leaves an end alone on a contour out of reach, though it lies nearer', () => {
      const { deps, batches } = setup({ ...walls, comp: 'M8 0 H25 M15 3 V40' });
      run(reachToMeetAction, deps, { press: { x: 15, y: 0 }, radiusPx: 1 });
      const [[x0, y0], end] = subOf(batches[0].ops[0], 0);
      expect(x0).toBeCloseTo(0, 9);
      expect(y0).toBeCloseTo(0, 9);
      expect(end).toEqual([25, 0]);
      expect(subOf(batches[0].ops[0], 1)).toEqual([[15, 3], [15, 40]]);
    });

    it('looks past a nearer closed contour to an open one in reach', () => {
      const { deps, batches } = setup({ ...walls, comp: 'M0 1 H30 V20 H0 Z M8 -3 H25' });
      run(reachToMeetAction, deps, { press: { x: 15, y: 0 } });
      expect(batches).toHaveLength(1);
      const [[x0, y0], end] = subOf(batches[0].ops[0], 1);
      expect(x0).toBeCloseTo(0, 9);
      expect(y0).toBeCloseTo(-3, 9);
      expect(end).toEqual([25, -3]);
    });

    it('takes the nearer end of another contour in reach over a far end of the nearest', () => {
      const { deps, batches } = setup({ wall: 'M-100 -10 H100', comp: 'M-50 0 H50 M0 2 V30' });
      run(reachToMeetAction, deps, { press: { x: 0, y: 0 } });
      expect(batches).toHaveLength(1);
      expect(subOf(batches[0].ops[0], 0)).toEqual([[-50, 0], [50, 0]]);
      const [start] = subOf(batches[0].ops[0], 1);
      expect(start[0]).toBe(0);
      expect(start[1]).toBeLessThan(2);
    });
  });
});
