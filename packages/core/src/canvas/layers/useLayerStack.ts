import { useCallback, useEffect, useMemo, useSyncExternalStore } from 'react';
import type { RenderLayer } from 'core/layers/render';
import { subscribeToSources } from 'core/layers/redrawSource';
import type { Paint } from '@weasel-js/paint';
import { createBackgroundFillLayer } from 'core/layers/backgroundFill';
import { composeOrderedLayers, placeToolOverlays } from './layerOrder';
import { STANDARD_SLOTS, isCustomEntry } from './layerSlots';
import type { CanvasProps } from '../surface/canvasProps';
import type { ViewRegistry } from '../subviews/viewRegistry';

/** The `layers` prop's slots and custom entries in draw order (`slots`), with the background fill
 *  beneath and the decoration layer above, and the same with the active tool's overlays placed
 *  among them (`stack`). Overlays only paint, so hit-testing reads `slots`. */
export function useSlotLayers(
  layersMap: CanvasProps<unknown>['layers'],
  sceneLayers: CanvasProps<unknown>['sceneLayers'],
  tools: CanvasProps<unknown>['tools'],
  backgroundFill: Paint | undefined,
  decorationLayer: RenderLayer<unknown> | undefined,
): { stack: RenderLayer<unknown>[]; slots: readonly RenderLayer<unknown>[] } {
  const backgroundLayer = useMemo(
    () => (backgroundFill ? createBackgroundFillLayer(backgroundFill) : undefined),
    [backgroundFill],
  );

  return useMemo(() => {
    const standardLayers: Partial<
      Record<(typeof STANDARD_SLOTS)[number], RenderLayer<unknown>>
    > = {};
    for (const slot of ['grid', 'cellHighlight', 'selectionOverlay'] as const) {
      const entry = layersMap[slot];
      if (isCustomEntry(entry)) standardLayers[slot] = entry.layer;
    }
    const composedMap = decorationLayer ? { ...layersMap } : layersMap;
    if (decorationLayer) {
      delete composedMap.decorationLayer;
      composedMap.decorationLayer = { layer: decorationLayer };
    }
    const out: RenderLayer<unknown>[] = composeOrderedLayers(
      composedMap,
      standardLayers, sceneLayers?.layers, backgroundLayer,
    );
    const slots = [...out];
    if (tools) {
      placeToolOverlays(out, standardLayers.selectionOverlay, tools.getActiveOverlays);
    }
    return { stack: out, slots };
  }, [layersMap, sceneLayers, tools, backgroundLayer, decorationLayer]);
}

/** What the canvas paints on top of its slot layers. */
export interface StackAbove {
  viewRegistry: ViewRegistry | null;
  debugOverlay: RenderLayer<unknown> | null | undefined;
  /** Registered layers; re-read whenever `extrasVersion` changes. */
  extrasRef: { readonly current: ReadonlySet<RenderLayer<unknown>> };
  extrasVersion: number;
  cursorLayer: RenderLayer<unknown>;
}

/**
 * The full stack the canvas paints: its slot layers, then root view markers, registered views, externally
 * registered layers, the debug overlay, and the cursor. Every layer that can change on its own
 * repaints the canvas through `requestRedraw`.
 */
export function useComposedLayers(
  layers: readonly RenderLayer<unknown>[],
  above: StackAbove,
  requestRedraw: () => void,
): RenderLayer<unknown>[] {
  const { viewRegistry, debugOverlay, extrasRef, extrasVersion, cursorLayer } = above;
  const viewRegistryVersion = useSyncExternalStore(
    useCallback((cb: () => void) => viewRegistry?.subscribe(cb) ?? (() => {}), [viewRegistry]),
    () => viewRegistry?.getVersion() ?? 0,
    () => 0,
  );

  // The versions invalidate composition when the registries change without changing identity.
  const composed = useMemo(() => composeLayers(layers, { viewRegistry, debugOverlay, cursorLayer }, extrasRef.current),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [layers, viewRegistry, debugOverlay, cursorLayer, extrasRef, extrasVersion, viewRegistryVersion]);

  useEffect(() => {
    const redraw = (): void => { requestRedraw(); };
    return subscribeToSources(composed)(redraw);
  }, [composed, requestRedraw]);

  return composed;
}

export function composeLayers(
  layers: readonly RenderLayer<unknown>[],
  { viewRegistry, debugOverlay, cursorLayer }: Pick<StackAbove, 'viewRegistry' | 'debugOverlay' | 'cursorLayer'>,
  extras: ReadonlySet<RenderLayer<unknown>>,
): RenderLayer<unknown>[] {
  // Views paint through the surface's own stack, so they sit above it and
  // below externally-registered layers. Root markers sit under the views, as
  // a view's own markers sit under its nested ones.
  const withViews = viewRegistry
    ? [
        ...layers,
        ...viewRegistry.markerLayers(null),
        ...viewRegistry.list().filter((r) => r.paint).map((r) => r.layer as RenderLayer<unknown>),
      ]
    : layers;
  const base = [...withViews, ...extras];
  // The debug overlay draws over everything it diagnoses, registered layers
  // included. The cursor goes last: it is the one thing always in front.
  return debugOverlay ? [...base, debugOverlay, cursorLayer] : [...base, cursorLayer];
}
