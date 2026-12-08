import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { LoupeLens } from './types';
import { useLensReport } from './useLensReport';

const lens: LoupeLens = {
  center: { x: 50, y: 50 },
  shows: { x: 50, y: 50 },
  width: 20,
  height: 20,
  factor: 4,
  shape: 'circle',
};

type Props = { onLens: ((l: LoupeLens | null) => void) | undefined; shown: LoupeLens | null };

describe('useLensReport', () => {
  it('tells a callback attached under a still lens the lens that shows', () => {
    const later = vi.fn();
    const { rerender } = renderHook(({ onLens, shown }: Props) => useLensReport(onLens, shown), {
      initialProps: { onLens: undefined, shown: lens } as Props,
    });
    rerender({ onLens: later, shown: lens });
    expect(later).toHaveBeenCalledWith(lens);
  });

  it('tells a replaced callback null and its replacement the lens, and later reports only to the new one', () => {
    const first = vi.fn();
    const second = vi.fn();
    const { rerender, unmount } = renderHook(
      ({ onLens, shown }: Props) => useLensReport(onLens, shown),
      { initialProps: { onLens: first, shown: lens } as Props },
    );
    expect(first).toHaveBeenLastCalledWith(lens);
    rerender({ onLens: second, shown: lens });
    expect(first).toHaveBeenLastCalledWith(null);
    expect(second).toHaveBeenLastCalledWith(lens);
    first.mockClear();
    unmount();
    expect(second).toHaveBeenLastCalledWith(null);
    expect(first).not.toHaveBeenCalled();
  });

  it('tells nobody anything when the callback changes with no lens up', () => {
    const first = vi.fn();
    const second = vi.fn();
    const { rerender } = renderHook(({ onLens, shown }: Props) => useLensReport(onLens, shown), {
      initialProps: { onLens: first, shown: null } as Props,
    });
    rerender({ onLens: second, shown: null });
    expect(first).not.toHaveBeenCalled();
    expect(second).not.toHaveBeenCalled();
  });
});
