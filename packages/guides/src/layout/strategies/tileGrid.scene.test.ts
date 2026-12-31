/**
 * `tileGrid` declared on a scene container: the scene places inserts, packs
 * the grid after a delete or resize, and a drag still lands in the cell it
 * picked.
 */
import { describe, expect, it } from 'vitest';
import { asNodeId, createScene, RIGID_POSE_COMPOSITION, type LayoutDep, type RectPose } from '@weasel-js/core';
import type { InvocationCtx, NodeId, OngoingHandle, OngoingInvoker } from '@weasel-js/routing';
import { tileGrid } from './tileGrid';
import { moveAction } from '@weasel-js/editing';

const box = (x: number, y = 0, w = 50, h = 50): RectPose => ({ x, y, width: w, height: h });

function setup() {
  const scene = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  const G = scene.add({
    kind: 'group', layer: 'main', data: {}, pose: box(0, 0, 150, 50),
    layout: tileGrid<RectPose>({ cols: 3, rows: 1 }),
  });
  const leaf = (pose: RectPose, parent: NodeId | null = G) =>
    scene.add({ kind: 'mark', layer: 'main', data: {}, pose, parent });
  return { scene, G, leaf };
}

describe('tileGrid as a scene layout', () => {
  it('places an inserted child in the free cell nearest it, as one undo step', () => {
    const { scene, leaf } = setup();
    leaf(box(0));
    const b = leaf(box(400, 400, 5, 5));
    expect(scene.get(b)!.pose).toEqual(box(100));
    scene.undo();
    expect(scene.get(b)).toBeUndefined();
  });

  it('packs the grid again when a child is reordered', () => {
    const { scene, G, leaf } = setup();
    const a = leaf(box(0));
    const b = leaf(box(50));
    scene.reorder(b, 0);
    // childPoses keeps each child's cell order, so a reorder alone moves nothing.
    expect(scene.get(a)!.pose).toEqual(box(0));
    scene.setPose(G, box(0, 0, 300, 50));
    expect(scene.get(b)!.pose).toEqual(box(100, 0, 100, 50));
    scene.undo();
    expect(scene.get(b)!.pose).toEqual(box(50));
  });

  it('closes the gap a deleted child leaves, as one undo step', () => {
    const { scene, leaf } = setup();
    const a = leaf(box(0));
    const b = leaf(box(50));
    scene.remove(a);
    expect(scene.get(b)!.pose).toEqual(box(0));
    scene.undo();
    expect(scene.get(a)!.pose).toEqual(box(0));
    expect(scene.get(b)!.pose).toEqual(box(50));
  });

  it('leaves a dragged child in the free cell it was dropped on', () => {
    const { scene, leaf } = setup();
    leaf(box(0));
    const z = leaf(box(400), null);
    const layout: LayoutDep = { getLayout: (id) => scene.layoutOf(id as NodeId) as never };
    const ctx = (x?: number): InvocationCtx => ({
      world: { x: x ?? 425, y: 25 },
      screen: { x: 0, y: 0 },
      modifiers: { alt: false, ctrl: false, meta: false, shift: false },
      deps: { operands: { get: () => [z] }, scene, layout },
      drag: x === undefined ? undefined : { start: { x: 425, y: 25 }, current: { x, y: 25 }, delta: { x: x - 425, y: 0 } },
    }) as unknown as InvocationCtx;
    const h = (moveAction.invoker as OngoingInvoker).start(ctx(), {}) as OngoingHandle;
    // Over the third cell, with the second one free.
    h.onMove!(ctx(125));
    h.onEnd!(ctx(125), 'commit');
    expect(scene.get(z)!.parent).toBe(scene.roots[0]);
    expect(scene.get(z)!.pose).toEqual(box(100));
  });

  it('leaves a child dragged within the grid on the empty cell it was dropped on, and there after a sibling moves', () => {
    const { scene, leaf } = setup();
    const a = leaf(box(0));
    const b = leaf(box(50));
    const layout: LayoutDep = { getLayout: (id) => scene.layoutOf(id as NodeId) as never };
    const ctx = (x?: number): InvocationCtx => ({
      world: { x: x ?? 25, y: 25 },
      screen: { x: 0, y: 0 },
      modifiers: { alt: false, ctrl: false, meta: false, shift: false },
      deps: { operands: { get: () => [a] }, scene, layout },
      drag: x === undefined ? undefined : { start: { x: 25, y: 25 }, current: { x, y: 25 }, delta: { x: x - 25, y: 0 } },
    }) as unknown as InvocationCtx;
    const h = (moveAction.invoker as OngoingInvoker).start(ctx(), {}) as OngoingHandle;
    h.onMove!(ctx(125));
    h.onEnd!(ctx(125), 'commit');
    expect(scene.get(a)!.pose).toEqual(box(100));
    expect(scene.get(b)!.pose).toEqual(box(50));
    scene.setPose(b, box(40, 5));
    expect(scene.get(b)!.pose).toEqual(box(50));
    expect(scene.get(a)!.pose).toEqual(box(100));
  });

  it('fills a turned grid\'s cells along its own axes', () => {
    const scene = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }], composition: RIGID_POSE_COMPOSITION });
    const G = scene.add({
      kind: 'group', layer: 'main', data: {}, pose: { ...box(100, 100, 150, 50), rotation: Math.PI / 6 },
      layout: tileGrid<RectPose>({ cols: 3, rows: 1 }),
    });
    const ids = [0, 1, 2].map(() => scene.add({ kind: 'mark', layer: 'main', data: {}, pose: box(0, 0, 5, 5), parent: G }));
    ids.forEach((id, i) => {
      const p = scene.get(id)!.pose;
      for (const [k, v] of Object.entries(box(i * 50))) expect(p[k as keyof RectPose]).toBeCloseTo(v as number, 9);
    });
  });

  it('keeps each child in its cell when the grid is narrowed', () => {
    const scene = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const G = scene.add({
      kind: 'group', layer: 'main', data: {}, pose: box(0, 0, 100, 50),
      layout: tileGrid<RectPose>({ cols: 2, rows: 1 }),
    });
    // Ids that sort against the cells, so a tie-break cannot stand in for the cell each child was in.
    const B = scene.add({ id: asNodeId('B'), kind: 'mark', layer: 'main', data: {}, pose: box(0), parent: G });
    const A = scene.add({ id: asNodeId('A'), kind: 'mark', layer: 'main', data: {}, pose: box(50), parent: G });
    scene.setPose(G, box(0, 0, 40, 50));
    expect(scene.get(B)!.pose).toEqual(box(0, 0, 20, 50));
    expect(scene.get(A)!.pose).toEqual(box(20, 0, 20, 50));
  });

  it('closes a gap and takes an arrival in cell order when the same edit narrows the grid', () => {
    const scene = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const G = scene.add({
      kind: 'group', layer: 'main', data: {}, pose: box(0, 0, 150, 50),
      layout: tileGrid<RectPose>({ cols: 3, rows: 1 }),
    });
    const leaf = (id: string, x: number) => scene.add({ id: asNodeId(id), kind: 'mark', layer: 'main', data: {}, pose: box(x), parent: G });
    const x = leaf('x', 0);
    const c = leaf('c', 50);
    const b = leaf('b', 100);
    scene.batch('narrow and delete', () => {
      scene.setPose(G, box(0, 0, 60, 50));
      scene.remove(x);
    });
    expect([scene.get(c)!.pose.x, scene.get(b)!.pose.x]).toEqual([0, 20]);
    scene.batch('narrow and insert', () => {
      scene.setPose(G, box(0, 0, 30, 50));
      leaf('n', 400);
    });
    expect([scene.get(c)!.pose.x, scene.get(b)!.pose.x, scene.get(asNodeId('n'))!.pose.x]).toEqual([0, 10, 20]);
  });
});
