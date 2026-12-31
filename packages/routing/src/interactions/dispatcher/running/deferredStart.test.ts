import { describe, expect, it, vi } from 'vitest';
import { createEmitter } from '@weasel-js/registry';
import type { InvocationCtx, OngoingHandle } from '../../actions/invoker';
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

  it('feeds the crossing move before a move reentered from subscribe', () => {
    const inner = {
      onMove: vi.fn((_ctx: InvocationCtx) => {}),
      subscribe: (changed: () => void) => { changed(); return () => {}; },
    };
    const { handle } = deferredStart(() => inner, 5, vi.fn(), { x: 0, y: 0 });
    handle.subscribe!(() => { handle.onMove!(moved(20)); });
    handle.onMove!(moved(10));
    expect(inner.onMove.mock.calls.map(([ctx]) => ctx.world.x)).toEqual([10, 20]);
  });

  it.each(['before', 'after'] as const)('keeps a listener subscribed twice %s the start until both subscriptions end', (when) => {
    const changes = createEmitter();
    const { handle } = deferredStart(() => ({ onMove: vi.fn(), subscribe: changes.subscribe }), 5, vi.fn(), { x: 0, y: 0 });
    const listener = vi.fn();
    if (when === 'after') handle.onMove!(moved(10));
    const first = handle.subscribe!(listener);
    const second = handle.subscribe!(listener);
    if (when === 'before') {
      first();
      handle.onMove!(moved(10));
    } else first();
    changes.emit();
    expect(listener).toHaveBeenCalledOnce();
    first();
    second();
    expect(changes.size).toBe(0);
  });
});
