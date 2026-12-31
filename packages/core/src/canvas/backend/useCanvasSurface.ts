import { useEffect, useInsertionEffect, useLayoutEffect, useRef } from 'react';
import type { ShaderProgramHandle } from '@weasel-js/renderer';
import type { RedrawSource } from '../../core/layers/render';
import type { CanvasBackend, CanvasRendererLease } from './canvasRenderer';
import {
  useCanvasRenderer, useRedrawOnDensityChange, useRedrawOnRestore, useRedrawOnShaderSource,
} from './useCanvasRenderer';
import { useFrameLoop, type FrameLoop, type FrameLoopOptions } from '../frame/useFrameLoop';
import { useLateContentRedraw } from '../frame/useLateContentRedraw';
import { useRedrawOn } from '../frame/useRedrawOn';

/** What a surface tells {@link useCanvasSurface} about itself, beyond its paint. */
export interface CanvasSurfaceOptions extends FrameLoopOptions {
  /** The surface's own density. Omit to follow `devicePixelRatio`. */
  dpr?: number;
  /** External state the paint reads; each source repaints when it notifies. */
  redrawOn?: readonly RedrawSource[];
  /** Custom programs the paint draws with; new source for one repaints. */
  shaders?: readonly ShaderProgramHandle[];
  /** Mark the surface dirty on every committed render, so a surface whose
   *  paint reads its props cannot paint them stale. `'paint'` also paints the
   *  first commit in place, in the caller's stack, so the first frame shown is
   *  the content and not a blank canvas. */
  onCommit?: 'redraw' | 'paint';
  /** The size the surface paints at. A commit that changes it paints in place: React has written the element's
   *  new size, which clears its buffer, and a resize committed from a `ResizeObserver` callback has no frame
   *  left before the browser paints. */
  size?: { width: number; height: number };
  /** The GPU API the surface paints with; see `CanvasProps.backend`. */
  backend?: CanvasBackend;
}

/** A surface's frame loop and the renderer lease its paint draws through. */
export interface CanvasSurface extends FrameLoop {
  lease: CanvasRendererLease;
}

/**
 * Everything a canvas surface in core needs around its paint: the renderer
 * lease, the frame loop, and a repaint for each thing that changes pixels with
 * no React render behind it — a restored GL context, a density change, late
 * content, a re-registered shader, and the caller's own `redrawOn` sources.
 *
 * @param paint As `useFrameLoop`'s, handed the lease to draw through, and what asks for a frame after this one.
 */
export function useCanvasSurface(
  paint: (lease: CanvasRendererLease, paintAgain: () => void) => boolean,
  options: CanvasSurfaceOptions = {},
): CanvasSurface {
  const lease = useCanvasRenderer(options.backend);
  const again = useRef(() => {});
  const loop = useFrameLoop(() => paint(lease, again.current), options);
  const { requestRedraw, repaint } = loop;
  useInsertionEffect(() => { again.current = repaint; }, [repaint]);
  useRedrawOnRestore(lease, requestRedraw);
  useRedrawOnDensityChange(requestRedraw, options.dpr);
  useLateContentRedraw(requestRedraw);
  useRedrawOnShaderSource(options.shaders, requestRedraw);
  useRedrawOn(options.redrawOn, requestRedraw);
  const resized = usePaintOnResize(options.size, loop.paintNow);
  useRedrawOnCommit(options.onCommit, loop.paintNow, requestRedraw, resized);
  return { ...loop, lease };
}

/** Paints a commit that resized the surface in place, or on the next frame if that paint does not land.
 *  Returns whether this commit resized. */
function usePaintOnResize(size: CanvasSurfaceOptions['size'], paintNow: () => boolean): { readonly current: boolean } {
  const last = useRef<{ width: number; height: number } | null>(null);
  const resized = useRef(false);
  const width = size?.width ?? 0;
  const height = size?.height ?? 0;
  useLayoutEffect(() => {
    const was = last.current;
    last.current = { width, height };
    resized.current = was !== null && (was.width !== width || was.height !== height);
    if (resized.current) paintNow();
  });
  return resized;
}

function useRedrawOnCommit(
  mode: CanvasSurfaceOptions['onCommit'],
  paintNow: () => boolean,
  requestRedraw: () => void,
  resized: { readonly current: boolean },
): void {
  const paintedRef = useRef(false);
  // No dependency array: the paint reads whatever the render did.
  useLayoutEffect(() => {
    if (!mode || resized.current) return;
    if (mode === 'redraw' || paintedRef.current) { requestRedraw(); return; }
    paintedRef.current = paintNow();
  });
  // The renderer is freed on unmount; a remount (StrictMode) paints its first
  // frame in place again.
  useEffect(() => () => { paintedRef.current = false; }, []);
}
