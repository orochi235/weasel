import { useLatest, watchDevicePixelRatio } from '@weasel-js/core';
import { watchResize } from '@weasel-js/react';
import { type RefObject, useContext, useEffect, useRef, useState } from 'react';
import { bordersOf, embedScale } from './hostBox';
import { TransformChangesContext } from './transformChanges';
import type { ViewportSize } from './worldSpec';

/** The most backing pixels one layer's canvas is given, whatever magnifies it: 4096², 64 MB of RGBA. */
const MAX_BACKING_PIXELS = 4096 * 4096;

/**
 * Backing pixels per CSS px for a box of `width × height` CSS px that a transform shows at `scale` times its size on a
 * display of `dpr`: enough to stay sharp, capped at {@link MAX_BACKING_PIXELS} but never below `dpr` itself.
 */
export function backingDensity(width: number, height: number, dpr: number, scale: number): number {
  const wanted = dpr * scale;
  const area = width * height;
  const most = area > 0 ? Math.sqrt(MAX_BACKING_PIXELS / area) : wanted;
  return Math.min(wanted, Math.max(dpr, most));
}

/** Whether a client size and a layout size, both known, are more than rounding apart. */
function differs(client: number, layout: number): boolean {
  return client > 0 && layout > 0 && Math.abs(client - layout) > 0.5;
}

function ratio(client: number, layout: number): number {
  return layout > 0 ? client / layout : 1;
}

/**
 * The element's layout size in CSS px and the backing density its canvases need, kept current. Measured from layout,
 * not from its client rect, which a scaled ancestor (a lens, a `<Stage>`) inflates or shrinks: the scale goes into
 * the density instead, so a magnified stack is drawn sharp rather than enlarged. In a frame, the scale the embedding
 * pages show the frame at goes in too.
 */
export function useMeasuredBox(ref: RefObject<HTMLElement | null>): {
  width: number;
  height: number;
  dpr: number;
} {
  const [size, setSize] = useState({ width: 0, height: 0, dpr: 1 });
  const transformChanges = useContext(TransformChangesContext);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const win = el.ownerDocument.defaultView;
    // The border box in layout px as the observer last reported it; a transform does not reach it.
    let layout: { width: number; height: number } | null = null;
    const update = (entries?: readonly ResizeObserverEntry[]) => {
      const entry = entries?.at(-1);
      const observed = entry?.borderBoxSize?.[0];
      if (observed) layout = { width: observed.inlineSize, height: observed.blockSize };
      else if (entry) layout = { width: entry.contentRect.width, height: entry.contentRect.height };
      const rect = el.getBoundingClientRect();
      // Before the observer first reports, the offset size, rounded to whole px, stands in for it.
      const known = layout ?? { width: el.offsetWidth, height: el.offsetHeight };
      // Unscaled, the client rect is the box, read the same way on every call: a size that changed only in how it
      // was rounded would place a view a second time. An ancestor may scale one axis alone.
      const scaled = differs(rect.width, known.width) || differs(rect.height, known.height);
      const box = scaled ? known : rect;
      const scale =
        Math.max(ratio(rect.width, box.width), ratio(rect.height, box.height)) * embedScale(win);
      // The canvases start inside the border, so they fill the box less it.
      const border = bordersOf(el);
      const width = Math.max(0, box.width - border.x);
      const height = Math.max(0, box.height - border.y);
      const dpr = backingDensity(width, height, win?.devicePixelRatio ?? 1, scale);
      setSize((prev) => {
        if (prev.width === width && prev.height === height && prev.dpr === dpr) return prev;
        return { width, height, dpr };
      });
    };
    update();
    // A window moved to a display of another density keeps its CSS box, so no observer fires.
    const unwatchDensity = watchDevicePixelRatio(() => update(), win);
    // Nor does a transform: a `<Stage>` around says when it zooms, and a page changing any other, or the transform
    // it shows this frame at, says so with a resize.
    const remeasure = () => update();
    win?.addEventListener('resize', remeasure);
    const unwatchTransform = transformChanges?.(remeasure);
    const unwatchResize = watchResize(el, update, { box: 'border-box' });
    return () => {
      unwatchDensity();
      win?.removeEventListener('resize', remeasure);
      unwatchTransform?.();
      unwatchResize();
    };
  }, [ref, transformChanges]);
  return size;
}

/** Calls `onResize` with each size `size` takes: not the zero size before the first measurement, but a collapse to
 *  zero after one. */
export function useReportSize(
  size: { width: number; height: number },
  onResize: ((size: ViewportSize) => void) | undefined,
): void {
  const onResizeRef = useLatest(onResize);
  const measuredRef = useRef(false);
  const { width, height } = size;
  useEffect(() => {
    if (width === 0 && height === 0 && !measuredRef.current) return;
    measuredRef.current = true;
    onResizeRef.current?.({ width, height });
  }, [width, height, onResizeRef]);
}
