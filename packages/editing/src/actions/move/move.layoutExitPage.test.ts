/**
 * A layout child dragged out of its container in a paged scene lands by the
 * page rule: on the page under it, or, off every page with the pasteboard off,
 * back on its own page with part of it showing.
 */
import { describe, expect, it } from 'vitest';
import type { BindingOptions, InvocationCtx } from '@weasel-js/routing';
import { asNodeId, type RectPose } from '@weasel-js/core';
import { PAGE_AForTests as PAGE_A, PAGE_BForTests as PAGE_B, pagedSceneForTests as pagedScene } from '@weasel-js/core/test-seams';
import { createPageRun, createScene, type LayoutStrategy } from '@weasel-js/core/engine';
import { moveAction } from './action';

const MODS = { alt: false, ctrl: false, meta: false, shift: false };
const G = asNodeId('g');
const N = asNodeId('n');
const stack = { childPoses: () => new Map() } as unknown as LayoutStrategy<unknown>;

const P = asNodeId('p');

function release(dx: number, pasteboard: boolean, withPlain = false) {
  const { scene } = pagedScene({ pasteboard });
  scene.add({ id: G, kind: 'group', layer: 'ink', parent: PAGE_A, pose: { x: 0, y: 0, width: 40, height: 40 }, data: {} });
  scene.add({ id: N, kind: 'mark', layer: 'ink', parent: G, pose: { x: 5, y: 10, width: 20, height: 10 }, data: {} });
  scene.add({ id: P, kind: 'mark', layer: 'ink', parent: PAGE_A, pose: { x: 5, y: 30, width: 10, height: 10 }, data: {} });
  const from = { x: 15, y: 15 };
  const deps = { operands: { get: () => (withPlain ? [N, P] : [N]) }, scene, layout: { getLayout: (id: string) => (id === G ? stack : null) } };
  const base = { world: from, modifiers: MODS, deps };
  const invoker = moveAction.invoker!;
  if (invoker.timing !== 'ongoing') throw new Error('expected ongoing');
  const handle = invoker.start(base as unknown as InvocationCtx, { params: {} } as BindingOptions);
  const to = { x: from.x + dx, y: from.y };
  const at = { ...base, world: to, drag: { start: from, current: to, delta: { x: dx, y: 0 } } } as unknown as InvocationCtx;
  handle.onMove!(at);
  handle.onEnd!(at, 'commit');
  return withPlain ? scene.get(P)! : scene.get(N)!;
}

describe('moveAction — a layout child let go outside its container in a paged scene', () => {
  it('keeps one let go off every page on its page, with part of it on, with the pasteboard off', () => {
    const node = release(400, false);
    expect(node.parent).toBe(PAGE_A);
    expect((node.pose as RectPose).x).toBe(99);
  });

  it('lands one let go on another page on that page', () => {
    const node = release(150, false);
    expect(node.parent).toBe(PAGE_B);
    expect((node.pose as RectPose).x).toBe(45);
  });

  it('makes one let go off every page a root with the pasteboard on', () => {
    expect(release(400, true).parent).toBe(null);
  });

  it('lands a plain page child dragged beside it by the page rule too', () => {
    const plain = release(150, false, true);
    expect(plain.parent).toBe(PAGE_B);
  });

  it('keeps a plain page child dragged beside it off every page on its page, with part of it on', () => {
    const plain = release(400, false, true);
    expect(plain.parent).toBe(PAGE_A);
    expect((plain.pose as RectPose).x).toBeLessThan(400);
  });

  it('keeps its place among the page\'s children when the page itself has a layout and it lands back on it', () => {
    const { scene } = pagedScene({ pasteboard: false });
    scene.add({ id: P, kind: 'mark', layer: 'ink', parent: PAGE_A, pose: { x: 5, y: 30, width: 10, height: 10 }, data: {} });
    const before = [...scene.childrenOf(PAGE_A)];
    const first = before[0]!;
    const from = { x: 95, y: 15 };
    const deps = { operands: { get: () => [first] }, scene, layout: { getLayout: (id: string) => (id === PAGE_A ? stack : null) } };
    const base = { world: from, modifiers: MODS, deps };
    const invoker = moveAction.invoker!;
    if (invoker.timing !== 'ongoing') throw new Error('expected ongoing');
    const handle = invoker.start(base as unknown as InvocationCtx, { params: {} } as BindingOptions);
    const to = { x: from.x + 400, y: from.y };
    const at = { ...base, world: to, drag: { start: from, current: to, delta: { x: 400, y: 0 } } } as unknown as InvocationCtx;
    handle.onMove!(at);
    handle.onEnd!(at, 'commit');
    expect(scene.get(first)!.parent).toBe(PAGE_A);
    expect((scene.get(first)!.pose as RectPose).x).toBe(99);
    expect(scene.childrenOf(PAGE_A)).toEqual(before);
  });
});

describe('moveAction — layout children let go across pages on the pages\' own layer', () => {
  it('lands each by its own dragged box, not all on the page under the drop', () => {
    const scene = createScene<object, 'paper', RectPose>({ systemLayers: [{ id: 'paper' }] });
    createPageRun(scene, [{ id: PAGE_A, width: 100, height: 50 }, { id: PAGE_B, width: 100, height: 50 }], { direction: 'row', gap: 10 });
    const n1 = asNodeId('n1');
    const n2 = asNodeId('n2');
    scene.add({ id: G, kind: 'group', layer: 'paper', parent: PAGE_A, pose: { x: 0, y: 0, width: 100, height: 50 }, data: {} });
    scene.add({ id: n1, kind: 'mark', layer: 'paper', parent: G, pose: { x: 0, y: 10, width: 20, height: 10 }, data: {} });
    scene.add({ id: n2, kind: 'mark', layer: 'paper', parent: G, pose: { x: 80, y: 10, width: 20, height: 10 }, data: {} });
    const from = { x: 10, y: 15 };
    const deps = { operands: { get: () => [n1, n2] }, scene, layout: { getLayout: (id: string) => (id === G ? stack : null) } };
    const base = { world: from, modifiers: MODS, deps };
    const invoker = moveAction.invoker!;
    if (invoker.timing !== 'ongoing') throw new Error('expected ongoing');
    const handle = invoker.start(base as unknown as InvocationCtx, { params: {} } as BindingOptions);
    // The selection's center lands on page b; n1's box, at x 70..90, is still wholly on page a.
    const to = { x: from.x + 70, y: from.y };
    const at = { ...base, world: to, drag: { start: from, current: to, delta: { x: 70, y: 0 } } } as unknown as InvocationCtx;
    handle.onMove!(at);
    handle.onEnd!(at, 'commit');
    expect(scene.get(n1)!.parent).toBe(PAGE_A);
    expect(scene.get(n2)!.parent).toBe(PAGE_B);
  });
});
