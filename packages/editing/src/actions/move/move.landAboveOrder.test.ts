/** Several roots dropped just above one sibling: they stack in the order they land, as appended roots do. */
import { describe, expect, it } from 'vitest';
import type { BindingOptions, InvocationCtx } from '@weasel-js/routing';
import { asNodeId, type AddNodeSpec, type NodeId, type RectPose } from '@weasel-js/core';
import { createScene } from '@weasel-js/core/engine';
import { PAGE_AForTests as PAGE_A, PAGE_BForTests as PAGE_B, ON_PAGEForTests as ON_PAGE, pagedSceneForTests as pagedScene } from '@weasel-js/core/test-seams';
import { moveAction } from './action';

const MODS = { alt: false, ctrl: false, meta: false, shift: false };
const [P, Q, H, X, T] = ['p', 'q', 'h', 'x', 't'].map(asNodeId) as [NodeId, NodeId, NodeId, NodeId, NodeId];

type Scene = ReturnType<typeof pagedScene>['scene'];
type Spec = AddNodeSpec<object, 'paper' | 'ink', RectPose>;
const rect = (id: NodeId, parent: NodeId | null, x: number, more: Partial<Spec> = {}): Spec => ({
  id, kind: 'mark', layer: 'ink', ...(parent ? { parent } : {}), pose: { x, y: 10, width: 20, height: 10 }, data: {}, ...more,
});

function drag(scene: Scene, ids: NodeId[], from: { x: number; y: number }, dx: number, hit: NodeId): void {
  const deps = { operands: { get: () => ids }, scene, nodeAtPoint: () => hit };
  const base = { world: from, modifiers: MODS, deps };
  const invoker = moveAction.invoker!;
  if (invoker.timing !== 'ongoing') throw new Error('expected ongoing');
  const handle = invoker.start(base as unknown as InvocationCtx, { params: { reparentOnDrop: 'above' } } as BindingOptions);
  const to = { x: from.x + dx, y: from.y };
  const at = { ...base, world: to, drag: { start: from, current: to, delta: { x: dx, y: 0 } } } as unknown as InvocationCtx;
  handle.onMove!(at);
  handle.onEnd!(at, 'commit');
}

describe('moveAction — roots landing just above a sibling', () => {
  it('stacks two roots reparented above the node hit in selection order', () => {
    const scene = createScene<object, 'ink', RectPose>({ systemLayers: [{ id: 'ink' }] });
    scene.add({ id: P, kind: 'mark', layer: 'ink', data: {}, pose: { x: 0, y: 0, width: 10, height: 10 } });
    scene.add({ id: Q, kind: 'mark', layer: 'ink', data: {}, pose: { x: 0, y: 20, width: 10, height: 10 } });
    scene.add({ id: T, kind: 'group', layer: 'ink', data: {}, pose: { x: 100, y: 0, width: 100, height: 100 } });
    scene.add({ id: H, kind: 'mark', layer: 'ink', parent: T, data: {}, pose: { x: 10, y: 10, width: 10, height: 10 } });
    scene.add({ id: X, kind: 'mark', layer: 'ink', parent: T, data: {}, pose: { x: 50, y: 10, width: 10, height: 10 } });
    drag(scene as unknown as Scene, [P, Q], { x: 5, y: 5 }, 110, H);
    expect(scene.childrenOf(T)).toEqual([H, P, Q, X]);
  });

  it('stacks two roots dropped onto a page above the node hit in selection order', () => {
    const { scene } = pagedScene({ pasteboard: true });
    for (const spec of [rect(H, PAGE_A, 20), rect(X, PAGE_A, 50), rect(P, null, -30), rect(Q, null, -30, { pose: { x: -30, y: 25, width: 20, height: 10 } })]) scene.add(spec);
    drag(scene, [P, Q], { x: -20, y: 15 }, 25, H);
    expect(scene.childrenOf(PAGE_A)).toEqual([ON_PAGE, H, P, Q, X]);
  });

  it('lands a root above the node hit on one page while another root leaves that page for the next', () => {
    const { scene } = pagedScene({ pasteboard: true });
    // R leaves page a for page b (world 105..125), P comes in from the pasteboard (world -5..15).
    const R = asNodeId('leaving');
    for (const spec of [rect(R, PAGE_A, 80), rect(H, PAGE_A, 20), rect(X, PAGE_A, 50), rect(P, null, -30)]) scene.add(spec);
    drag(scene, [R, P], { x: -20, y: 15 }, 25, H);
    expect(scene.get(R)!.parent).toBe(PAGE_B);
    expect(scene.childrenOf(PAGE_A)).toEqual([ON_PAGE, H, P, X]);
  });
});
