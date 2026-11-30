/**
 * Alt-drag clone copies the operands less pages and the page run, as duplicate does.
 */
import { describe, it, expect } from 'vitest';
import { createScene } from '@weasel-js/core/engine';
import { asNodeId, type NodeId, type RectPose, type Scene } from '@weasel-js/core';
import type { InvocationCtx } from '@weasel-js/routing';
import { cloneAction } from './action';

const PAGE = asNodeId('page');
const A = asNodeId('a');

function makeScene(): Scene<unknown, string, unknown> {
  const scene = createScene<unknown, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  scene.add({ id: PAGE, kind: 'group', layer: 'main', data: {}, pose: { x: 0, y: 0, width: 500, height: 500 }, page: {} } as never);
  scene.add({ id: A, kind: 'mark', layer: 'main', parent: PAGE, data: {}, pose: { x: 10, y: 10, width: 20, height: 20 } });
  return scene as unknown as Scene<unknown, string, unknown>;
}

function ctxAt(scene: Scene<unknown, string, unknown>, selected: NodeId[], dx: number): InvocationCtx {
  return {
    world: { x: dx, y: 0 },
    screen: { x: 0, y: 0 },
    modifiers: { alt: true, ctrl: false, meta: false, shift: false },
    deps: { operands: { get: () => selected, set: () => {} }, scene },
    drag: { start: { x: 0, y: 0 }, current: { x: dx, y: 0 }, delta: { x: dx, y: 0 } },
  } as unknown as InvocationCtx;
}

function start(scene: Scene<unknown, string, unknown>, selected: NodeId[]) {
  const invoker = cloneAction.invoker!;
  if (invoker.timing !== 'ongoing') throw new Error('expected ongoing');
  return invoker.start(ctxAt(scene, selected, 0), undefined);
}

describe('cloneAction with page structure among the operands', () => {
  it('copies the content and not the page', () => {
    const scene = makeScene();
    const handle = start(scene, [PAGE, A]);
    handle.onMove!(ctxAt(scene, [PAGE, A], 100));
    handle.onEnd!(ctxAt(scene, [PAGE, A], 100), 'commit');

    expect(scene.roots).toEqual([PAGE]);
    const kids = scene.childrenOf(PAGE);
    expect(kids).toHaveLength(2);
    const copy = scene.get(kids.find((id) => id !== A)!)!;
    expect(copy.kind).toBe('mark');
    expect((copy.pose as RectPose).x).toBe(110);
  });

  it('hands the drag on with only a page selected', () => {
    const scene = makeScene();
    expect(start(scene, [PAGE])).toEqual({});
  });
});
