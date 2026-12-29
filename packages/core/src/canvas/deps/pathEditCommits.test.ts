import { describe, expect, it } from 'vitest';
import { polygonFromPoints, type PolygonPath } from '@weasel-js/geom';
import { IDENTITY_POSE_COMPOSITION } from 'core/scene/composeFrame';
import { RIGID_POSE_COMPOSITION } from 'core/scene/composePose';
import { createReparentOp } from 'core/ops/reparent';
import { pathEditPathOf } from 'domains/paths/editablePath';
import { shownNodeOf } from 'domains/paths/nodeFrame';
import { createScene } from 'core/scene/scene';
import { createSetDataOp } from 'core/ops/setData';
import { createSetPoseOp } from 'core/ops/setPose';
import { defaultCommitAdapter } from 'interactions/actions/defaultCommitAdapter';
import type { Scene } from 'core/scene/types';
import type { PathEditExtension, PathTransformFinishCtx } from 'domains/paths/pathEditExtension';
import { addOther, createTransformPreview, reshapeOps, transformOps } from './pathEditCommits';
import type { PathEditOther } from 'domains/paths/pathEditExtension';

const poly = (...pts: [number, number][]) => polygonFromPoints(pts.map(([x, y]) => ({ x, y }))) as PolygonPath;

function setup() {
  const scene = createScene<Record<string, unknown>, 'main', unknown>({ composition: IDENTITY_POSE_COMPOSITION, systemLayers: [{ id: 'main' }] });
  const a = scene.add({ kind: 'mark', layer: 'main', pose: poly([0, 0], [10, 0], [10, 10]), data: {} });
  const b = scene.add({ kind: 'mark', layer: 'main', pose: poly([20, 0], [30, 0], [30, 10]), data: {} });
  return { scene: scene as unknown as Scene<unknown, string, unknown>, a, b };
}

describe('transformOps', () => {
  it('shows each extension the nodes as the transform leaves them, and commits what it changes beside them', () => {
    const { scene, a, b } = setup();
    const seen: { ids: readonly string[]; after: PolygonPath | null; before: PolygonPath | null }[] = [];
    const ext: PathEditExtension = {
      id: 'follow',
      finishTransform(ctx: PathTransformFinishCtx) {
        seen.push({ ids: ctx.ids, after: ctx.path(a), before: ctx.before(a) });
        return [{ id: b, data: { followed: true } }, { id: a, data: { ignored: true } }];
      },
    };
    const moved = poly([5, 5], [15, 5], [15, 15]);
    const op = createSetPoseOp({ id: a, from: scene.get(a)!.pose, to: moved, label: 'Move' });
    const ops = transformOps(scene, [ext], [op], 'Move')!;
    expect(seen).toHaveLength(1);
    expect(seen[0].ids).toEqual([a]);
    expect(seen[0].after).toBe(moved);
    expect(seen[0].before).toBe(scene.get(a)!.pose);
    scene.applyBatch(ops, 'Move', defaultCommitAdapter(scene));
    expect(scene.get(a)!.pose).toBe(moved);
    expect(scene.get(a)!.data).toEqual({});
    expect(scene.get(b)!.data).toEqual({ followed: true });
    scene.undo();
    expect(scene.get(b)!.data).toEqual({});
    expect(scene.get(a)!.pose).not.toBe(moved);
  });

  it('answers null when an extension refuses, and the batch as it is with no extension finishing transforms', () => {
    const { scene, a } = setup();
    const op = createSetPoseOp({ id: a, from: scene.get(a)!.pose, to: poly([1, 1], [2, 1], [2, 2]), label: 'Move' });
    expect(transformOps(scene, [{ id: 'no', finishTransform: () => null }], [op], 'Move')).toBeNull();
    expect(transformOps(scene, [{ id: 'none' }], [op], 'Move')).toEqual([op]);
  });
});

describe('createTransformPreview', () => {
  it.each([false, true])('previews and commits dependent removals in either extension order (%s)', (reverse) => {
    const { scene, a, b } = setup();
    const dependent = scene.add({ kind: 'mark', layer: 'main', pose: {}, data: {}, dependsOn: [b] });
    const extensions: PathEditExtension[] = [
      { id: 'remove', finishTransform: () => [{ id: b, remove: true }] },
      { id: 'write', finishTransform: () => [{ id: dependent, data: { touched: true } }] },
    ];
    if (reverse) extensions.reverse();
    const moved = poly([5, 5], [15, 5], [15, 15]);
    expect(createTransformPreview(scene, extensions, new Map([[a, moved]]))).toEqual([
      { id: b, remove: true }, { id: dependent, remove: true },
    ]);
    const op = createSetPoseOp({ id: a, from: scene.get(a)!.pose, to: moved, label: 'Move' });
    scene.applyBatch(transformOps(scene, extensions, [op], 'Move')!, 'Move', defaultCommitAdapter(scene));
    expect(scene.get(dependent)).toBeUndefined();
  });

  it('reads data-only follower writes with the derived pose in preview and commit', () => {
    const { scene, a, b } = setup();
    const derived = poly([100, 0], [110, 0], [110, 10]);
    const node = scene.add({ kind: 'mark', layer: 'main', pose: scene.get(b)!.pose, data: {}, dependsOn: [b], derivePose: () => derived });
    const reads: unknown[] = [];
    const ext: PathEditExtension = {
      id: 'read',
      finishTransform(ctx) {
        reads.push({ ids: ctx.ids, pose: ctx.node(node)?.pose, data: ctx.node(node)?.data, path: ctx.path(node) });
        return [];
      },
    };
    const moved = poly([5, 5], [15, 5], [15, 15]);
    const data = { touched: true };
    createTransformPreview(scene, [ext], new Map([[a, moved]]), new Map([[node, data]]));
    transformOps(scene, [ext], [
      createSetPoseOp({ id: a, from: scene.get(a)!.pose, to: moved, label: 'Move' }),
      createSetDataOp<unknown>({ id: node, from: {}, to: data, label: 'Move' }),
    ], 'Move');
    expect(reads).toEqual(Array.from({ length: 2 }, () => ({ ids: [a, node], pose: derived, data, path: derived })));
  });

  it('previews each other node as transformOps commits it, data and all', () => {
    const { scene, a, b } = setup();
    const c = scene.add({ kind: 'mark', layer: 'main', pose: poly([40, 0], [50, 0], [50, 10]), data: { kept: 1 } } as never);
    const moved = poly([5, 5], [15, 5], [15, 15]);
    const cPath = poly([41, 1], [51, 1], [51, 11]);
    const ext: PathEditExtension = {
      id: 'follow',
      finishTransform: () => [{ id: b, data: { followed: true } }, { id: c, path: cPath, data: { renumbered: true } }],
    };
    const preview = createTransformPreview(scene, [ext], new Map([[a, moved]]));
    const op = createSetPoseOp({ id: a, from: scene.get(a)!.pose, to: moved, label: 'Move' });
    scene.applyBatch(transformOps(scene, [ext], [op], 'Move')!, 'Move', defaultCommitAdapter(scene));
    const byId = new Map(preview.map((n) => [n.id, n]));
    // b's pose is not written, so the preview leaves it to whatever else poses b.
    expect(byId.get(b)).toEqual({ id: b, data: scene.get(b)!.data });
    expect(byId.get(c)).toEqual({ id: c, pose: scene.get(c)!.pose, data: scene.get(c)!.data });
    expect(scene.get(c)!.data).toEqual({ kept: 1, renumbered: true });
  });
});

describe('path edit commits in frames as the document holds them', () => {
  type Box = { x: number; y: number; width: number; height: number; rotation?: number };
  const square = (): PolygonPath => poly([0, 0], [10, 0], [10, 10], [0, 10]);
  function framed() {
    const scene = createScene<Record<string, unknown>, 'main', Box>({ composition: RIGID_POSE_COMPOSITION, systemLayers: [{ id: 'main' }] });
    const g1 = scene.add({ kind: 'group', layer: 'main', pose: { x: 100, y: 0, width: 50, height: 50, rotation: 0.3 }, data: {} });
    const g2 = scene.add({ kind: 'group', layer: 'main', pose: { x: 0, y: 200, width: 50, height: 50, rotation: -0.5 }, data: {} });
    const p = scene.add({ kind: 'group', layer: 'main', parent: g1, pose: { x: 5, y: 5, width: 10, height: 10 }, data: {} });
    const q = scene.add({ kind: 'mark', layer: 'main', parent: p, pose: { x: 1, y: 1, width: 2, height: 2 }, data: {} });
    return { scene, sc: scene as unknown as Scene<unknown, string, unknown>, g1, g2, p, q };
  }
  const near = (got: Box, want: Box) => {
    for (const k of ['x', 'y', 'width', 'height'] as const) expect(got[k]).toBeCloseTo(want[k], 6);
    expect(got.rotation ?? 0).toBeCloseTo(want.rotation ?? 0, 6);
  };

  it('shows followers a node reparented in the batch, and what is under it, through the new parent\'s chain', () => {
    const { scene, sc, g1, g2, p, q } = framed();
    const local: Box = { x: 7, y: 3, width: 10, height: 10, rotation: 0.2 };
    const seen = new Map<string, Box>();
    const ext: PathEditExtension = {
      id: 'watch',
      finishTransform(ctx) {
        for (const id of [p, q]) seen.set(id, ctx.node(id)!.pose as Box);
        return [];
      },
    };
    const ops = [
      createSetPoseOp({ id: p, from: scene.get(p)!.pose, to: local, label: 'Move' }),
      createReparentOp({ id: p, fromParentId: g1, toParentId: g2 }),
    ];
    transformOps(sc, [ext], ops, 'Move');
    const { compose } = RIGID_POSE_COMPOSITION;
    const pWorld = compose(scene.get(g2)!.pose, local);
    near(seen.get(p)!, pWorld);
    near(seen.get(q)!, compose(pWorld, scene.get(q)!.pose));
  });

  it('stores an other node\'s path in its group\'s document frame while the group\'s pose is overridden', () => {
    const scene = createScene<Record<string, unknown>, 'main', Box>({ composition: RIGID_POSE_COMPOSITION, systemLayers: [{ id: 'main' }] });
    const g = scene.add({ kind: 'group', layer: 'main', pose: { x: 100, y: 0, width: 50, height: 50 }, data: {} });
    const c = scene.add({ kind: 'mark', layer: 'main', parent: g, pose: { x: 5, y: 5, width: 10, height: 10 }, data: { path: square() } });
    const sc = scene as unknown as Scene<unknown, string, unknown>;
    scene.overrides.set(g, { pose: { x: 300, y: 40, width: 50, height: 50 } });
    // In the document's world, as `finishCtx` reads it: 10 to the right of where c is stored to draw.
    const want = poly([115, 5], [125, 5], [125, 15], [115, 15]);
    scene.applyBatch(reshapeOps(sc, c, want, 'Reshape', null, []), 'Reshape', defaultCommitAdapter(scene));
    scene.overrides.clear(g);
    const got = pathEditPathOf(shownNodeOf(sc, c, 'document') as never, [])!;
    Array.from(want.coords).forEach((v, i) => { expect(got.coords[i]! + ((i % 2 ? got.origin?.y : got.origin?.x) ?? 0)).toBeCloseTo(v, 4); });
  });
});

describe('addOther', () => {
  it('merges two extensions\' updates to one node, and lets a removal from either win', () => {
    const path = poly([0, 0], [1, 0], [1, 1]);
    const merged = new Map<string, PathEditOther>();
    addOther(merged, { id: 'n', data: { a: 1 } });
    addOther(merged, { id: 'n', path, data: { b: 2 } });
    expect(merged.get('n')).toEqual({ id: 'n', path, data: { a: 1, b: 2 } });
    addOther(merged, { id: 'n', remove: true });
    expect(merged.get('n')).toEqual({ id: 'n', remove: true });
    addOther(merged, { id: 'n', data: { c: 3 } });
    expect(merged.get('n')).toEqual({ id: 'n', remove: true });
  });
});
