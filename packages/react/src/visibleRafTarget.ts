/** The element a {@link useVisibleRaf} loop names: whether it is in view, and noticing when it leaves its document. */
import { useCallback, useRef } from 'react';
import type { VisibleRafOptions, VisibleRafTarget } from './useVisibleRaf';

/** The newest of `entries` about `el`: they arrive oldest first, and one already queued for an
 *  element since unobserved still arrives. */
const latestFor = (entries: readonly IntersectionObserverEntry[], el: Element | null): IntersectionObserverEntry | undefined =>
  entries.filter((e) => e.target === el).at(-1);

/** The element `target` names, or null once that element has left its document. */
const resolveTarget = (target: VisibleRafTarget | undefined): Element | null => {
  const el = typeof target === 'function' ? target() : (target?.current ?? null);
  return el?.isConnected ? el : null;
};

/** The document a loop's visibility and default clock come from: its target's, which may be a popout's, else this
 *  window's. */
export const documentFor = (opts: VisibleRafOptions): Document | null =>
  resolveTarget(opts.target)?.ownerDocument ?? (typeof document === 'undefined' ? null : document);

/** Whether `el` lies wholly outside its window's viewport: the answer its first intersection report will give,
 *  short of an ancestor's clipping, which only that report can tell. */
const outsideViewport = (el: Element): boolean => {
  const view = el.ownerDocument.defaultView;
  if (!view) return false;
  const r = el.getBoundingClientRect();
  return r.bottom < 0 || r.right < 0 || r.top > view.innerHeight || r.left > view.innerWidth;
};

/** `el`'s root and, for one in a shadow tree, every root above it out to its document. */
const rootsOf = (el: Element): Node[] => {
  const roots: Node[] = [];
  for (let root: Node = el.getRootNode(); ; root = (root as ShadowRoot).host.getRootNode()) {
    roots.push(root);
    if (!('host' in root) || !(root as ShadowRoot).host) return roots;
  }
};

/** Calls `onGone` once a DOM change leaves `current()` no longer naming `el`: it left its document, or the target
 *  was pointed at another element. An element already out of view gets no intersection report for either. Each
 *  shadow root it sits in is watched too, since the document's observer sees nothing inside one. Returns the
 *  function that stops watching. */
function watchRemoval(el: Element, current: () => Element | null, onGone: () => void): () => void {
  if (typeof MutationObserver === 'undefined') return () => {};
  const mo = new MutationObserver(() => { if (current() !== el) onGone(); });
  for (const root of rootsOf(el)) mo.observe(root, { childList: true, subtree: true });
  return () => mo.disconnect();
}

/** What {@link useRafTarget} hands its loop. */
export interface RafTarget {
  /** Whether the target was in view at its last report; true with no target. */
  readonly intersectingRef: { readonly current: boolean };
  /** Observes the element the target names now, once it exists. */
  syncObserver(): void;
  /** Watches the observed element for removal or a retarget only while `suspended` and it is out of view. */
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
  const observedRef = useRef<Element | null>(null);
  const removalRef = useRef<{ el: Element; stop: () => void } | null>(null);

  /** Attaches the observer once the named element exists. Ref callbacks and
   *  lazily-mounted hosts fill their refs after this hook's effect has run. */
  const syncObserver = useCallback(() => {
    const io = observerRef.current;
    if (!io) return;
    const el = resolveTarget(optsRef.current.target);
    if (el === observedRef.current) return;
    if (observedRef.current) io.unobserve(observedRef.current);
    observedRef.current = el;
    // An element that has gone away stops gating rather than stopping the loop. One just named is read by its
    // place until the observer first reports, which can come after a frame has run.
    intersectingRef.current = el === null || !outsideViewport(el);
    if (el) io.observe(el);
  }, [optsRef]);

  const syncRemoval = useCallback((suspended: boolean) => {
    const el = suspended && !intersectingRef.current ? observedRef.current : null;
    if (el === (removalRef.current?.el ?? null)) return;
    removalRef.current?.stop();
    const current = (): Element | null => resolveTarget(optsRef.current.target);
    removalRef.current = el ? { el, stop: watchRemoval(el, current, () => gateRef.current()) } : null;
  }, [gateRef, optsRef]);

  const attach = useCallback((onReport: () => void) => {
    if (typeof IntersectionObserver !== 'undefined') {
      const io = new IntersectionObserver((entries) => {
        // Reports queued before `disconnect()` still arrive, after an unmount or StrictMode's remount.
        if (observerRef.current !== io) return;
        // A report on an element that has since left or been swapped out is about the old one.
        syncObserver();
        const last = latestFor(entries, observedRef.current);
        if (last) intersectingRef.current = last.isIntersecting;
        onReport();
      });
      observerRef.current = io;
      syncObserver();
    }
    return () => {
      observerRef.current?.disconnect();
      observerRef.current = null;
      observedRef.current = null;
      intersectingRef.current = true;
    };
  }, [syncObserver]);

  return { intersectingRef, syncObserver, syncRemoval, attach };
}
