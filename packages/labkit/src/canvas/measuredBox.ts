import { useLatest, watchDevicePixelRatio } from '@weasel-js/core';
import { shownLayoutOf } from '@weasel-js/gestures';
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

/** Whether `el` lays its lines out top to bottom, so its inline axis is vertical. */
function isVertical(el: Element): boolean {
  const mode = el.ownerDocument.defaultView?.getComputedStyle(el).writingMode ?? '';
  return mode.startsWith('vertical') || mode.startsWith('sideways');
}

/** An observer's border-box size on the page's axes: its inline and block sizes are along the element's writing
 *  mode, which a vertical one turns. */
function physicalBorderBox(
  el: Element,
  size: ResizeObserverSize,
): { width: number; height: number } {
  return isVertical(el)
    ? { width: size.blockSize, height: size.inlineSize }
    : { width: size.inlineSize, height: size.blockSize };
}

/** `el`'s padding box in its own layout px, and how much ancestor transforms in its document show it enlarged on each
 *  axis. `observed` is the border box an observer last reported, on the page's axes; without one, layout's own size
 *  stands in, to the fraction the computed style keeps. */
function measureBox(
  el: HTMLElement,
  observed: { width: number; height: number } | null,
): { width: number; height: number; scale: { x: number; y: number } } {
  const rect = el.getBoundingClientRect();
  const layout = observed ?? shownLayoutOf(el, rect);
  // Unscaled, the client rect is the box, read the same way on every call: a size that changed only in how it was
  // rounded would place a view a second time. An ancestor may scale one axis alone.
  const scaled = differs(rect.width, layout.width) || differs(rect.height, layout.height);
  const box = scaled ? layout : rect;
  const scale = {
    x: box.width > 0 ? rect.width / box.width : 1,
    y: box.height > 0 ? rect.height / box.height : 1,
  };
  // The canvases start inside the border, so they fill the box less it.
  const border = bordersOf(el);
  return {
    width: Math.max(0, box.width - border.x),
    height: Math.max(0, box.height - border.y),
    scale,
  };
}

/**
 * The element's layout size in CSS px and the backing density its canvases need, kept current. Measured from layout,
 * not from its client rect, which a scaled ancestor (a lens, a `<Stage>`) inflates or shrinks: the scale goes into
 * the density instead, so a magnified stack is drawn sharp rather than enlarged. In a frame, the scale the embedding
 * pages show the frame at goes in too, composed with the element's own on each axis before a density is chosen.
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
    // The border box in layout px on the page's axes, as the observer last reported it; a transform does not reach it.
    let observed: { width: number; height: number } | null = null;
    const update = (entries?: readonly ResizeObserverEntry[]) => {
      const reported = entries?.at(-1)?.borderBoxSize?.[0];
      if (reported) observed = physicalBorderBox(el, reported);
      const { width, height, scale } = measureBox(el, observed);
      const embed = embedScale(win);
      const shown = Math.max(scale.x * embed.x, scale.y * embed.y);
      const dpr = backingDensity(width, height, win?.devicePixelRatio ?? 1, shown);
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
