import { isDev } from '@weasel-js/react';
import { useCallback, useContext, useEffect, useSyncExternalStore } from 'react';
import { TrialIdContext } from '../state/context';
import { SurfaceCanvasContext, SurfaceContext, type SurfaceLayer } from './SurfaceContext';
import type { SurfaceHandle } from './useTiledSurface';

/** What a tenant asking for the `top` buffer is told when the surface owner directly above it publishes buffers but
 *  offers no `top`, so the tenant would paint nothing. A `<Lab>` makes its own, so this is a tenant outside one. */
export const TOP_UNOFFERED =
  "[labkit] useSurfaceCanvas('top'): the surface owner above offers no top buffer, so this tenant paints nothing. " +
  'An owner offers one by publishing `top` and `claimTop` in its SurfaceCanvases; a <Lab> between them makes its own.';

/** One of the surface's shared buffers, or null where nothing paints one.
 *  What a tile hands to `paintInto`. See {@link SurfaceLayer} for which to ask
 *  for; the default is the one over the trial DOM. */
export function useSurfaceCanvas(layer: SurfaceLayer = 'over'): HTMLCanvasElement | null {
  const canvases = useContext(SurfaceCanvasContext);
  // Only `top` is made on demand: asking for it is what brings it into being.
  const claim = layer === 'top' ? canvases.claimTop : undefined;
  const unoffered =
    layer === 'top' && !claim && (canvases.over !== null || canvases.under !== null);
  useEffect(() => {
    if (unoffered && isDev()) console.warn(TOP_UNOFFERED);
  }, [unoffered]);
  useEffect(() => claim?.(), [claim]);
  return canvases[layer] ?? null;
}

/** The surface above, or null. Use this where a surface is genuinely optional. */
export function useSurfaceOptional(): SurfaceHandle | null {
  return useContext(SurfaceContext);
}

/** The surface above. Throws where a caller cannot work without one. */
export function useSurface(): SurfaceHandle {
  const surface = useContext(SurfaceContext);
  if (!surface) throw new Error('[labkit] useSurface requires a surface owner above it');
  return surface;
}

/**
 * The key `id` is registered under, and so the key it comes back on in a
 * frame's `rects`: `<trial>/<id>` inside a trial, and `id` alone outside one.
 *
 * A surface's tile namespace is flat and shared by the whole lab, but an
 * instrument names its regions once and every trial of it declares those same
 * names. Unscoped, the second trial to mount takes the first one's rect and its
 * painter, and the first is never told it moved again.
 */
export function useTileId(id: string): string {
  const trial = useContext(TrialIdContext);
  return trial ? `${trial}/${id}` : id;
}

/**
 * A ref callback that publishes this element's rect to the surface under `id`.
 *
 * Attach it to whichever element the surface should draw into — that is not
 * necessarily the trial's own element, since a trial may hold a drawn pane beside
 * an undrawn one, or none at all.
 *
 * The frame reports it under `useTileId(id)`, not under `id`.
 */
export function useSurfaceTile(id: string): (el: HTMLElement | null) => void {
  const surface = useSurfaceOptional();
  const tileId = useTileId(id);
  return useCallback(
    (el: HTMLElement | null) => {
      surface?.registerTile(tileId, el);
    },
    [surface, tileId],
  );
}

const noSubscribe = (): (() => void) => () => {};

/**
 * Whether the tile registered under `tileId` — the key `useTileId` returns —
 * is inside the surface's scope. A tenant with chrome of its own on the
 * surface hides it while this is false, since nothing paints that tile then.
 * True with no surface above.
 */
export function useTileInScope(tileId: string): boolean {
  const surface = useSurfaceOptional();
  return useSyncExternalStore(
    surface?.subscribeScope ?? noSubscribe,
    () => surface?.inScope(tileId) ?? true,
    () => true,
  );
}

/** `surface`'s container, rendering again when it is attached, replaced or detached: what a tenant portals into.
 *  Null with no surface, before the owner attaches one, and on a server. */
export function useSurfaceContainer(surface: SurfaceHandle | null | undefined): HTMLElement | null {
  return useSyncExternalStore(
    surface?.subscribeContainer ?? noSubscribe,
    () => surface?.getContainer() ?? null,
    noContainer,
  );
}

const noContainer = (): null => null;
