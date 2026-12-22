import type { RefObject } from 'react';
import { heldPointers } from '@weasel-js/gestures';
import { useLatest } from '@weasel-js/react';
import { createPart } from '@weasel-js/registry';
import { usePointerContext, type PointerWorldPos } from '@weasel-js/routing/react';
import { useElementEffect } from './useElementEffect';

/** The stores an event has been published to: the innermost surface hears it first, and those around it leave it. */
const publishedTo = createPart((_event: PointerEvent) => new Set<object>());

/** Where a client point is in the world and which view it is over, or `null`
 *  when there is no answer yet (the surface has not mounted its camera). */
export type LocatePointer = (
  pointerId: number,
  clientX: number,
  clientY: number,
) => NonNullable<PointerWorldPos> | null;

/**
 * Publishes the pointer over `elementRef` into the pointer store in scope, as
 * `locate` places it. A pointer pressed on the element keeps publishing once
 * it leaves, so a drag that runs off the edge still reports where it is until
 * it is released. A pointer that leaves with nothing held, or is released
 * or canceled outside (off the window included), clears the store, unless
 * another publisher has set it since, and so does the element unmounting or
 * being swapped. No-op with no provider in scope.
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
    // What the store holds from this publisher: by identity, since two views with no registry both have a null view
    // id. The store holds a copy of what is set, so it is read back; a set the store ignored as unchanged keeps it.
    let mine: PointerWorldPos = null;
    let mineId: number | null = null;
    const publish = (e: PointerEvent): void => {
      const stores = publishedTo(e);
      if (stores.has(store)) return;
      const at = locateRef.current(e.pointerId, e.clientX, e.clientY);
      if (!at) return;
      stores.add(store);
      const before = store.getVersion();
      store.set(at);
      if (store.getVersion() !== before) {
        mine = store.get();
      } else if (store.get() !== mine) {
        mine = null;
      }
      mineId = mine === null ? null : e.pointerId;
    };
    const held = heldPointers(el);
    const clear = (): void => {
      if (mine && store.get() === mine) store.set(null);
      mine = null;
      mineId = null;
    };
    // Whether a held pointer has left the element since it last moved over it.
    const outside = new Set<number>();
    const onMove = (e: PointerEvent): void => {
      outside.delete(e.pointerId);
      publish(e);
    };
    const onLeave = (e: PointerEvent): void => {
      if (!held.has(e.pointerId)) {
        if (mineId === e.pointerId) clear();
        return;
      }
      outside.add(e.pointerId);
      publish(e);
    };
    // A press that left the element ends with no leave to follow: released, canceled, or let go
    // off the window, which the held set learns of from the next move with no button down.
    const unheld = held.subscribe(() => {
      for (const id of outside) {
        if (held.has(id)) continue;
        outside.delete(id);
        if (id === mineId) clear();
      }
    });
    // The element's own listener has the moves that still target it; other pointers' moves are not this view's.
    const onDocMove = (e: PointerEvent): void => {
      if (!held.has(e.pointerId) || el.contains(e.target as Node | null)) return;
      outside.add(e.pointerId);
      publish(e);
    };
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerleave', onLeave);
    const doc = el.ownerDocument;
    doc.addEventListener('pointermove', onDocMove);
    return () => {
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerleave', onLeave);
      doc.removeEventListener('pointermove', onDocMove);
      unheld();
      held.release();
      clear();
    };
  }, [store, locateRef]);
}
