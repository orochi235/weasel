import { useLayoutEffect, useRef, type RefObject } from 'react';
import { trackElement } from './elementRoots';
import { useLatest } from './useLatest';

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
