import { useCallback, useRef } from 'react';
import { fitViewToBounds, type ViewportDims } from '@weasel-js/core';
import type { FramedRect as Bounds, View } from '@weasel-js/geom';

/** How a canvas opens on its first page: the view it has before it is measured, whose scale is also the most the
 *  opening fit zooms in, and how far the fit keeps the page in from the canvas's edges, in CSS pixels. */
export interface Opening {
  start: View;
  inset: number;
}

/** Where a canvas of `size` opens: `page` whole, at the opening's scale where there is room and smaller where there is
 *  not. */
export function openingView(page: Bounds, size: ViewportDims, { start, inset }: Opening): View {
  if (!(size.width > 0 && size.height > 0)) return start;
  return fitViewToBounds(page, size, start, { padding: inset, maxScale: start.scale.x }) ?? start;
}

/** What a canvas with a movable camera opens with: its handle's `ref`, and an `onResize` that fits `page` to the size
 *  the canvas reports. A frame still settling reports more than one size, so each one fits again until the reader moves
 *  the camera: once the view is no longer the one last fitted, a resize leaves it alone. */
export function useOpeningView<TApi extends { getView(): View; setView(next: View): void }>(
  page: Bounds | undefined, opening: Opening, onApi?: (api: TApi | null) => void,
): { ref: (api: TApi | null) => void; onResize: (size: ViewportDims) => void } {
  // The handle as soon as the canvas mounts, since the first measurement can come before any state holding it lands.
  const api = useRef<TApi | null>(null);
  // The view the last fit set, or null before the first one; `false` once the reader has moved away from it.
  const fitted = useRef<View | null | false>(null);
  const ref = useCallback((next: TApi | null) => {
    api.current = next;
    onApi?.(next);
  }, [onApi]);
  const onResize = (size: ViewportDims) => {
    const canvas = api.current;
    if (fitted.current === false || !canvas || !page || !(size.width > 0 && size.height > 0)) return;
    if (fitted.current !== null && !sameView(canvas.getView(), fitted.current)) {
      fitted.current = false;
      return;
    }
    const next = openingView(page, size, opening);
    fitted.current = next;
    canvas.setView(next);
  };
  return { ref, onResize };
}

/** Whether two views are one, past the rounding a canvas may put a view through on its way in. */
const sameView = (a: View, b: View): boolean =>
  [a.x - b.x, a.y - b.y, a.scale.x - b.scale.x, a.scale.y - b.scale.y].every((d) => Math.abs(d) < 1e-6);
