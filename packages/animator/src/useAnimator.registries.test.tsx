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
