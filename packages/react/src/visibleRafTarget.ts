/** The element a {@link useVisibleRaf} loop names: whether it is in view, and noticing when it leaves its document. */
import { useCallback, useRef } from 'react';
import { trackElement } from './elementRoots';
import type { VisibleRafOptions, VisibleRafTarget } from './useVisibleRaf';

/** The element `target` names, or null once that element has left its document. */
const resolveTarget = (target: VisibleRafTarget | undefined): Element | null => {
  const el = typeof target === 'function' ? target() : (target?.current ?? null);
  return el?.isConnected ? el : null;
};

/** The document a loop's visibility and default clock come from: its target's, which may be a popout's, else this
 *  window's. */
export const documentFor = (opts: VisibleRafOptions): Document | null =>
  resolveTarget(opts.target)?.ownerDocument ?? ambientDocument();

const ambientDocument = (): Document | null => (typeof document === 'undefined' ? null : document);

/** Whether `el` lies wholly outside its window's viewport, or is not rendered at all: the answer its first intersection report will give,
 *  short of an ancestor's clipping, which only that report can tell. */
export const outsideViewport = (el: Element): boolean => {
  const view = el.ownerDocument.defaultView;
  if (!view) return false;
  // An element with no box measures as an empty one at the origin, which is in view.
  if (el.checkVisibility?.() === false) return true;
  const r = el.getBoundingClientRect();
  return r.bottom < 0 || r.right < 0 || r.top > view.innerHeight || r.left > view.innerWidth;
};

/** What {@link useRafTarget} hands its loop. */
export interface RafTarget {
  /** Whether the target was in view at its last report; true with no target. */
  readonly intersectingRef: { readonly current: boolean };
  /** Observes the element the target names now, once it exists. */
  syncObserver(): void;
  /** Watches for target and root changes while suspended. */
  syncRemoval(suspended: boolean): void;
  /** Starts the intersection observer, calling `onReport` after each report; returns its teardown. */
  attach(onReport: () => void): () => void;
}

/** Tracks the element `optsRef.current.target` names, calling `gateRef.current` when it leaves its document. */
export function useRafTarget(
  optsRef: { readonly current: VisibleRafOptions },
  gateRef: { readonly current: () => void },
): RafTarget {
  const intersectingRef = useRef(true);
  const observerRef = useRef<IntersectionObserver | null>(null);
  const reportRef = useRef<(() => void) | null>(null);
  const observerDocRef = useRef<Document | null>(null);
  const observedRef = useRef<Element | null>(null);
  const removalRef = useRef<ReturnType<typeof trackElement> | null>(null);

  /** Attaches the observer once the named element exists. Ref callbacks and
   *  lazily-mounted hosts fill their refs after this hook's effect has run. */
  const syncObserver = useCallback(function syncObserver() {
    if (!reportRef.current) return;
    const el = resolveTarget(optsRef.current.target);
    const doc = el?.ownerDocument ?? null;
    if (el === observedRef.current && doc === observerDocRef.current) return;
    observedRef.current = el;
    observerDocRef.current = doc;
    // One observer per observation: a report queued for an earlier one, even of this element, is then its own to drop.
    observerRef.current?.disconnect();
    observerRef.current = null;
    const Observer = doc?.defaultView?.IntersectionObserver ?? globalThis.IntersectionObserver;
    if (el && Observer) {
      const io = new Observer((entries) => {
        if (observerRef.current !== io) return;
        syncObserver();
        if (observerRef.current !== io) return;
        const last = entries.at(-1);
        if (last) intersectingRef.current = last.isIntersecting;
        reportRef.current?.();
      });
      observerRef.current = io;
      io.observe(el);
    }
    intersectingRef.current = el === null || !observerRef.current || !outsideViewport(el);
  }, [optsRef]);

  const syncRemoval = useCallback((suspended: boolean) => {
    if (!suspended) {
      removalRef.current?.stop();
      removalRef.current = null;
    } else if (!removalRef.current && optsRef.current.target) {
      let initialized = false;
      removalRef.current = trackElement(
        () => resolveTarget(optsRef.current.target),
        () => { if (initialized) gateRef.current(); },
      );
      removalRef.current.sync();
      initialized = true;
    } else {
      removalRef.current?.sync();
    }
  }, [gateRef, optsRef]);

  const attach = useCallback((onReport: () => void) => {
    reportRef.current = onReport;
    syncObserver();
    return () => {
      observerRef.current?.disconnect();
      observerRef.current = null;
      observerDocRef.current = null;
      reportRef.current = null;
      observedRef.current = null;
      intersectingRef.current = true;
    };
  }, [syncObserver]);

  return { intersectingRef, syncObserver, syncRemoval, attach };
}
