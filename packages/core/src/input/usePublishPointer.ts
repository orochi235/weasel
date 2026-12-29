import type { RefObject } from 'react';
import { useLatest } from '@weasel-js/react';
import { usePointerContext, type PointerWorldPos } from '@weasel-js/routing/react';
import { arbiterOf } from './pointerArbiter';
import { useElementEffect } from './useElementEffect';

/** Where a client point is in the world and which view it is over, or `null`
 *  when no world point is there: an area the surface does not map, or a surface
 *  whose camera has not mounted. A `null` clears what this pointer published.
 *  A release resolves at the cursor without any press pin. */
export type LocatePointer = (
  pointerId: number,
  clientX: number,
  clientY: number,
  released?: boolean,
) => NonNullable<PointerWorldPos> | null;

/**
 * Publishes the pointer over `elementRef` into the pointer store in scope, as
 * `locate` places it. A pointer pressed on the element keeps publishing once
 * it leaves, so a drag that runs off the edge still reports where it is until
 * it is released, even over another surface publishing into the same store:
 * the innermost surface holding a pointer publishes it, and the innermost
 * surface under a pointer nobody holds publishes that. One released over the
 * surface that published it stays, at the release point. A pointer that leaves
 * with nothing held, or is released off the surface that published it, clears
 * the store, as does a cancel anywhere, unless another publisher or writer has
 * set it since; so does the element unmounting, being swapped, or moving to
 * another document. No-op with no provider in scope.
 *
 * `locate` is read on each event, so it need not be stable. The ref is read
 * after every render, so an element that mounts later or is swapped is followed.
 */
export function usePublishPointer(
  elementRef: RefObject<HTMLElement | null>,
  locate: LocatePointer,
): void {
  const store = usePointerContext();
  const locateRef = useLatest(locate);
  useElementEffect(() => (store ? elementRef.current : null), (el) => {
    if (!store) return;
    return arbiterOf(store).add(el, (e, released) => locateRef.current(e.pointerId, e.clientX, e.clientY, released));
  }, [store, locateRef]);
}
