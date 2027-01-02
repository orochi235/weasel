/** Where copies land and what stops them: the copy leading the rest, the geometry its data holds, and locks. */
import { describe, expect, it } from 'vitest';
import { createScene, PATH_GEOMETRY_PROJECTION, RECT_POSE_DESCRIPTOR } from '@weasel-js/core/engine';
import { asNodeId, defaultCommitAdapter, moveNodesOps, type NodeId, type RectPose } from '@weasel-js/core';
import type { Path } from '@weasel-js/geom';
import { ActionDisabledReason, type ImmediateInvoker, type InvocationCtx, type OngoingInvoker } from '@weasel-js/routing';
import { cloneAction } from '../clone/action';
import { makeBooleanGroup } from '../pathfinder/booleanGroupAction';
import { transformAgainAction } from '../transformAgain/action';
import { duplicateAction } from './duplicate';

type Data = { path?: Path };
const box = (x: number, y: number, rotation = 0): RectPose => ({ x, y, width: 4, height: 10, ...(rotation ? { rotation } : {}) });
const rectAt = ({ x, y, width, height }: RectPose): Path => ({ kind: 'rect', x, y, width, height });

function rig() {
  const scene = createScene<Data, 'main' | 'top', RectPose>({ systemLayers: [{ id: 'main' }, { id: 'top' }] });
  /** A mark whose data holds its outline where its pose is. */
  const mark = (pose: RectPose, parent?: NodeId) =>
    scene.add({ kind: 'mark', layer: 'main', pose, data: { path: rectAt(pose) }, ...(parent ? { parent } : {}) });
  let selected: string[] = [];
  const operands = { get: () => selected, set: (next: readonly string[]) => { selected = [...next]; } };
  const deps: Record<string, unknown> = { scene, operands, geometryProjection: PATH_GEOMETRY_PROJECTION };
  const select = (...ids: string[]) => { selected = ids; };
  const run = (action: typeof duplicateAction) => (action.invoker as ImmediateInvoker).run(deps as never, undefined as never);
  const node = (id: string) => scene.get(asNodeId(id))!;
  const count = () => scene.nodes.size;
  const pathAt = (data: unknown) => { const { x, y } = (data as { path: { x: number; y: number } }).path; return { x, y }; };
  const expectAgrees = (id: string) => {
    const { pose, data } = node(id);
    const at = pathAt(data);
    expect(at.x).toBeCloseTo(pose.x, 6);
    expect(at.y).toBeCloseTo(pose.y, 6);
  };
  const clone = (dx: number, dy: number, end = true) => {
    const at = (x: number, y: number) => ({
      world: { x, y }, screen: { x, y }, modifiers: { alt: true, ctrl: false, meta: false, shift: false }, deps,
      drag: { start: { x: 0, y: 0 }, current: { x, y }, delta: { x, y } },
    }) as unknown as InvocationCtx;
    const handle = (cloneAction.invoker as OngoingInvoker).start(at(0, 0), undefined as never);
    handle.onMove!(at(dx, dy));
    if (end) handle.onEnd!(at(dx, dy), 'commit');
    return handle;
  };
  return { scene, mark, deps, select, run, node, count, pathAt, expectAgrees, clone, selected: () => selected };
}

describe('a copy whose data holds its geometry', () => {
  const cases: [string, (t: ReturnType<typeof rig>) => string[]][] = [
    ['a root', (t) => [t.mark(box(3, 4))]],
    ['a child of a turned group', (t) => [t.mark(box(3, 4), t.scene.add({ kind: 'group', layer: 'main', data: {}, pose: box(50, 50, Math.PI / 2) }))]],
    ['the children of an envelope that is no frame', (t) => [makeBooleanGroup(t.scene as never, [t.mark(box(0, 0)), t.mark(box(6, 0))])!]],
  ];
  const leaves = (t: ReturnType<typeof rig>) => t.selected().flatMap((id): string[] => {
    const kids: readonly string[] = t.scene.childrenOf(asNodeId(id));
    return kids.length > 0 ? [...kids] : [id];
  });

  for (const [name, make] of cases) {
    it(`${name}: Duplicate, its repeat, and a clone move the path with the pose`, () => {
      const t = rig();
      const sources = make(t);
      t.select(...sources);
      t.run(duplicateAction);
      expect(t.selected()).not.toEqual(sources);
      leaves(t).forEach(t.expectAgrees);
      t.run(transformAgainAction);
      leaves(t).forEach(t.expectAgrees);
      t.clone(20, 5);
      leaves(t).forEach(t.expectAgrees);
    });
  }

  it('previews a clone with the path where the copy will hold it', () => {
    const t = rig();
    const a = t.mark(box(3, 4));
    t.select(a);
    const handle = t.clone(20, 5, false);
    const shown = handle.previewData!(a)?.value;
    expect(t.pathAt(shown)).toEqual({ x: 23, y: 9 });
    expect(handle.previewData!(a)?.value).toBe(shown);
  });
});

describe('which copy leads', () => {
  it('is the first selected, as in a move, whatever the paint order', () => {
    const t = rig();
    const back = t.mark(box(1, 0));
    const front = t.mark(box(2, 0));
    // As a camera does: how far a pose moves depends on where it is, unless a lead says.
    t.deps.poseDescriptor = {
      ...RECT_POSE_DESCRIPTOR,
      translate: (p: RectPose, dx: number, _dy: number, lead?: { from: RectPose; to: RectPose }) =>
        ({ ...p, x: p.x + (lead ? lead.to.x - lead.from.x : dx * p.x) }),
    };
    t.select(front, back);
    const moved = moveNodesOps(t.scene as never, [front, back], { dx: 12, dy: 12 }, t.deps as never)
      .filter((op) => op.name === 'transform').map((op) => (op.args as { to: RectPose }).to.x);
    t.run(duplicateAction);
    const copies = t.selected().map((id) => t.node(id).pose.x);
    expect(copies.sort()).toEqual(moved.sort());
  });
});

describe('a step a location-dependent descriptor lands elsewhere', () => {
  // At x = 2 a requested step of 5 moves the pose by 10: the path must take the step the pose took.
  const scaled = {
    ...RECT_POSE_DESCRIPTOR,
    translate: (p: RectPose, dx: number, _dy: number, lead?: { from: RectPose; to: RectPose }) =>
      ({ ...p, x: p.x + (lead ? lead.to.x - lead.from.x : dx * p.x) }),
  };

  it('moves a nudged mark\'s path as far as its pose went', () => {
    const t = rig();
    const id = t.mark(box(2, 0));
    t.deps.poseDescriptor = scaled;
    const ops = moveNodesOps(t.scene as never, [id], { dx: 5, dy: 0 }, t.deps as never);
    t.scene.applyBatch(ops, 'Nudge', defaultCommitAdapter(t.scene as never));
    expect(t.node(id).pose.x).toBe(12);
    t.expectAgrees(id);
  });

  it('moves a copy\'s path as far as its pose went', () => {
    const t = rig();
    t.select(t.mark(box(2, 0)));
    t.deps.poseDescriptor = scaled;
    t.run(duplicateAction);
    const [copy] = t.selected();
    t.expectAgrees(copy!);
  });
});

describe('copies a lock stands in the way of', () => {
  const locks: [string, (t: ReturnType<typeof rig>, group: NodeId, child: NodeId) => string][] = [
    ['the layer of the node', (t, group) => { t.scene.setLayerLocked('main', true); return group; }],
    ['the layer of something it holds', (t, group) => {
      t.scene.add({ kind: 'mark', layer: 'top', data: {}, pose: box(0, 0), parent: group });
      t.scene.setLayerLocked('top', true);
      return group;
    }],
    ['the group it sits in', (t, group, child) => { t.scene.setLocked(group, true); return child; }],
  ];
  for (const [name, lock] of locks) {
    it(`are refused as Locked: ${name}`, () => {
      const t = rig();
      const group = t.scene.add({ kind: 'group', layer: 'main', data: {}, pose: box(0, 0) });
      const child = t.mark(box(0, 0), group);
      t.select(lock(t, group, child));
      const before = t.count();
      expect(duplicateAction.enabled!(t.deps as never)).toBe(ActionDisabledReason.Locked);
      expect(transformAgainAction.enabled!(t.deps as never)).toBe(ActionDisabledReason.Locked);
      t.run(duplicateAction);
      t.run(transformAgainAction);
      t.clone(20, 5);
      expect(t.count()).toBe(before);
    });
  }

  it('are made of a node locked by its own flag, and locked too', () => {
    const t = rig();
    const a = t.mark(box(0, 0));
    t.scene.setLocked(a, true);
    t.select(a);
    expect(duplicateAction.enabled!(t.deps as never)).toBe(true);
    t.run(duplicateAction);
    expect(t.node(t.selected()[0]!).locked).toBe(true);
  });
});
