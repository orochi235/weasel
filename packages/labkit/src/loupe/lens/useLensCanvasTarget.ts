import { watchDevicePixelRatio } from '@weasel-js/react';
import { useLayoutEffect, useState } from 'react';
import { useSurfaceOptional } from '../../surface/useSurfaceTile';

/** Where the lens scene paints. */
export interface LensCanvasTarget {
  /** The surface's `top` buffer, or under no surface the overlay's own canvas once it has mounted. */
  canvas: HTMLCanvasElement | null;
  /** Under no surface, the ref for the canvas the overlay renders in its layer; null when the surface paints. */
  attachOwn: ((el: HTMLCanvasElement | null) => void) | null;
}

/**
 * The lens scene's paint target: `top`, the surface's buffer, inside a lab, and a canvas of the overlay's own
 * outside one, whose drawing buffer this sizes to `size` at its window's density. A paint-into target is never
 * sized by the renderer, so with no surface to do it, nobody else would. Resizing clears the buffer, so each
 * resize asks for a `redraw`.
 */
export function useLensCanvasTarget(
  top: HTMLCanvasElement | null,
  size: { width: number; height: number } | null,
  redraw: () => void,
): LensCanvasTarget {
  const surface = useSurfaceOptional();
  const [own, setOwn] = useState<HTMLCanvasElement | null>(null);
  // Counts density changes, so the sizing reruns and reads the new density from the canvas's own window.
  const [density, setDensity] = useState(0);
  useLayoutEffect(() => {
    if (!own) return;
    return watchDevicePixelRatio(() => setDensity((n) => n + 1), own.ownerDocument.defaultView);
  }, [own]);
  useLayoutEffect(() => {
    if (!own || !size) return;
    void density;
    const dpr = own.ownerDocument.defaultView?.devicePixelRatio || 1;
    const w = Math.round(size.width * dpr);
    const h = Math.round(size.height * dpr);
    if (own.width === w && own.height === h) return;
    // eslint-disable-next-line react-hooks/immutability -- `own` is a mounted canvas element; sizing its drawing buffer is this effect's job
    own.width = w;
    own.height = h;
    redraw();
  }, [own, size, density, redraw]);
  return surface ? { canvas: top, attachOwn: null } : { canvas: own, attachOwn: setOwn };
}
