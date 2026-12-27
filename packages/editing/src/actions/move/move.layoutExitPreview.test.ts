/** The refusal a drag out of a layout container would meet at its release is drawn while it is held there, and no other. */
import { describe, expect, it } from 'vitest';
import type { BindingOptions, InvocationCtx } from '@weasel-js/routing';
import { asNodeId, type NodeId, type RectPose, type Scene } from '@weasel-js/core';
import { createScene, scenePoseFrame, type DropVerdict, type LayoutStrategy } from '@weasel-js/core/engine';
import { PAGE_AForTests as PAGE_A, PAGE_BForTests as PAGE_B, pagedSceneForTests as pagedScene } from '@weasel-js/core/test-seams';
import { moveAction } from './action';

type AnyScene = Scene<unknown, string, unknown>;
const MODS = { alt: false, ctrl: false, meta: false, shift: false };
const L = asNodeId('l');
const C = asNodeId('c');
const FREE = asNodeId('free');
const G = asNodeId('g');
const box = (x: number, y: number, w = 10, h = 10): RectPose => ({ x, y, width: w, height: h });

/** Holds `ids` with the center of the first at `to`, then lets go: the reasons drawn, and the parents after. */
function hold(scene: AnyScene, ids: NodeId[], to: { x: number; y: number }, refusing: NodeId, releaseDrop?: () => []) {
  const layout = {
    snap: { pickTarget: () => null }, childPoses: () => new Map(), getDropTargets: () => [], reflowPoses: () => new Map(),
    ...(releaseDrop ? { releaseDrop } : {}),
  } as unknown as LayoutStrategy<unknown>;
  const world = scenePoseFrame(scene as never).world(ids[0]!) as RectPose;
  const from = { x: world.x + world.width / 2, y: world.y + world.height / 2 };
  const canDropInto = (parent: string): DropVerdict => (parent === refusing ? { refuse: 'full' } : true);
  const base = {
    world: from, modifiers: MODS,
    deps: { operands: { get: () => ids }, scene, canDropInto, layout: { getLayout: (id: string) => (id === L ? layout : null) } },
  };
  const invoker = moveAction.invoker!;
  if (invoker.timing !== 'ongoing') throw new Error('expected ongoing');
  const handle = invoker.start(base as unknown as InvocationCtx, {} as BindingOptions);
  const at = { ...base, world: to, drag: { start: from, current: to, delta: { x: to.x - from.x, y: to.y - from.y } } } as unknown as InvocationCtx;
  handle.onMove!(at);
  const reasons = [handle.overlay?.() ?? []].flat().flatMap((o) => (o.kind === 'reason' ? [o.text] : []));
  handle.onEnd!(at, 'commit');
  return { reasons, parents: ids.map((id) => scene.get(id)!.parent) };
}

function plain(): AnyScene {
  const scene = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  scene.add({ id: L, kind: 'group', layer: 'main', data: {}, pose: box(0, 0, 40, 40) });
  scene.add({ id: C, kind: 'mark', layer: 'main', parent: L, data: {}, pose: box(5, 5) });
  scene.add({ id: FREE, kind: 'mark', layer: 'main', data: {}, pose: box(5, 5) });
  scene.add({ id: G, kind: 'group', layer: 'main', data: {}, pose: box(100, 0, 50, 50) });
  return scene as unknown as AnyScene;
}

function paged(): AnyScene {
  const { scene } = pagedScene({ pasteboard: false });
  scene.add({ id: L, kind: 'group', layer: 'ink', parent: PAGE_A, pose: box(0, 0, 40, 40), data: {} });
  scene.add({ id: C, kind: 'mark', layer: 'ink', parent: L, pose: box(5, 10, 40, 10), data: {} });
  return scene as unknown as AnyScene;
}

describe('moveAction — a drag held outside its layout container', () => {
  it('draws the refusal of the plain group under it, once', () => {
    expect(hold(plain(), [C], { x: 125, y: 25 }, G)).toEqual({ reasons: ['full'], parents: [L] });
  });

  it('draws it for a drag of which only one node is leaving a layout', () => {
    expect(hold(plain(), [C, FREE], { x: 125, y: 25 }, G)).toEqual({ reasons: ['full'], parents: [L, null] });
  });

  it('draws the refusal of the page under it, once', () => {
    expect(hold(paged(), [C], { x: 160, y: 25 }, PAGE_B)).toEqual({ reasons: ['full'], parents: [L] });
  });

  it('draws none for a node its layout takes back', () => {
    expect(hold(paged(), [C], { x: 160, y: 25 }, PAGE_B, () => [])).toEqual({ reasons: [], parents: [L] });
  });
});
