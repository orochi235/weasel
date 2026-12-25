import { useCallback, useRef } from 'react';
import { useVisibleRaf, type VisibleRafTarget } from '@weasel-js/react';
import { createEdgeAutoScroll, type EdgeAutoScroll, type EdgeAutoScrollOptions } from '@weasel-js/ui-input';

/** One drag's edge scroll, from {@link useEdgeAutoScroll}. */
export interface EdgeAutoScrollRun {
  /** The pointer moved: scroll while it pushes an edge. Call it after every move; it starts frames only as needed. */
  poke(): void;
  /** The drag ended, however it did: stop scrolling, and leave every box where it is. */
  stop(): void;
}

/** Starts one drag's edge scroll. A second start stops the first. */
export type StartEdgeAutoScroll = (opts: EdgeAutoScrollOptions) => EdgeAutoScrollRun;

/**
 * Runs a drag's edge scroll (`createEdgeAutoScroll`) on a frame loop behind `useVisibleRaf`, gated on `target`, and
 * rebased when the loop resumes so time spent hidden scrolls nothing. Any drag can run it; give it the boxes
 * `edgeScrollBoxes` finds for the element it drags in. One drag at a time.
 */
export function useEdgeAutoScroll(target?: VisibleRafTarget): StartEdgeAutoScroll {
  const driver = useRef<EdgeAutoScroll | null>(null);
  const loop = useVisibleRaf(
    (time, raf) => { if (driver.current?.frame(time)) raf.request(); },
    { target, phase: 'update', onResume: () => driver.current?.rebase() },
  );
  const { request, cancel } = loop;
  return useCallback((opts) => {
    const own = createEdgeAutoScroll(opts);
    driver.current = own;
    return {
      poke: () => { if (driver.current === own) request(); },
      stop: () => {
        if (driver.current !== own) return;
        driver.current = null;
        cancel();
      },
    };
  }, [request, cancel]);
}
