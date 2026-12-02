import { describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useAnimator } from './useAnimator';
import type { AnimationHandle } from './types';

function mountAnimator() {
  const { result } = renderHook(() =>
    useAnimator({ now: () => 0, requestFrame: () => 1, cancelFrame: () => {} }),
  );
  return result.current;
}

describe('an onCancel that reaches back into the table', () => {
  it('eases back under its own cancelKey without retiring itself again', () => {
    const animator = mountAnimator();
    const onCancel = vi.fn(() => {
      animator.tween<number>({ cancelKey: 'k', from: 1, to: 0, ms: 100, onTick: () => {} });
    });
    animator.tween<number>({ cancelKey: 'k', from: 0, to: 1, ms: 100, onTick: () => {}, onCancel });
    animator.tween<number>({ cancelKey: 'k', from: 0, to: 2, ms: 100, onTick: () => {} });
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('cancels itself from its onCancel once', () => {
    const animator = mountAnimator();
    const onCancel = vi.fn(() => handle.cancel());
    const handle: AnimationHandle = animator.tween<number>({ from: 0, to: 1, ms: 100, onTick: () => {}, onCancel });
    handle.cancel();
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(animator.isActive()).toBe(false);
  });

  it('calls cancelAll from its onCancel once', () => {
    const animator = mountAnimator();
    const onCancel = vi.fn(() => animator.cancelAll());
    animator.tween<number>({ from: 0, to: 1, ms: 100, onTick: () => {}, onCancel });
    animator.cancelAll();
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(animator.isActive()).toBe(false);
  });
});
