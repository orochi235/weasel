import { useCallback, useLayoutEffect, useState } from 'react';
import { useLatest } from '@weasel-js/react';

/** How many writes an open menu's rows have made, and what a write calls once made. */
export function useMenuWrites(): readonly [writes: number, wrote: () => void] {
  const [writes, setWrites] = useState(0);
  return [writes, useCallback(() => setWrites((n) => n + 1), [])];
}

/**
 * Runs `redraw` once what an open menu's rows wrote has arrived, since a write can add or take away rows: on the
 * render after each of `writes`, and on any later one handing over other `values`, for a store that answers late.
 */
export function useRedrawOnWrite(writes: number, values: unknown, redraw: () => void): void {
  const redrawNow = useLatest(redraw);
  useLayoutEffect(() => {
    if (writes > 0) redrawNow.current();
  }, [writes, values, redrawNow]);
}
