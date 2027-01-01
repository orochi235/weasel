import { describe, expect, it, vi } from 'vitest';
import type { InvocationCtx } from '@weasel-js/routing';
import { createViewMarkerDragAction, viewMarkerAffordance } from './viewMarkerDrag';

const startWith = (affordance: unknown) => {
  const invoker = createViewMarkerDragAction().invoker;
  if (!invoker || invoker.timing !== 'ongoing') throw new Error('expected ongoing');
  const ctx = { world: { x: 0, y: 0 }, drag: { start: { x: 0, y: 0 }, current: { x: 5, y: 5 }, affordance } };
  return { handle: invoker.start(ctx as unknown as InvocationCtx, undefined), ctx: ctx as unknown as InvocationCtx };
};

it('finishes at the release position and ignores cancellation coordinates', () => {
  const moveTo = vi.fn();
  const { handle, ctx } = startWith(viewMarkerAffordance({ markerId: 'm', moveTo }));
  handle.onEnd?.(ctx, 'cancel');
  expect(moveTo).not.toHaveBeenCalled();
  handle.onEnd?.(ctx, 'commit');
  expect(moveTo).toHaveBeenCalledWith({ x: 5, y: 5 });
});

describe('the view marker drag', () => {
  it('moves the grabbed marker', () => {
    const moveTo = vi.fn();
    const { handle, ctx } = startWith(viewMarkerAffordance({ markerId: 'm', moveTo }));
    handle.onMove!(ctx);
    expect(moveTo).toHaveBeenCalledWith({ x: 5, y: 5 });
  });

  it('declines a press whose affordance holds no marker grab', () => {
    expect(startWith({ kind: 'handle', payload: { handle: 'center' } }).handle).toEqual({});
    expect(startWith({ kind: 'layer:view-marker:m', payload: { handle: 'center' } }).handle).toEqual({});
    expect(startWith(undefined).handle).toEqual({});
  });
});

it('retries the release position after a move declined by the writer', () => {
  const moveTo = vi.fn().mockReturnValueOnce(false).mockReturnValueOnce(true);
  const { handle, ctx } = startWith(viewMarkerAffordance({ markerId: 'm', moveTo }));
  handle.onMove?.(ctx);
  handle.onEnd?.(ctx, 'commit');
  expect(moveTo).toHaveBeenCalledTimes(2);
});
