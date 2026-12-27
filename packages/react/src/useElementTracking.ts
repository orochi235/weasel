import { useLayoutEffect, useRef, type RefObject } from 'react';
import { trackElement } from './elementRoots';
import { useLatest } from './useLatest';

/**
 * Calls `reconcile` once after each commit of the calling component, and whenever the element `ref` holds changes
 * without one. It is handed `true` when the element, or the roots it is laid out in, changed since the last call, as on the
 * first commit that finds one, and `false` for a commit that changed neither. A descendant's commit that swaps, mounts or removes the element is heard through
 * DOM mutations and slot changes in the roots the element is known to be in, one shared observer per root. A ref reassigned with no DOM
 * mutation, or a first element in a document nothing watches yet, waits for the caller's next commit.
 */
export function useElementTracking<E extends Element>(
  ref: RefObject<E | null>,
  reconcile: (rootsChanged: boolean) => void,
): void {
  const latestRef = useLatest(ref);
  const latestReconcile = useLatest(reconcile);
  const tracker = useRef<ReturnType<typeof trackElement> | null>(null);
  /** What the tracker reported while an owner commit syncs it; null outside one. */
  const commit = useRef<{ changed: boolean } | null>(null);
  useLayoutEffect(() => {
    const tracking = trackElement(() => latestRef.current.current, () => {
      if (commit.current) commit.current.changed = true;
      else latestReconcile.current(true);
    });
    tracker.current = tracking;
    return () => {
      tracking.stop();
      tracker.current = null;
    };
  }, [latestRef, latestReconcile]);
  useLayoutEffect(() => {
    const synced = { changed: false };
    commit.current = synced;
    tracker.current?.sync();
    commit.current = null;
    reconcile(synced.changed);
  });
}
