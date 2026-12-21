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
  const selection = { get: () => selected, set: (ids: string[]) => { selected = ids; }, applyClick: vi.fn((id: string) => { selected = [id]; }) };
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

  it('selects nothing for a press on an affordance, which the body under it does not own', () => {
    const { ctx, selection, operands } = pressOnB();
    if (action.invoker?.timing !== 'ongoing') throw new Error('expected an ongoing invoker');
    const onMarker = { ...ctx, drag: { ...ctx.drag, affordance: { kind: 'layer:markers', owner: 'markers', strength: 'shared' } } } as unknown as InvocationCtx;
    action.invoker.start(onMarker, undefined);
    expect(selection.applyClick).not.toHaveBeenCalled();
    expect(operands()).toEqual(['a']);
  });
});

describe('a start that declines after selecting the pressed body', () => {
  it('puts the selection back, leaving the drag to the next candidate as it found it', () => {
    const { ctx, selection, operands } = pressOnB();
    // Operands of their own, empty, so the clone declines after the press has been selected.
    const declining = { ...ctx, deps: { ...ctx.deps, operands: { get: () => [], set: vi.fn() } } } as unknown as InvocationCtx;
    if (cloneAction.invoker?.timing !== 'ongoing') throw new Error('expected an ongoing invoker');
    expect(cloneAction.invoker.start(declining, undefined)).toEqual({});
    expect(selection.applyClick).toHaveBeenCalledOnce();
    expect(operands()).toEqual(['a']);
  });

  it.each([['move', moveAction], ['clone', cloneAction]])('puts the selection back when %s throws while starting', (_name, action) => {
    const { ctx, selection, operands } = pressOnB();
    const invoker = action.invoker;
    if (invoker?.timing !== 'ongoing') throw new Error('expected an ongoing invoker');
    const throwing = { onStart: () => { throw new Error('behavior failed'); } };
    expect(() => invoker.start(ctx, { behaviors: [throwing] } as never)).toThrow('behavior failed');
    expect(selection.applyClick).toHaveBeenCalledOnce();
    expect(operands()).toEqual(['a']);
  });
});
