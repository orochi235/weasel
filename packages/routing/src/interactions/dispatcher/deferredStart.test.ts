import { describe, expect, it, vi } from 'vitest';
import type { InvocationCtx, OngoingHandle } from '../actions/invoker';
import { deferredStart } from './deferredStart';

const moved = (x: number): InvocationCtx => ({
  world: { x, y: 0 }, screen: { x, y: 0 }, modifiers: { alt: false, ctrl: false, meta: false, shift: false }, deps: {},
  drag: { start: { x: 0, y: 0 }, current: { x, y: 0 }, delta: { x, y: 0 }, screenDelta: { x, y: 0 } },
});

describe('a drag held by its threshold', () => {
  it("leaves unsubscribed a listener that unsubscribes when the started handle's subscription tells it at once", () => {
    const off = vi.fn();
    const inner: OngoingHandle = { onMove: vi.fn(), subscribe: (changed) => { changed(); return off; } };
    const { handle } = deferredStart(() => inner, 5, vi.fn(), { x: 0, y: 0 });
    let unsubscribe: (() => void) | null = null;
    const listener = vi.fn(() => { unsubscribe?.(); });
    unsubscribe = handle.subscribe!(listener);
    handle.onMove!(moved(10));
    expect(listener).toHaveBeenCalledOnce();
    expect(off).toHaveBeenCalledOnce();
  });
});
