import { useCallback, useLayoutEffect, useState } from 'react';
import { useLatest } from '@weasel-js/react';

/**
 * Runs `redraw` once what an open menu's rows wrote has arrived, since a write can add or take away rows: on the
 * render after each write, and on any later one handing over other `values`, for a store that answers late. Returns
 * what a write calls.
 */
export function useRedrawOnWrite(values: unknown, redraw: () => void): () => void {
  const [writes, setWrites] = useState(0);
  const redrawNow = useLatest(redraw);
  useLayoutEffect(() => {
    if (writes > 0) redrawNow.current();
  }, [writes, values, redrawNow]);
  return useCallback(() => setWrites((n) => n + 1), []);
}
