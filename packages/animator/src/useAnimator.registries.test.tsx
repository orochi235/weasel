/** useAnimator's override registries: made once per mount, not once per render. */
import { describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';

const made = vi.hoisted(() => ({ color: 0, trim: 0 }));

vi.mock('./colorRegistry', async (importOriginal) => {
  const real = await importOriginal<typeof import('./colorRegistry')>();
  return { ...real, createColorOverrideRegistry: () => { made.color++; return real.createColorOverrideRegistry(); } };
});
vi.mock('./trimRegistry', async (importOriginal) => {
  const real = await importOriginal<typeof import('./trimRegistry')>();
  return { ...real, createTrimOverrideRegistry: () => { made.trim++; return real.createTrimOverrideRegistry(); } };
});

const { useAnimator } = await import('./useAnimator');

describe('useAnimator override registries', () => {
  it('makes each registry once however often the host renders', () => {
    const { result, rerender } = renderHook(() => useAnimator({ requestFrame: () => 1, cancelFrame: () => {} }));
    const first = result.current;
    for (let i = 0; i < 5; i++) rerender();
    expect(result.current).toBe(first);
    expect(made).toEqual({ color: 1, trim: 1 });
  });
});

describe('useAnimator unmounting', () => {
  it('clears both registries though an animation it cancels throws', () => {
    const { result, unmount } = renderHook(() => useAnimator({ now: () => 0, requestFrame: () => 1, cancelFrame: () => {} }));
    const animator = result.current;
    animator.tween({ from: 0, to: 1, ms: 1000, onTick: () => {}, onCancel: () => { throw new Error('bad cancel'); } });
    animator.colorOverrides.set('n', 'fill', [1, 0, 0, 1]);
    animator.trimOverrides.set('n', { start: 0, end: 0.5 });
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      expect(() => unmount()).toThrow('bad cancel');
    } finally {
      quiet.mockRestore();
    }
    expect(animator.colorOverrides.get('n', 'fill')).toBeUndefined();
    expect(animator.trimOverrides.get('n')).toBeUndefined();
  });
});
