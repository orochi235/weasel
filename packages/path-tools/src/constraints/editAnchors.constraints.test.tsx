import { describe, expect, it } from 'vitest';
import { renderHook } from '@testing-library/react';
import { createElement, type ReactNode } from 'react';
import {
  PathBuilder, pathAnchorPoints, pathToAnchors, polygonFromPoints, type AnchorSet, type PathConstraint, type PolygonPath,
} from '@weasel-js/geom';
import type { ActionDeps, ImmediateInvoker, InvocationCtx, OngoingInvoker } from '@weasel-js/routing';
import { DepRegistryProvider, useDepRegistry } from '@weasel-js/routing/react';
import {
  IDENTITY_POSE_COMPOSITION, createScene, defaultCommitAdapter, type EditAnchorsDep, type NodeId, type PathEditExtension,
  type PathEditMark, type SelectionApi, type AnyScene,
} from '@weasel-js/core';
import { deleteAnchorsAction, selectAnchorAction } from '../pathEdit/anchorEditing';
import { editAnchorsAction } from '../pathEdit/editAnchors/editAnchors';
import { nudgeAnchorsUpAction } from '../pathEdit/anchorNudge';
import {
  useEditAnchorsDepSourceForTests as useEditAnchorsDepSource, type EditAnchorsStateRef,
} from '@weasel-js/core/test-seams';
import { constrainAnchorsAction, deleteConstraintAction, unconstrainAnchorsAction } from './anchorConstraints';
import {
  CONSTRAINTS_EXTENSION_ID, createConstraintsExtension, selectedConstraintOf, setConstraints,
} from './constraintsExtension';
import { constraintConflictsOf } from './pathConstraints';
import { PATH_TOOL_COLORS } from '../chromeColors';
import { constraintLinkConflictsOf, constraintLinkNode } from './constraintLinks';
import { spiroExtension } from '../spiro/spiroRepresentation';
import { spiroNodeData, spiroOf } from '../spiro/spiroShape';

type Data = { constraints?: PathConstraint[] };

const PARALLELOGRAM: PathConstraint[] = [
  { kind: 'parallel', segments: [[0, 1], [3, 2]] },
  { kind: 'parallel', segments: [[1, 2], [0, 3]] },
];

const cross = (p: { x: number; y: number }[], [a, b]: number[], [c, d]: number[]) =>
  (p[b].x - p[a].x) * (p[d].y - p[c].y) - (p[b].y - p[a].y) * (p[d].x - p[c].x);

const SQUARE = polygonFromPoints([{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }, { x: 0, y: 100 }]) as PolygonPath;

/** `pose`, a 100-unit square at the origin by default, as a polygon pose in edit mode, carrying `constraints`. */
function setup(
  constraints: PathConstraint[] = PARALLELOGRAM,
  pose: PolygonPath = SQUARE,
  more: { extensions?: PathEditExtension[]; data?: object; unconstrained?: boolean } = {},
) {
  const scene = createScene<Data, 'main', PolygonPath>({ composition: IDENTITY_POSE_COMPOSITION, systemLayers: [{ id: 'main' }] });
  const id = scene.add({
    kind: 'mark', layer: 'main',
    pose,
    data: { ...more.data, constraints },
  });
  let selected: ReadonlySet<number> = new Set();
  let selectedMark: PathEditMark | null = null;
  const extensions = [...(more.unconstrained ? [] : [createConstraintsExtension()]), ...(more.extensions ?? [])];
  const state: EditAnchorsStateRef = {
    getEditingId: () => id,
    getStoredId: () => id,
    setEditingId: () => {},
    getSelectedAnchors: () => selected,
    setSelectedAnchors: (next) => { selected = next; },
    getMarquee: () => null,
    setMarquee: () => {},
    getSelectedMark: () => selectedMark,
    setSelectedMark: (next) => { selectedMark = next; },
    getExtensions: () => extensions,
    getHandleLocks: () => null,
    setHandleLocks: () => {},
  };
  const loose = scene as unknown as AnyScene;
  const adapter = {
    applyOps: (ops: Parameters<typeof scene.applyBatch>[0], label = '') => {
      scene.applyBatch(ops, label, defaultCommitAdapter(loose));
    },
  };
  const selection = { current: [id] as NodeId[] } as unknown as SelectionApi;
  const { result } = renderHook(() => {
    useEditAnchorsDepSource(loose, selection, adapter, state);
    return useDepRegistry();
  }, { wrapper: ({ children }: { children: ReactNode }) => createElement(DepRegistryProvider, null, children) });
  const dep = () => (result.current.get as (key: string) => EditAnchorsDep)('editAnchors');
  const deps = () => ({ editAnchors: dep(), selection: { get: () => [id] } }) as unknown as ActionDeps;
  const run = (action: { invoker?: unknown }, params?: Record<string, unknown>) =>
    (action.invoker as ImmediateInvoker).run(deps(), params);
  const points = () => pathAnchorPoints(scene.get(id)!.pose);
  const ctx = (x: number, y: number, anchor: number | string, alt = false): InvocationCtx => ({
    world: { x, y },
    screen: { x, y },
    modifiers: { alt, ctrl: false, meta: false, shift: false },
    deps: deps(),
    drag: {
      start: { x, y }, current: { x, y }, delta: { x: 0, y: 0 },
      affordance: { kind: typeof anchor === 'number' ? `anchor:${anchor}` : anchor },
    },
  });
  /** Press the handle `part` (`controlOut:1`, say) at `from`, drag it to `to` with Alt held, and release. */
  const dragHandle = (part: string, from: { x: number; y: number }, to: { x: number; y: number }) => {
    const handle = (editAnchorsAction.invoker as OngoingInvoker).start(ctx(from.x, from.y, part, true), undefined);
    handle.onMove!(ctx(to.x, to.y, part, true));
    const preview = handle.previewPose!(id) as PolygonPath;
    handle.onEnd!(ctx(to.x, to.y, part, true), 'commit');
    return preview;
  };
  /** Press anchor `anchor` where it is, move it by `(dx, dy)`, and release. */
  const drag = (anchor: number, dx: number, dy: number) => {
    const p = points()[anchor];
    const handle = (editAnchorsAction.invoker as OngoingInvoker).start(ctx(p.x, p.y, anchor), undefined);
    handle.onMove!(ctx(p.x + dx, p.y + dy, anchor));
    const preview = handle.previewPose!(id) as PolygonPath;
    handle.onEnd!(ctx(p.x + dx, p.y + dy, anchor), 'commit');
    return pathAnchorPoints(preview);
  };
  return {
    scene, id, run, drag, dragHandle, points, dep, deps,
    select: (...flat: number[]) => { selected = new Set(flat); },
    constraints: () => scene.get(id)!.data.constraints ?? [],
  };
}

describe('constrained path edits', () => {
  it('keeps a parallelogram one through an anchor drag, preview and commit alike', () => {
    const t = setup();
    const preview = t.drag(2, 40, 20);
    const after = t.points();
    expect(after).toEqual(preview);
    expect(after[2]).toEqual({ x: 140, y: 120 });
    expect(Math.abs(cross(after, [0, 1], [3, 2]))).toBeLessThan(0.05);
    expect(Math.abs(cross(after, [1, 2], [0, 3]))).toBeLessThan(0.05);
    t.scene.undo();
    expect(t.points()[2]).toEqual({ x: 100, y: 100 });
  });

  it('refuses to move a fixed anchor, by drag or by nudge', () => {
    const t = setup([{ kind: 'fixed', anchor: 1 }]);
    t.drag(1, 30, 30);
    expect(t.points()[1]).toEqual({ x: 100, y: 0 });
    t.select(1);
    t.run(nudgeAnchorsUpAction, { magnitude: 'small' });
    expect(t.points()[1]).toEqual({ x: 100, y: 0 });
  });

  it('turns the far handle of a tangent anchor through a handle drag that breaks the mirror', () => {
    const wave = new PathBuilder().moveTo(0, 0).curveTo(20, -20, 60, -20, 80, 0).curveTo(100, 20, 140, 20, 160, 0)
      .build() as PolygonPath;
    const t = setup([{ kind: 'tangent', anchor: 1 }], wave);
    const preview = t.dragHandle('controlOut:1', { x: 100, y: 20 }, { x: 100, y: 40 });
    const [, a] = pathToAnchors(t.scene.get(t.id)!.pose).anchors[0];
    expect(pathToAnchors(preview).anchors[0][1]).toEqual(a);
    expect(a.outHandle).toEqual({ x: 100, y: 40 });
    // The in handle points away from the out handle along one line through the anchor.
    const p = { x: a.inHandle!.x - a.x, y: a.inHandle!.y - a.y };
    expect(Math.abs(p.x * 40 - p.y * 20) / Math.hypot(p.x, p.y)).toBeLessThan(1e-3);
    expect(p.x).toBeLessThan(0);
  });

  it('slides an anchor held on a segment along it under a drag, the segment staying put', () => {
    const tab = polygonFromPoints([
      { x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }, { x: 0, y: 100 }, { x: 40, y: 0 },
    ]) as PolygonPath;
    const t = setup([{ kind: 'onPath', anchor: 4, segment: [0, 1] }], tab);
    const preview = t.drag(4, 20, 25);
    const p = t.points();
    expect(p).toEqual(preview);
    expect(p[4].x).toBeCloseTo(60, 1);
    expect(Math.abs(p[4].y)).toBeLessThan(0.1);
    expect(Math.abs(p[0].y) + Math.abs(p[1].y)).toBeLessThan(0.1);
  });

  it('renumbers its constraints when an anchor is deleted', () => {
    const t = setup([{ kind: 'horizontal', segment: [2, 3] }, { kind: 'fixed', anchor: 1 }]);
    t.select(1);
    t.run(deleteAnchorsAction);
    expect(t.constraints()).toEqual([{ kind: 'horizontal', segment: [1, 2] }]);
  });
});

describe('constrainAnchors and unconstrainAnchors', () => {
  it('adds a constraint on the selected anchors and moves the path to satisfy it', () => {
    const t = setup([]);
    t.select(0, 2);
    t.run(constrainAnchorsAction, { kind: 'horizontal' });
    expect(t.constraints()).toEqual([{ kind: 'horizontal', segment: [0, 2] }]);
    const p = t.points();
    expect(p[0].y).toBeCloseTo(p[2].y, 3);
    t.scene.undo();
    expect(t.constraints()).toEqual([]);
    expect(t.points()[2]).toEqual({ x: 100, y: 100 });
  });

  it('holds an anchor on a one-anchor loop through two selected anchors, then removes it', () => {
    const loop = new PathBuilder().moveTo(0, 0).lineTo(100, 0).moveTo(200, 0).curveTo(260, -60, 260, 60, 200, 0).close()
      .build() as PolygonPath;
    const t = setup([], loop);
    t.select(0, 2);
    expect(constrainAnchorsAction.enabled!(t.deps(), undefined, undefined, { kind: 'onPath' })).toBe(true);
    t.run(constrainAnchorsAction, { kind: 'onPath' });
    expect(t.constraints()).toEqual([{ kind: 'onPath', anchor: 0, segment: [2, 2] }]);
    expect(constraintConflictsOf(t.scene.get(t.id))).toEqual([]);
    // Solved, by moving the path: anchor 0 no longer sits where it was, far off the loop.
    expect(t.points()[0]).not.toEqual({ x: 0, y: 0 });
    t.run(unconstrainAnchorsAction, {});
    expect(t.constraints()).toEqual([]);
  });

  it('adds nothing that holds already with its anchors selected in the other order', () => {
    const held: PathConstraint[] = [
      { kind: 'horizontal', segment: [0, 1] },
      { kind: 'coincident', anchors: [1, 2] },
      { kind: 'parallel', segments: [[0, 1], [3, 2]] },
    ];
    const t = setup(held);
    t.select(1, 0);
    expect(constrainAnchorsAction.enabled!(t.deps(), undefined, undefined, { kind: 'horizontal' })).not.toBe(true);
    t.run(constrainAnchorsAction, { kind: 'horizontal' });
    t.select(2, 1);
    t.run(constrainAnchorsAction, { kind: 'coincident' });
    t.select(2, 3, 1, 0);
    t.run(constrainAnchorsAction, { kind: 'parallel' });
    expect(t.constraints()).toEqual(held);
  });

  it('constrains a spiro\'s selected control points, not the drawn curve\'s anchors of the same numbers', () => {
    const { path, representation } = spiroNodeData([{
      points: [{ x: 0, y: 0, kind: 'smooth' }, { x: 60, y: 40, kind: 'smooth' }, { x: 120, y: 0, kind: 'smooth' }],
      closed: false,
    }]);
    const t = setup([], path, { extensions: [spiroExtension], data: { representation } });
    expect(pathAnchorPoints(path).length).toBeGreaterThan(3);
    t.select(0, 1);
    t.run(constrainAnchorsAction, { kind: 'horizontal' });
    expect(t.constraints()).toEqual([{ kind: 'horizontal', segment: [0, 1] }]);
    const controls = pathAnchorPoints(t.dep().getEditablePath(t.id) as PolygonPath);
    expect(controls).toHaveLength(3);
    expect(controls[0].y).toBeCloseTo(controls[1].y, 3);
    expect(spiroOf(t.scene.get(t.id)!.data)).not.toBeNull();
  });

  it('moves a node a link ties to the constrained one along with it, in the same undo step', () => {
    const sloped = new PathBuilder().moveTo(0, 0).lineTo(100, 50).build() as PolygonPath;
    const t = setup([], sloped);
    const other = t.scene.add({
      kind: 'mark', layer: 'main', pose: new PathBuilder().moveTo(100, 50).lineTo(150, 100).build() as PolygonPath, data: {},
    });
    t.scene.add(constraintLinkNode<unknown>({
      layer: 'main', nodes: [t.id, other], constraint: { kind: 'coincident', anchors: [1, 2] },
    }) as never);
    t.select(0, 1);
    t.run(constrainAnchorsAction, { kind: 'horizontal' });
    const p = t.points();
    expect(p[0].y).toBeCloseTo(p[1].y, 3);
    const follower = pathAnchorPoints(t.scene.get(other)!.pose)[0];
    expect(follower.x).toBeCloseTo(p[1].x, 3);
    expect(follower.y).toBeCloseTo(p[1].y, 3);
    t.scene.undo();
    expect(pathAnchorPoints(t.scene.get(other)!.pose)[0]).toEqual({ x: 100, y: 50 });
    expect(t.constraints()).toEqual([]);
  });

  it('makes a new constraint hold with the links on its path, moving what they leave free', () => {
    const short = new PathBuilder().moveTo(0, 0).lineTo(20, 0).build() as PolygonPath;
    const tied = (constraint: PathConstraint, ...pose: [number, number, number, number]) => {
      const t = setup([], short);
      const [x0, y0, x1, y1] = pose;
      const other = t.scene.add({ kind: 'mark', layer: 'main', pose: new PathBuilder().moveTo(x0, y0).lineTo(x1, y1).build() as PolygonPath, data: {} });
      t.scene.add(constraintLinkNode<unknown>({ layer: 'main', nodes: [t.id, other], constraint }) as never);
      t.scene.setLocked(other, true);
      return { ...t, other };
    };
    const long: PathConstraint[] = [{ kind: 'length', segment: [0, 1], length: 40 }];

    const met = tied({ kind: 'coincident', anchors: [0, 2] }, 0, 0, 0, 50);
    expect(setConstraints(met.dep(), long, 'Constrain')).toEqual([]);
    expect(met.points()[0].x).toBeCloseTo(0, 3);
    expect(met.points()[1].x).toBeCloseTo(40, 3);

    const held = tied({ kind: 'onPath', anchor: 0, segment: [2, 3] }, 0, -50, 0, 50);
    expect(setConstraints(held.dep(), long, 'Constrain')).toEqual([]);
    const [a, b] = held.points();
    expect(a.x).toBeCloseTo(0, 3);
    expect(Math.hypot(b.x - a.x, b.y - a.y)).toBeCloseTo(40, 3);
    expect(constraintLinkConflictsOf(held.scene as unknown as AnyScene, held.id)).toEqual([]);

    // With both ends tied to a locked node the length cannot hold: it is stored, and the path left alone.
    const stuck = tied({ kind: 'coincident', anchors: [0, 2] }, 0, 0, 20, 0);
    stuck.scene.add(constraintLinkNode<unknown>({
      layer: 'main', nodes: [stuck.id, stuck.other], constraint: { kind: 'coincident', anchors: [1, 3] },
    }) as never);
    expect(setConstraints(stuck.dep(), long, 'Constrain')).toEqual([0]);
    expect(stuck.points()).toEqual([{ x: 0, y: 0 }, { x: 20, y: 0 }]);
    expect(stuck.constraints()).toEqual(long);
  });

  it('answers null and changes nothing when the list is not stored', () => {
    const list: PathConstraint[] = [{ kind: 'horizontal', segment: [0, 1] }];
    const bare = setup([], SQUARE, { unconstrained: true });
    const was = bare.scene.getVersion();
    expect(setConstraints(bare.dep(), list, 'Constrain')).toBeNull();
    bare.select(0, 1);
    expect(constrainAnchorsAction.enabled!(bare.deps(), undefined, undefined, { kind: 'horizontal' })).not.toBe(true);
    expect(bare.scene.getVersion()).toBe(was);

    const held: PathConstraint[] = [{ kind: 'vertical', segment: [1, 2] }];
    const refusing = setup(held, SQUARE, { extensions: [{ id: 'refuses', finishEdit: () => null }] });
    refusing.dep().setSelectedMark!({ owner: 'constraints', index: 0 });
    expect(setConstraints(refusing.dep(), [...held, ...list], 'Constrain')).toBeNull();
    expect(refusing.constraints()).toEqual(held);
    expect(selectedConstraintOf(refusing.dep())).toBe(0);
  });

  it('keeps a conflicting constraint unsolved and reports it, leaving the path as it was', () => {
    const held: PathConstraint[] = [
      { kind: 'fixed', anchor: 0 },
      { kind: 'fixed', anchor: 1 },
      { kind: 'horizontal', segment: [2, 3] },
    ];
    const t = setup(held);
    const before = t.points();
    setConstraints(t.dep(), [...held, { kind: 'vertical', segment: [0, 1] }], 'Constrain');
    expect(constraintConflictsOf(t.scene.get(t.id))).toEqual([0, 1, 3]);
    expect(t.points()).toEqual(before);
    expect(t.constraints()).toHaveLength(4);
    // The conflict sits out of later edits instead of stopping them or dragging the rest out of true.
    t.drag(2, 0, 30);
    const p = t.points();
    expect(p[2]).toEqual({ x: 100, y: 130 });
    expect(p[3].y).toBeCloseTo(130, 3);
  });

  it('answers every member of a conflict, not only the constraint left failing', () => {
    const quad = polygonFromPoints([{ x: 0, y: 0 }, { x: 100, y: 30 }, { x: 110, y: 100 }, { x: -10, y: 100 }]) as PolygonPath;
    const held: PathConstraint[] = [
      { kind: 'fixed', anchor: 0 },
      { kind: 'fixed', anchor: 1 },
      { kind: 'horizontal', segment: [2, 3] },
    ];
    const t = setup(held, quad);
    expect(setConstraints(t.dep(), [...held, { kind: 'vertical', segment: [0, 1] }], 'Constrain')).toEqual([0, 1, 3]);
    expect(constraintConflictsOf(t.scene.get(t.id))).toEqual([0, 1, 3]);
    expect(setConstraints(t.dep(), held, 'Unconstrain')).toEqual([]);
  });

  it('reports a length a path far from the origin misses, in the list, the marks, and what it answers', () => {
    const far = new PathBuilder().moveTo(1e8, 0).lineTo(1e8 + 20, 0).build() as PolygonPath;
    const long: PathConstraint[] = [{ kind: 'length', segment: [0, 1], length: 21 }];
    const t = setup(long, far);
    const node = t.scene.get(t.id)!;
    expect(constraintConflictsOf(node)).toEqual([0]);
    const [ext] = t.dep().extensions!;
    const markColor = (path: PolygonPath) => {
      const [mark] = ext.marks!({
        id: t.id, node, path, drawnPath: path, anchors: pathToAnchors(path) as AnchorSet, view: { x: 0, y: 0, scale: { x: 1, y: 1 } },
        toScreen: (p) => ({ x: p.x - 1e8, y: p.y }), isVisible: () => true, color: (role) => role.fallback, selected: null,
      });
      return (mark as { stroke: { paint: { color: string } } }).stroke.paint.color;
    };
    expect(markColor(far)).toBe(PATH_TOOL_COLORS.constraintConflict.fallback);
    expect(setConstraints(t.dep(), long, 'Constrain')).toEqual([]);
    const [a, b] = t.points();
    expect(b.x - a.x).toBeCloseTo(21, 3);
    expect(setConstraints(t.dep(), [...long, { kind: 'fixed', anchor: 0 }, { kind: 'fixed', anchor: 1 }, { kind: 'length', segment: [0, 1], length: 20 }], 'Constrain'))
      .toContain(3);
  });

  it('reports an onPath across a square\'s diagonal, which is no segment of it, and leaves the path alone', () => {
    const pinned = new PathBuilder().moveTo(0, 0).lineTo(100, 0).lineTo(100, 100).lineTo(0, 100).close().moveTo(50, 50).lineTo(60, 50).build() as PolygonPath;
    const across: PathConstraint[] = [{ kind: 'onPath', anchor: 4, segment: [0, 2] }];
    const t = setup(across, pinned);
    expect(constraintConflictsOf(t.scene.get(t.id))).toEqual([0]);
    const off: PathConstraint[] = [{ kind: 'onPath', anchor: 5, segment: [0, 2] }];
    const before = t.points();
    expect(setConstraints(t.dep(), off, 'Constrain')).toEqual([0]);
    expect(t.points()).toEqual(before);
  });

  it('reports vertical on a horizontal edge as a conflict instead of collapsing the edge', () => {
    const t = setup([{ kind: 'horizontal', segment: [0, 1] }]);
    const before = t.points();
    t.select(0, 1);
    t.run(constrainAnchorsAction, { kind: 'vertical' });
    expect(t.points()).toEqual(before);
    expect(constraintConflictsOf(t.scene.get(t.id))).toEqual([0, 1]);
  });

  it('selects a constraint by clicking its mark, and deletes just that one', () => {
    const t = setup([{ kind: 'horizontal', segment: [0, 1] }, { kind: 'vertical', segment: [1, 2] }]);
    t.select(2);
    // The bottom edge's mark sits 12 inside its midpoint, toward the square's center.
    t.run(selectAnchorAction, { world: { x: 50, y: 12 } });
    expect(selectedConstraintOf(t.dep())).toBe(0);
    expect(t.dep().selectedAnchors.size).toBe(0);
    // Delete and Backspace are bound once, to deleteAnchors, which deletes the selected constraint.
    expect(deleteAnchorsAction.enabled!(t.deps())).toBe(true);
    expect(deleteConstraintAction.enabled!(t.deps())).toBe(true);
    t.run(deleteAnchorsAction);
    expect(t.constraints()).toEqual([{ kind: 'vertical', segment: [1, 2] }]);
    expect(selectedConstraintOf(t.dep())).toBeNull();
    t.scene.undo();
    expect(t.constraints()).toHaveLength(2);
  });

  it('disables Delete Constraint once an undo takes the selected constraint away', () => {
    const t = setup([]);
    t.select(0, 1);
    t.run(constrainAnchorsAction, { kind: 'horizontal' });
    t.run(selectAnchorAction, { world: { x: 50, y: 12 } });
    expect(deleteConstraintAction.enabled!(t.deps())).toBe(true);
    t.scene.undo();
    expect(t.constraints()).toEqual([]);
    expect(selectedConstraintOf(t.dep())).toBeNull();
    expect(deleteConstraintAction.enabled!(t.deps())).not.toBe(true);
  });

  it('drops a selected constraint whose index an undo hands to another, so Delete removes nothing', () => {
    const a: PathConstraint = { kind: 'horizontal', segment: [0, 1] };
    const b: PathConstraint = { kind: 'vertical', segment: [1, 2] };
    const c: PathConstraint = { kind: 'horizontal', segment: [2, 3] };
    const t = setup([a, b]);
    setConstraints(t.dep(), [c, a, b], 'Constrain');
    t.dep().setSelectedMark!({ owner: CONSTRAINTS_EXTENSION_ID, index: 1 });
    expect(selectedConstraintOf(t.dep())).toBe(1);
    t.scene.undo();
    expect(t.constraints()).toEqual([a, b]);
    expect(t.dep().selectedMark).toBeNull();
    expect(selectedConstraintOf(t.dep())).toBeNull();
    expect(deleteConstraintAction.enabled!(t.deps())).not.toBe(true);
    t.run(deleteAnchorsAction);
    expect(t.constraints()).toEqual([a, b]);
  });

  it('keeps a selected constraint an undo leaves at its index', () => {
    const a: PathConstraint = { kind: 'horizontal', segment: [0, 1] };
    const b: PathConstraint = { kind: 'vertical', segment: [1, 2] };
    const t = setup([a, b]);
    t.dep().setSelectedMark!({ owner: CONSTRAINTS_EXTENSION_ID, index: 0 });
    setConstraints(t.dep(), [a], 'Constrain');
    t.dep().setSelectedMark!({ owner: CONSTRAINTS_EXTENSION_ID, index: 0 });
    t.scene.undo();
    expect(selectedConstraintOf(t.dep())).toBe(0);
  });

  it('reads three selected anchors as two segments meeting at the middle one', () => {
    const t = setup([]);
    t.select(0, 1, 2);
    t.run(constrainAnchorsAction, { kind: 'perpendicular' });
    expect(t.constraints()).toEqual([{ kind: 'perpendicular', segments: [[0, 1], [1, 2]] }]);
  });

  it('removes the constraints whose anchors are all selected', () => {
    const t = setup([...PARALLELOGRAM, { kind: 'horizontal', segment: [0, 1] }]);
    t.select(0, 1);
    t.run(unconstrainAnchorsAction);
    expect(t.constraints()).toEqual(PARALLELOGRAM);
    t.select(0, 1, 2, 3);
    t.run(unconstrainAnchorsAction, { kind: 'parallel' });
    expect(t.constraints()).toEqual([]);
  });
});
