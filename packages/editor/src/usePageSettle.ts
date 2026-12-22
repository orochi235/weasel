import {
  fitViewToPage, pageHolding, pageInView, useLatest, viewportWorldRect, type PlacedPage, type View,
} from '@weasel-js/core';
import { heldPointers, type HeldPointers } from '@weasel-js/gestures';
import { useCallback, useEffect, useRef, useSyncExternalStore } from 'react';

/** How the view moves through a document's pages: freely (`'continuous'`, the default), or coming to rest
 *  fitted to one page at a time (`'single'`). A view setting; the same document opens in either. */
export type Paging = 'continuous' | 'single';

/** Where a view goes: a setter, or a view dep that may animate there (`ViewApi`'s `set` and `animate`). */
export type ViewSink = ((view: View) => void) | { set(view: View): void; animate?(to: View): void };

/** How long the view has to sit still before it settles, in ms. */
export const PAGE_SETTLE_MS = 150;

/** Send `view` to `sink`, animated when it can. */
export function sendView(sink: ViewSink, view: View): void {
  if (typeof sink === 'function') sink(view);
  else if (sink.animate) sink.animate(view);
  else sink.set(view);
}

/** How far past a page's fit the view may be zoomed and still settle, as a fraction of the fit scale. */
const ZOOM_TOLERANCE = 0.01;

function zoom(view: View): { x: number; y: number } {
  return { x: Math.abs(view.scale.x), y: Math.abs(view.scale.y) };
}

function near(a: View, b: View): boolean {
  const scale = zoom(a);
  const px = 0.5 / Math.max(scale.x, scale.y);
  return Math.abs(a.x - b.x) < px && Math.abs(a.y - b.y) < px
    && Math.abs(a.scale.x / b.scale.x - 1) < 1e-3 && Math.abs(a.scale.y / b.scale.y - 1) < 1e-3;
}

/** Whether any pointer is down on the page, by `heldPointers`, so a pinch stays down while one finger is. Pointers are
 *  tracked while `on` is false too, so one pressed before it turns true reads as down; it reads false until then, so
 *  nothing re-renders while off. */
function usePointerDown(on: boolean): boolean {
  const reader = useRef<HeldPointers | null>(null);
  const subscribe = useCallback((notify: () => void) => {
    const held = heldPointers(document.documentElement);
    reader.current = held;
    held.subscribe(notify);
    return () => {
      held.release();
      if (reader.current === held) reader.current = null;
    };
  }, []);
  return useSyncExternalStore(subscribe, () => on && (reader.current?.count() ?? 0) > 0, () => false);
}

/** Options for {@link usePageSettle}. */
export interface PageSettleOptions {
  /** `'single'` settles the view onto one page; `'continuous'` leaves it alone. */
  paging: Paging;
  /** What the fit leaves around the page, in screen pixels. Default 24. */
  padding?: number;
  /** The smallest scale the fit may zoom out to, `fitViewToBounds`' default (0.1) if unset. */
  minScale?: number;
}

/**
 * With `'single'` paging, brings the view to rest fitted to one page: `PAGE_SETTLE_MS` after the view last
 * moved, and never while a pointer is down, it goes to the page the view shows most of, or with none
 * showing the nearest. A view zoomed in past that page's fit is left where it is, to pan freely, unless it
 * was fitted to that page before the host's size changed, when it is fitted again. Animated when `setView`
 * is a view dep with `animate`. With `'continuous'` it does nothing.
 */
export function usePageSettle(
  pages: { readonly placed: readonly PlacedPage[] },
  view: View,
  dims: { width: number; height: number },
  setView: ViewSink,
  options: PageSettleOptions,
): void {
  useSettledPage(pages, view, dims, setView, options);
}

export function useSettledPage(
  pages: { readonly placed: readonly PlacedPage[] },
  view: View,
  dims: { width: number; height: number },
  setView: ViewSink,
  { paging, padding = 24, minScale }: PageSettleOptions,
  preferred?: PlacedPage,
): void {
  const single = paging === 'single';
  const down = usePointerDown(single);
  const latest = useLatest({ placed: pages.placed, view, dims, setView });
  // The host size the view was last fitted at, while it stays fitted.
  const fittedAt = useRef<{ width: number; height: number } | null>(null);
  const ready = single && !down && dims.width > 0 && dims.height > 0 && pages.placed.length > 0;
  useEffect(() => {
    if (!ready) return;
    const { placed, view: v, dims: d } = latest.current;
    const page = preferred ?? pageInView(placed, v, d) ?? pageHolding(placed, viewportWorldRect(v, d));
    if (!page) return;
    const to = fitViewToPage(page, d, v, { padding, minScale });
    if (!to) return;
    if (near(to, v)) {
      fittedAt.current = d;
      return;
    }
    const timer = setTimeout(() => {
      const was = fittedAt.current;
      const wasFit = was === null ? null : fitViewToPage(page, was, v, { padding, minScale });
      const resized = was !== null && (was.width !== d.width || was.height !== d.height)
        && wasFit !== null && near(wasFit, v);
      const at = zoom(v);
      const fit = zoom(to);
      if (!resized && (at.x > fit.x * (1 + ZOOM_TOLERANCE) || at.y > fit.y * (1 + ZOOM_TOLERANCE))) {
        fittedAt.current = null;
        return;
      }
      fittedAt.current = d;
      sendView(latest.current.setView, to);
    }, PAGE_SETTLE_MS);
    return () => clearTimeout(timer);
  }, [ready, preferred, view.x, view.y, view.scale.x, view.scale.y, dims.width, dims.height, pages.placed, latest, padding, minScale]);
}
