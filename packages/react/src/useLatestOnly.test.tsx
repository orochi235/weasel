import { render, renderHook } from '@testing-library/react';
import { StrictMode, useEffect, useLayoutEffect } from 'react';
import { describe, expect, it } from 'vitest';
import { useLatestOnly } from './useLatestOnly';

describe('useLatestOnly', () => {
  it('keeps one Latest across renders, holding a ticket taken after StrictMode remounts', () => {
    const { result, rerender } = renderHook(() => useLatestOnly(), { wrapper: StrictMode });
    const first = result.current;
    rerender();
    expect(result.current).toBe(first);
    expect(first.take()()).toBe(true);
  });

  it('retires a ticket still out when the component unmounts', () => {
    const { result, unmount } = renderHook(() => useLatestOnly());
    const mine = result.current.take();
    unmount();
    expect(mine()).toBe(false);
  });

  it('retires a ticket before a surviving sibling\'s layout effects in the commit that removes its owner', () => {
    let ticket: (() => boolean) | null = null;
    const seen: boolean[] = [];
    function Owner(): null {
      const latest = useLatestOnly();
      useEffect(() => { ticket = latest.take(); }, [latest]);
      return null;
    }
    function Sibling({ tick }: { tick: number }): null {
      useLayoutEffect(() => { if (tick > 0 && ticket) seen.push(ticket()); }, [tick]);
      return null;
    }
    const { rerender } = render(<><Owner /><Sibling tick={0} /></>);
    rerender(<Sibling tick={1} />);
    expect(seen).toEqual([false]);
  });
});
