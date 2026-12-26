import { createEmitter } from '@weasel-js/registry';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { CameraView, ZoomRange } from './CameraInput';

/** Listeners a camera tells when its zoom range moves. */
export interface RangeChanges {
  subscribe(fn: () => void): () => void;
}

/**
 * Tells the returned listeners after a commit that moved `range()`'s min or max, or `basis()`, for a camera whose
 * limits arrive as props: `zoomRange` reads them from a ref the commit writes, so a render beside the camera can read
 * them a change late, and only a notice after the commit puts that right. `basis` is anything else the camera's zoom
 * readings are measured by, such as the axis it reads its zoom along, compared by identity. A commit that leaves all
 * of them where they were tells no one.
 */
export function useRangeChanges(range: () => ZoomRange, basis?: () => unknown): RangeChanges {
  const [changes] = useState(createEmitter);
  const last = useRef<{ min: number; max: number; basis: unknown } | null>(null);
  useEffect(() => {
    const { min, max } = range();
    const now = { min, max, basis: basis?.() };
    const was = last.current;
    last.current = now;
    if (was && (was.min !== min || was.max !== max || !Object.is(was.basis, now.basis)))
      changes.emit();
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

const noZoom = (): null => null;

/** What `camera` reads as its zoom on `drawn` (`zoomOf`), read again whenever it says its view or range moved;
 *  `null` with no camera. A camera that keeps its own view changes its zoom with no render of the trial. */
export function useCameraZoom(
  camera: CameraView | null | undefined,
  drawn: unknown,
): number | null {
  const read = camera ? () => camera.zoomOf(drawn) : noZoom;
  return useSyncExternalStore(camera?.subscribe ?? noSubscribe, read, read);
}
