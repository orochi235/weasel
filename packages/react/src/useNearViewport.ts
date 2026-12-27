import { type RefObject, useLayoutEffect, useRef, useState } from 'react';
import { layoutRootsOf } from './elementRoots';
import { useElementTracking } from './useElementTracking';
import { recheckSlowly } from './slowRecheck';

const meets = (box: DOMRectReadOnly, area: DOMRectReadOnly): boolean =>
  box.bottom >= area.top && box.top <= area.bottom && box.right >= area.left && box.left <= area.right;

/** The observer of the window `el` is in, else this window's; undefined where neither has one. */
const observerFor = (el: Element | null): typeof IntersectionObserver | undefined =>
  el?.ownerDocument.defaultView?.IntersectionObserver ?? globalThis.IntersectionObserver;

/** Observes `el` within `margin` of its document's viewport, reporting through `setNear`; returns the stop. */
function observeNear(
  Observer: typeof IntersectionObserver, el: Element, margin: string, setNear: (near: boolean) => void,
): () => void {
  const doc = el.ownerDocument;
  const win = doc.defaultView;
  // A fresh observe always reports, wherever the element is.
  const recheck = () => {
    observer.unobserve(el);
    observer.observe(el);
  };
  let last: { root: DOMRectReadOnly; width: number; height: number; near: boolean } | undefined;
  const hasBox = () => el.getClientRects().length > 0;
  const page = doc.documentElement;
  const recheckMoved = () => {
    if (!last) return;
    // A document scrollbar coming or going resizes the root with no window resize.
    const resized = page.clientWidth !== last.width || page.clientHeight !== last.height;
    if (resized || (hasBox() && meets(el.getBoundingClientRect(), last.root)) !== last.near) recheck();
  };
  // While nothing of it intersects, a clip can hide every move from the observer, so ask again on each scroll, and
  // look once a second for a move layout made. What a late answer holds back or keeps is clipped away meanwhile.
  let stopSlow: (() => void) | undefined;
  // A scroll inside a shadow tree is heard only there.
  let roots = new Set<Document | ShadowRoot>();
  const watch = (on: boolean) => {
    if (on === (stopSlow !== undefined)) return;
    if (on) {
      stopSlow = recheckSlowly(doc, recheckMoved);
      roots = layoutRootsOf(el).add(doc);
      for (const root of roots) root.addEventListener('scroll', recheck, { capture: true, passive: true });
      win?.addEventListener('resize', recheck);
    } else {
      stopSlow?.();
      stopSlow = undefined;
      for (const root of roots) root.removeEventListener('scroll', recheck, { capture: true });
      win?.removeEventListener('resize', recheck);
    }
  };
  // Entries queued before `disconnect()` still arrive, and would re-add the scroll listener and wake the observer.
  let live = true;
  const observer = new Observer(
    (entries) => {
      const entry = entries.at(-1);
      if (!entry || !live) return;
      const root = entry.rootBounds;
      // An intersecting entry already has a box; only a rect read against the root can be a boxless element's zeros.
      const near = entry.isIntersecting || (root ? hasBox() && meets(entry.boundingClientRect, root) : false);
      last = root ? { root, width: page.clientWidth, height: page.clientHeight, near } : undefined;
      setNear(near);
      watch(Boolean(root) && !entry.isIntersecting);
    },
    { root: doc, rootMargin: margin },
  );
  observer.observe(el);
  return () => {
    live = false;
    observer.disconnect();
    watch(false);
  };
}

/**
 * Whether `ref`'s element lies within `margin` (a CSS `rootMargin`) of its document's viewport; true where neither
 * that document's window nor this one has an `IntersectionObserver` to ask. It follows the element both ways: it turns false again once the element moves away.
 * Decided by where the element is, not by whether any of it shows: `isIntersecting` is false too for an element an
 * `overflow` ancestor clips away, as a narrow tile does to its content while the tiling changes. `initial` is
 * the answer before the browser has given one: false for content too costly to mount everywhere at once. It is
 * also what a server render answers, so hydration starts from the markup the server sent. Child-only changes are
 * detected through DOM mutations in known roots. A ref assignment without a DOM mutation or an initial target in
 * an unknown document waits for an owner commit.
 */
export function useNearViewport(ref: RefObject<Element | null>, margin: string, initial = true): boolean {
  const [near, setNear] = useState(initial);
  const [blind, setBlind] = useState(false);
  const watched = useRef<{ el: Element | null; doc?: Document; margin: string; stop?: () => void } | null>(null);
  useElementTracking(ref, (rootsChanged) => {
    const w = watched.current;
    const el = ref.current;
    const doc = el?.ownerDocument;
    if (w && !rootsChanged && el === w.el && doc === w.doc && margin === w.margin) return;
    w?.stop?.();
    if (w && (el !== w.el || doc !== w.doc)) setNear(initial);
    const Observer = observerFor(el);
    setBlind(!Observer);
    watched.current = { el, doc, margin, stop: el && Observer ? observeNear(Observer, el, margin, (n) => setNear(n)) : undefined };
  });
  useLayoutEffect(() => () => {
    watched.current?.stop?.();
    watched.current = null;
  }, []);
  return near || blind;
}
