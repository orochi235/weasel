import { useEffect, useMemo, useRef } from 'react';

/** What a running drag holds: whether the thumb list changed length under it, which loses the drag. */
export interface RecountWatch {
  lost: boolean;
}

/**
 * Watches the thumb list's length for a drag. `watch()` at a drag's start returns a flag that turns `lost` once a
 * render passes a list of another length, as when the caller deletes a thumb mid-drag; `unwatch()` at its end.
 */
export function useRecountWatch(count: number) {
  const live = useRef<(RecountWatch & { count: number }) | null>(null);
  useEffect(() => {
    const w = live.current;
    if (w && w.count !== count) w.lost = true;
  }, [count]);
  return useMemo(() => ({
    watch: (): RecountWatch => {
      const w = { count, lost: false };
      live.current = w;
      return w;
    },
    unwatch: () => { live.current = null; },
  }), [count]);
}
