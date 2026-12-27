import { createContext, useContext, useState, type ReactNode } from 'react';
import { useLatest } from '@weasel-js/react';

/** Whether a bar draws this cell out of sight, to measure it. */
const LaneContext = createContext(false);

/** Says whether a bar draws `children` in its lane, out of sight to measure, where nothing in them acts on a
 *  once-on-mount default and nothing they opened stays open. A lane around the bar holds what the bar draws too. */
export function BarLaneScope({ lane, children }: { lane: boolean; children: ReactNode }) {
  const outer = useContext(LaneContext);
  return <LaneContext.Provider value={outer || lane}>{children}</LaneContext.Provider>;
}

/** Whether a bar has this cell in its lane, out of sight. */
export const useInBarLane = (): boolean => useContext(LaneContext);

/** A default a component acts on once on mount, as a menu's `defaultOpen`: whether it is still to come, and setting it. */
export interface BarOnce {
  readonly pending: boolean;
  /** Spends it (false), or sets it to come again (true), as when what it opens loses its last row without the reader
   *  closing it. */
  set: (pending: boolean) => void;
}

/**
 * A once-on-mount default: `want` on the caller's mount, then pending until spent. A bar keeps its cells mounted as
 * they fold into More and come back, so it stays spent until the item leaves the bar. While the bar has the cell out of
 * sight to measure, it is never pending and setting it does nothing.
 */
export function useBarOnce(want: boolean): BarOnce {
  const lane = useLatest(useInBarLane());
  const [once] = useState((): BarOnce => {
    let pending = want;
    return {
      get pending() {
        return pending && !lane.current;
      },
      set(next) {
        if (!lane.current) pending = next;
      },
    };
  });
  return once;
}
