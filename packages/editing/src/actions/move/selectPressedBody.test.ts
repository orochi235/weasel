import { describe, it, expect, vi } from 'vitest';
import type { ActionDeps, InvocationCtx } from '@weasel-js/routing';
import { createScene, asNodeId, type RectPose } from '@weasel-js/core/engine';
import { moveAction } from './action';
import { cloneAction } from '../clone/action';

const NO_MODS = { alt: false, ctrl: false, meta: false, shift: false };

/** Two nodes, `a` selected; a press on `b`, which the dispatcher's classifier calls unselected. */
function pressOnB() {
  const scene = createScene<unknown, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  for (const [id, x] of [['a', 0], ['b', 50]] as const) {
    scene.add({ id: asNodeId(id), kind: 'mark', layer: 'main', data: {}, pose: { x, y: 0, width: 10, height: 10 } });
  }
  let selected = ['a'];
  const selection = { get: () => selected, applyClick: vi.fn((id: string) => { selected = [id]; }) };
  const deps = {
    scene,
    selection,
    operands: { get: () => selected, set: vi.fn() },
    hitAt: () => ({ bodyTarget: 'unselected-body', id: 'b' }),
  } as unknown as ActionDeps;
  const ctx = {
    world: { x: 60, y: 5 }, modifiers: NO_MODS, deps,
    drag: { start: { x: 55, y: 5 }, current: { x: 60, y: 5 }, delta: { x: 5, y: 0 } },
  } as unknown as InvocationCtx;
  return { ctx, selection, operands: () => selected };
}

describe.each([['move', moveAction], ['clone', cloneAction]])('%s on an unselected body under a tool that does not select on press', (_name, action) => {
  it('selects the pressed node before it reads its operands', () => {
    const { ctx, selection, operands } = pressOnB();
    if (action.invoker?.timing !== 'ongoing') throw new Error('expected an ongoing invoker');
    action.invoker.start(ctx, undefined);
    expect(selection.applyClick).toHaveBeenCalledExactlyOnceWith('b', NO_MODS);
    expect(operands()).toEqual(['b']);
  });
});
