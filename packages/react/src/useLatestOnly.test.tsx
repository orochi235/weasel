import { render, renderHook } from '@testing-library/react';
import { Activity, StrictMode, useEffect, useLayoutEffect } from 'react';
import { describe, expect, it } from 'vitest';
import { Hideable } from './testing/hideable';
import { useLatestOnly } from './useLatestOnly';

let ticket: (() => boolean) | null = null;
let seen: boolean[] = [];

function Owner(): null {
  const latest = useLatestOnly();
  useEffect(() => { ticket = latest.take(); }, [latest]);
  return null;
}

function Sibling({ tick }: { tick: number }): null {
  useLayoutEffect(() => { if (tick > 0 && ticket) seen.push(ticket()); }, [tick]);
  return null;
}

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
    ticket = null;
    seen = [];
    const { rerender } = render(<><Owner /><Sibling tick={0} /></>);
    rerender(<Sibling tick={1} />);
    expect(seen).toEqual([false]);
  });

  it('holds a ticket while a Suspense boundary hides its owner, until the owner unmounts', () => {
    ticket = null;
    const { rerender } = render(<Hideable hidden={false}><Owner /></Hideable>);
    const mine = ticket as unknown as () => boolean;
    rerender(<Hideable hidden><Owner /></Hideable>);
    expect(mine()).toBe(true);
    rerender(<Hideable hidden={false}><Owner /></Hideable>);
    expect(mine()).toBe(true);
    rerender(<Hideable hidden><Owner /></Hideable>);
    rerender(<></>);
    expect(mine()).toBe(false);
  });

  it('holds a ticket while an Activity hides its owner', () => {
    ticket = null;
    const { rerender } = render(<Activity mode="visible"><Owner /></Activity>);
    const mine = ticket as unknown as () => boolean;
    rerender(<Activity mode="hidden"><Owner /></Activity>);
    expect(mine()).toBe(true);
  });
});
