import { useCallback, useRef } from 'react';
import { fitViewToBounds, type Bounds, type View, type ViewportDims } from '@weasel-js/core';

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

/** What a canvas with a movable camera opens with: its handle's `ref`, and an `onResize` that fits `page` to the first
 *  size the canvas reports. It fits that once, as a later fit would take the camera from the reader. */
export function useOpeningView<TApi extends { setView(next: View): void }>(
  page: Bounds | undefined, opening: Opening, onApi?: (api: TApi | null) => void,
): { ref: (api: TApi | null) => void; onResize: (size: ViewportDims) => void } {
  // The handle as soon as the canvas mounts, since the first measurement can come before any state holding it lands.
  const api = useRef<TApi | null>(null);
  const opened = useRef(false);
  const ref = useCallback((next: TApi | null) => {
    api.current = next;
    onApi?.(next);
  }, [onApi]);
  const onResize = (size: ViewportDims) => {
    if (opened.current || !api.current || !page || !(size.width > 0 && size.height > 0)) return;
    opened.current = true;
    api.current.setView(openingView(page, size, opening));
  };
  return { ref, onResize };
}
