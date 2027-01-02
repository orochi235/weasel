import { type RefObject, useMemo, useReducer, useRef, useSyncExternalStore } from 'react';
import { useElementTracking, watchResize } from '@weasel-js/react';
import { contentBoxOf } from './clientToCanvas';

/** An element's content-box size in CSS pixels. */
export interface ElementSize {
  width: number;
  height: number;
  /** Whether an element was measured: false while the ref holds none and before the first measurement, when the
   *  size reads `0 × 0` without saying the element is that size. A measured `0 × 0` is true. */
  measured: boolean;
}

/** How {@link useElementSize} commits a resize. */
export interface ElementSizeOptions {
  /** Render the caller with a new size inside the `ResizeObserver` callback, so the frame it resized in paints
   *  it. Only for a caller whose render lays out nothing outside the observed element: the browser delivers a
   *  resize it causes outside it only next frame, and reports the loop as an error. By default the size
   *  arrives a frame later. */
  beforePaint?: boolean;
  /** Change when the caller commits new layout constraints. A previous measurement is withheld until the
   *  element has been measured with the new layout. Use a stable value while the constraints are unchanged. */
  layoutKey?: object;
}

const INLINE_SIZE = { width: 0, height: 0 };

function measuredBox(target: HTMLElement): { width: number; height: number } {
  if (target.clientWidth === 0 && target.clientHeight === 0 &&
    target.ownerDocument.defaultView?.getComputedStyle(target).display === 'inline') return INLINE_SIZE;
  return contentBoxOf(target);
}

const UNMEASURED: ElementSize = { width: 0, height: 0, measured: false };

/** `useSyncExternalStore`'s view of an element's size, starting at `initial`: measured when subscribed, on each
 *  resize, and whenever `sync` finds the ref holding another element than the one it watches. */
function elementSizeStore(containerRef: RefObject<HTMLElement | null>, beforePaint: boolean, initial: ElementSize) {
  let size = initial;
  let el: HTMLElement | null = null;
  let document: Document | undefined;
  let unwatch: (() => void) | undefined;
  let pending: ReturnType<typeof setTimeout> | undefined;
  let changed: (() => void) | null = null;
  const measure = (target: HTMLElement | null): boolean => {
    // The content box, as the observer watches it, and not the client rect: an ancestor transform shows the
    // element larger or smaller without resizing what it lays out or paints in.
    if (target === null) {
      if (!size.measured) return false;
      size = UNMEASURED;
      return true;
    }
    const rect = measuredBox(target);
    if (size.measured && rect.width === size.width && rect.height === size.height) return false;
    size = { width: rect.width, height: rect.height, measured: true };
    return true;
  };
  const resized = (): void => {
    // A store update renders on a microtask, still inside the browser's resize loop; a task waits for it.
    if (beforePaint) { if (measure(el)) changed?.(); }
    else pending ??= setTimeout(() => { pending = undefined; if (measure(el)) changed?.(); }, 0);
  };
  /** Watch whatever the ref holds now. Returns whether the size moved. */
  const follow = (): boolean => {
    const next = containerRef.current;
    const nextDocument = next?.ownerDocument;
    if (next === el && nextDocument === document) return false;
    unwatch?.();
    el = next;
    document = nextDocument;
    unwatch = changed ? watchResize(el, resized) : undefined;
    return measure(el);
  };
  return {
    subscribe(onChange: () => void): () => void {
      changed = onChange;
      if (follow()) onChange();
      return () => {
        unwatch?.();
        unwatch = undefined;
        el = null;
        document = undefined;
        changed = null;
        clearTimeout(pending);
        pending = undefined;
      };
    },
    /** After a commit: an element mounted, swapped or gone since the subscription is watched from here. Before
     *  the subscription, which comes after paint, measures what the ref holds; true when the caller must render
     *  again to paint it. */
    sync(): boolean {
      if (changed) {
        if (follow()) changed();
        return false;
      }
      return measure(containerRef.current);
    },
    get: () => size,
  };
}

/** An element's content-box size in CSS px, inside its border, scrollbar and padding: `0 × 0` and not `measured`
 *  until it is mounted, and measured before the first frame that shows it.
 *  Re-measured whenever a `ResizeObserver` reports it resized, and when the ref
 *  comes to hold another element: after the caller's commits, and after a descendant's commit that swaps, mounts or
 *  removes the element, heard through DOM mutations. A ref reassigned with no DOM mutation waits for the caller's
 *  next commit. Non-replaced inline elements measure zero; use an inline-block or block to measure a text run. */
export function useElementSize(containerRef: RefObject<HTMLElement | null>, options?: ElementSizeOptions): ElementSize {
  const { beforePaint = false, layoutKey } = options ?? {};
  const last = useRef(UNMEASURED);
  // A new store starts from the size last rendered, so changing an option does not render 0 × 0 meanwhile.
  const store = useMemo(
    () => elementSizeStore(containerRef, beforePaint, layoutKey === undefined ? last.current : UNMEASURED),
    [containerRef, beforePaint, layoutKey],
  );
  const size = useSyncExternalStore(store.subscribe, store.get, store.get);
  const [, rerender] = useReducer((n: number) => n + 1, 0);
  // A ref says nothing when it changes, so every commit asks, and so does every DOM mutation that may have moved it.
  useElementTracking(containerRef, () => {
    last.current = size;
    if (store.sync()) rerender();
  });
  return size;
}
