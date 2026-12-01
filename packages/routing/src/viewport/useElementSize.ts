import { type RefObject, useLayoutEffect, useMemo, useReducer, useRef, useSyncExternalStore } from 'react';
import { watchResize } from '@weasel-js/react';
import { contentBoxOf } from './clientToCanvas';

/** An element's content-box size in CSS pixels. */
export interface ElementSize {
  width: number;
  height: number;
}

/** How {@link useElementSize} commits a resize. */
export interface ElementSizeOptions {
  /** Render the caller with a new size inside the `ResizeObserver` callback, so the frame it resized in paints
   *  it. Only for a caller whose render lays out nothing outside the observed element: the browser delivers a
   *  resize it causes outside it only next frame, and reports the loop as an error. By default the size
   *  arrives a frame later. */
  beforePaint?: boolean;
}

const UNMEASURED: ElementSize = { width: 0, height: 0 };

/** `useSyncExternalStore`'s view of an element's size, starting at `initial`: measured when subscribed, on each
 *  resize, and whenever `sync` finds the ref holding another element than the one it watches. */
function elementSizeStore(containerRef: RefObject<HTMLElement | null>, beforePaint: boolean, initial: ElementSize) {
  let size = initial;
  let el: HTMLElement | null = null;
  let unwatch: (() => void) | undefined;
  let pending: ReturnType<typeof setTimeout> | undefined;
  let changed: (() => void) | null = null;
  const measure = (target = el): boolean => {
    // The content box, as the observer watches it, and not the client rect: an ancestor transform shows the
    // element larger or smaller without resizing what it lays out or paints in.
    const rect = target ? contentBoxOf(target) : UNMEASURED;
    if (rect.width === size.width && rect.height === size.height) return false;
    size = { width: rect.width, height: rect.height };
    return true;
  };
  const resized = (): void => {
    // A store update renders on a microtask, still inside the browser's resize loop; a task waits for it.
    if (beforePaint) { if (measure()) changed?.(); }
    else pending ??= setTimeout(() => { pending = undefined; if (measure()) changed?.(); }, 0);
  };
  /** Watch whatever the ref holds now. Returns whether the size moved. */
  const follow = (): boolean => {
    const next = containerRef.current;
    if (next === el) return false;
    unwatch?.();
    el = next;
    unwatch = changed ? watchResize(el, resized) : undefined;
    return measure();
  };
  return {
    subscribe(onChange: () => void): () => void {
      changed = onChange;
      if (follow()) onChange();
      return () => {
        unwatch?.();
        unwatch = undefined;
        el = null;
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
      return containerRef.current !== null && measure(containerRef.current);
    },
    get: () => size,
  };
}

/** An element's content-box size in CSS px, inside its border and padding: `0 × 0` until it is mounted, and
 *  measured before the first frame that shows it.
 *  Re-measured whenever a `ResizeObserver` reports it resized, and when the ref
 *  comes to hold another element. */
export function useElementSize(containerRef: RefObject<HTMLElement | null>, options?: ElementSizeOptions): ElementSize {
  const beforePaint = options?.beforePaint ?? false;
  const last = useRef(UNMEASURED);
  // A new store starts from the size last rendered, so changing an option does not render 0 × 0 meanwhile.
  const store = useMemo(() => elementSizeStore(containerRef, beforePaint, last.current), [containerRef, beforePaint]);
  const size = useSyncExternalStore(store.subscribe, store.get, store.get);
  const [, rerender] = useReducer((n: number) => n + 1, 0);
  // No dependency array: a ref says nothing when it changes, so every commit asks.
  useLayoutEffect(() => {
    last.current = size;
    if (store.sync()) rerender();
  });
  return size;
}
