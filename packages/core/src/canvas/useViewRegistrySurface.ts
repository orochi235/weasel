import { useEffect } from 'react';
import { useLatest } from '@weasel-js/react';
import { viewScreenToWorld } from '@weasel-js/geom';
import type { View } from 'core/viewport/view';
import type { Dims, RenderLayer } from 'core/layers/render';
import type { CanvasHelpers } from './useViewHelpers';
import type { SurfaceHandle, ViewRegistry } from './viewRegistry';
import type { HitTestExtrasIn } from './useExtraLayers';

/** What the canvas reads at draw and hit time that changes outside a render. */
export interface SurfaceFrame {
  viewRef: { readonly current: View };
  dimsRef: { readonly current: Dims };
  helpersRef: { readonly current: Pick<CanvasHelpers<unknown>, 'getChromeState'> | null };
}

/** What the canvas does for a view that asks. */
export interface SurfaceServices {
  requestRedraw: () => void;
  hitTestExtrasIn: HitTestExtrasIn;
  pressIn: SurfaceHandle['pressIn'];
  /** Everything the canvas paints, slots to cursor, in paint order: before its layer gate. */
  composed: () => readonly RenderLayer<unknown>[];
  painted: SurfaceHandle['painted'];
  /** The painted layers registered from outside `layers`, in paint order: those over `view`'s layer, when given. */
  paintedExtras: (view?: RenderLayer<unknown>) => readonly RenderLayer<unknown>[];
  clientToWorld: SurfaceHandle['clientToWorld'];
  setView: NonNullable<SurfaceHandle['setView']>;
  canSetView: NonNullable<SurfaceHandle['canSetView']>;
}

/**
 * Attach this canvas to the view registry as its surface. The stack a view paints through its
 * own camera is this canvas's `layers`, before the views themselves are folded in — otherwise
 * a view would contain itself. Published by reference and read at draw time.
 */
export function useViewRegistrySurface(
  viewRegistry: ViewRegistry | null,
  layers: readonly RenderLayer<unknown>[],
  frame: SurfaceFrame,
  services: SurfaceServices,
): void {
  const surfaceLayersRef = useLatest<readonly RenderLayer<unknown>[]>(layers);
  const { viewRef, dimsRef, helpersRef } = frame;
  const {
    requestRedraw, hitTestExtrasIn, pressIn, composed, painted, paintedExtras, clientToWorld, setView, canSetView,
  } = services;
  useEffect(() => {
    if (!viewRegistry) return;
    /** The root's walk over `stack`, its painted layers in paint order. */
    const walk = (worldX: number, worldY: number, stack: readonly RenderLayer<unknown>[]) => pressIn(
      worldX, worldY, viewRef.current, dimsRef.current, helpersRef.current, stack,
      (layer) => viewRegistry.markerHit(null, layer, { x: worldX, y: worldY }),
    );
    /** The walk over what `stack` paints over `under`, or all of it; `undefined` when `under` is not in it. */
    const over = (worldX: number, worldY: number, stack: readonly RenderLayer<unknown>[], under?: RenderLayer<unknown>) => {
      if (!under) return walk(worldX, worldY, stack);
      const at = stack.indexOf(under);
      return at < 0 ? undefined : walk(worldX, worldY, stack.slice(at + 1));
    };
    const pressAt: SurfaceHandle['pressAt'] = (worldX, worldY, under) => over(worldX, worldY, painted(composed()), under) ?? null;
    return viewRegistry.attachSurface({
      view: () => viewRef.current,
      dims: () => dimsRef.current,
      layerData: () => helpersRef.current,
      layers: () => surfaceLayersRef.current,
      requestRedraw,
      chromeState: () => helpersRef.current!.getChromeState(),
      pressIn,
      pressAt,
      clientToWorld,
      setView,
      canSetView,
      painted,
      claimsAbove: (x, y, under) => {
        const view = viewRef.current;
        const world = viewScreenToWorld(view, { x, y });
        // A view the surface paints is occluded by whatever is painted over it; a host-drawn one has no place in
        // the stack, so only the registered layers, which paint over everything, can claim its pixels.
        const claim = under ? over(world.x, world.y, painted(composed()), under) : undefined;
        if (claim !== undefined) return claim !== null;
        return hitTestExtrasIn(world.x, world.y, view, dimsRef.current, helpersRef.current, paintedExtras()) !== null;
      },
    });
  }, [viewRegistry, requestRedraw, hitTestExtrasIn, pressIn, composed, painted, paintedExtras, dimsRef, surfaceLayersRef, viewRef, helpersRef, clientToWorld, setView, canSetView]);
}
