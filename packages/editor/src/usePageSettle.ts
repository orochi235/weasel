import { fitViewToPage, pageHolding, pageInView, viewportWorldRect, type PlacedPage } from '@weasel-js/core';
import { useLatest } from '@weasel-js/react';
import type { View } from '@weasel-js/geom';
import { heldPointers, type HeldPointers } from '@weasel-js/gestures';
import { useCallback, useEffect, useRef, useSyncExternalStore } from 'react';

/** How the view moves through a document's pages: freely (`'continuous'`, the default), or coming to rest
 *  fitted to one page at a time (`'single'`). A view setting; the same document opens in either. */
export type Paging = 'continuous' | 'single';

/** A view setter or a view dep. A sink that reports its animation target holds a visit through intermediate
 *  frames. With no animation target report, a visit holds at its endpoints. */
export type ViewSink = ((view: View) => void) | { set(view: View): void; animate?(to: View): void; animationTarget?(): View | null };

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
  pages: { readonly placed: readonly PlacedPage[]; readonly visible?: readonly PlacedPage[] },
  view: View,
  dims: { width: number; height: number },
  setView: ViewSink,
  { paging, padding = 24, minScale }: PageSettleOptions,
  preferred?: PlacedPage,
  traveling = false,
): void {
  const single = paging === 'single';
  const down = usePointerDown(single);
  const latest = useLatest({ placed: pages.visible ?? pages.placed, view, dims, setView, preferred });
  const fittedAt = useRef<{ id: string; dims: typeof dims; view: View } | null>(null);
  const ready = single && !traveling && !down && dims.width > 0 && dims.height > 0 && pages.placed.length > 0;
  useEffect(() => {
    if (!ready) return;
    const candidate = () => {
      const { placed, view: v, dims: d, preferred } = latest.current;
      const was = fittedAt.current;
      const resized = was && (was.dims.width !== d.width || was.dims.height !== d.height) && near(was.view, v)
        ? placed.find((page) => page.id === was.id) : undefined;
      const page = preferred ?? resized ?? pageInView(placed, v, d) ?? pageHolding(placed, viewportWorldRect(v, d));
      return { page, refit: resized !== undefined && page === resized };
    };
    const fitPage = (page: PlacedPage) => {
      const { view, dims } = latest.current;
      return fitViewToPage(page, dims, view, { padding, minScale });
    };
    const resting = latest.current;
    const { page } = candidate();
    const target = page && fitPage(page);
    if (page && target && near(target, resting.view)) {
      fittedAt.current = { id: page.id, dims: resting.dims, view: target };
      return;
    }
    const timer = setTimeout(() => {
      const { page, refit } = candidate();
      const { view: v, dims: d } = latest.current;
      const to = page && fitPage(page);
      if (!page || !to || near(to, v)) return;
      const at = zoom(v);
      const fit = zoom(to);
      if (!refit && (at.x > fit.x * (1 + ZOOM_TOLERANCE) || at.y > fit.y * (1 + ZOOM_TOLERANCE))) {
        fittedAt.current = null;
        return;
      }
      fittedAt.current = { id: page.id, dims: d, view: to };
      sendView(latest.current.setView, to);
    }, PAGE_SETTLE_MS);
    return () => clearTimeout(timer);
  }, [ready, preferred, view.x, view.y, view.scale.x, view.scale.y, dims.width, dims.height, pages.placed, latest, padding, minScale]);
}
