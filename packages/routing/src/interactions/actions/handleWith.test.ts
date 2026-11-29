import { describe, expect, it, vi } from 'vitest';
import { handleWith } from './handleWith';
import type { InvocationCtx } from './invoker';

const ctx: InvocationCtx = { world: { x: 0, y: 0 }, modifiers: { alt: false, ctrl: false, meta: false, shift: false }, deps: {} };

describe('handleWith', () => {
  it('replaces a hook of a frozen handle', () => {
    const own = vi.fn();
    const over = vi.fn();
    const handle = handleWith(Object.freeze({ onMove: own, onEnd: () => {} }), { onMove: over });
    handle.onMove?.(ctx);
    expect(over).toHaveBeenCalledTimes(1);
    expect(own).not.toHaveBeenCalled();
    expect('onEnd' in handle).toBe(true);
    expect(Object.keys(handle)).toEqual(['onMove', 'onEnd']);
  });
});
