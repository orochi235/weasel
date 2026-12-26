import { useLayoutEffect, useRef, type RefObject } from 'react';
import { trackElement } from './elementRoots';
import { useLatest } from './useLatest';

/**
 * Calls `reconcile` after each commit of the calling component, with `false`, and whenever the element `ref` holds
 * changes without one, with `true`: a descendant's commit that swaps, mounts or removes the element is heard through
 * DOM mutations in the roots the element is known to be in, one shared observer per root. A ref reassigned with no DOM
 * mutation, or a first element in a document nothing watches yet, waits for the caller's next commit.
 */
export function useElementTracking<E extends Element>(
  ref: RefObject<E | null>,
  reconcile: (rootsChanged: boolean) => void,
): void {
  const latestRef = useLatest(ref);
  const latestReconcile = useLatest(reconcile);
  const tracker = useRef<ReturnType<typeof trackElement> | null>(null);
  useLayoutEffect(() => {
    const tracking = trackElement(() => latestRef.current.current, () => latestReconcile.current(true));
    tracker.current = tracking;
    return () => {
      tracking.stop();
      tracker.current = null;
    };
  }, [latestRef, latestReconcile]);
  useLayoutEffect(() => {
    tracker.current?.sync();
    reconcile(false);
  });
}
