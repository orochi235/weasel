import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { CameraView, ZoomRange } from './CameraInput';

/** Listeners a camera tells when its zoom range moves. */
export interface RangeChanges {
  subscribe(fn: () => void): () => void;
}

/**
 * Tells the returned listeners after a commit that moved `range()`'s min or max, for a camera whose limits arrive
 * as props: `zoomRange` reads them from a ref the commit writes, so a render beside the camera can read them a
 * change late, and only a notice after the commit puts that right. A commit that leaves both where they were tells
 * no one.
 */
export function useRangeChanges(range: () => ZoomRange): RangeChanges {
  const [changes] = useState(() => {
    const listeners = new Set<() => void>();
    return {
      listeners,
      subscribe(fn: () => void): () => void {
        listeners.add(fn);
        return () => listeners.delete(fn);
      },
    };
  });
  const last = useRef<ZoomRange | null>(null);
  useEffect(() => {
    const { min, max } = range();
    const was = last.current;
    last.current = { min, max };
    if (was && (was.min !== min || was.max !== max)) for (const fn of [...changes.listeners]) fn();
  });
  return changes;
}

const noSubscribe = (): (() => void) => () => {};
const NONE = (): number => Number.NaN;

/** `camera`'s zoom range, read again whenever it says the range moved; `undefined` with no camera. Each limit is
 *  its own snapshot, since `zoomRange` hands out a fresh object on every call. */
export function useZoomRange(camera: CameraView | null | undefined): ZoomRange | undefined {
  const subscribe = camera?.subscribe ?? noSubscribe;
  const min = useSyncExternalStore(subscribe, camera ? () => camera.zoomRange().min : NONE, NONE);
  const max = useSyncExternalStore(subscribe, camera ? () => camera.zoomRange().max : NONE, NONE);
  return camera ? { min, max } : undefined;
}
