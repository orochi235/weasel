import { watchDevicePixelRatio } from '@weasel-js/core';
import { useEffect, useLayoutEffect, useState } from 'react';
import { useSurfaceCanvas, useSurfaceOptional } from '../../surface/useSurfaceTile';

/** Where the lens scene paints. */
export interface LensCanvasTarget {
  /** The surface's `top` buffer, or under no surface the overlay's own canvas once it has mounted. */
  canvas: HTMLCanvasElement | null;
  /** Under no surface, the ref for the canvas the overlay renders in its layer; null when the surface paints. */
  attachOwn: ((el: HTMLCanvasElement | null) => void) | null;
}

/**
 * The lens scene's paint target: the surface's `top` buffer inside a lab, and a canvas of the overlay's own
 * outside one, whose drawing buffer this sizes to `size` at the device's density. A paint-into target is never
 * sized by the renderer, so with no surface to do it, nobody else would. Resizing clears the buffer, so each
 * resize asks for a `redraw`.
 */
export function useLensCanvasTarget(
  size: { width: number; height: number } | null,
  redraw: () => void,
): LensCanvasTarget {
  const surface = useSurfaceOptional();
  const top = useSurfaceCanvas('top');
  const [own, setOwn] = useState<HTMLCanvasElement | null>(null);
  const [dpr, setDpr] = useState(() => globalThis.devicePixelRatio || 1);
  useEffect(() => {
    if (!own) return;
    setDpr(own.ownerDocument.defaultView?.devicePixelRatio || 1);
    return watchDevicePixelRatio(setDpr, own.ownerDocument.defaultView);
  }, [own]);
  useLayoutEffect(() => {
    if (!own || !size) return;
    const w = Math.round(size.width * dpr);
    const h = Math.round(size.height * dpr);
    if (own.width === w && own.height === h) return;
    own.width = w;
    own.height = h;
    redraw();
  }, [own, size, dpr, redraw]);
  return surface ? { canvas: top, attachOwn: null } : { canvas: own, attachOwn: setOwn };
}
