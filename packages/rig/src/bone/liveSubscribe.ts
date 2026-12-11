import { useLayoutEffect, useState } from 'react';

type Subscribe = (listener: () => void) => () => void;

/** A subscription that forwards to `source`, moving every listener to the new source when it changes. */
export function createLiveSubscribe(source: Subscribe | undefined): {
  subscribe: Subscribe;
  setSource(next: Subscribe | undefined): void;
} {
  let current = source;
  const live = new Set<{ fn: () => void; off: (() => void) | undefined }>();
  return {
    subscribe(fn) {
      const entry = { fn, off: current?.(fn) };
      live.add(entry);
      return () => {
        if (!live.delete(entry)) return;
        entry.off?.();
      };
    },
    setSource(next) {
      if (next === current) return;
      current = next;
      for (const entry of live) {
        entry.off?.();
        entry.off = next?.(entry.fn);
      }
      // What the old source answered may differ from the new one's. A listener an earlier one let go of hears nothing.
      for (const entry of [...live]) if (live.has(entry)) entry.fn();
    },
  };
}

/** A stable subscription that follows `source` across renders: one given or changed after mount is listened to, and
 *  every listener called, so a caller keeps `source` stable. */
export function useLiveSubscribe(source: Subscribe | undefined): Subscribe {
  const [live] = useState(() => createLiveSubscribe(source));
  useLayoutEffect(() => live.setSource(source), [live, source]);
  return live.subscribe;
}
