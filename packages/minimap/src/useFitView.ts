import { useMemo, useSyncExternalStore } from 'react';
import { normalizeView, type PoseDescriptor, type Scene } from '@weasel-js/core';
import type { View } from '@weasel-js/geom';
import { computeFitView, fitReadsShown, type ComputeFitViewOptions, type MinimapFit } from './minimapMath';

const NEVER = (): (() => void) => () => {};

/** Every own key of the visibility map with its value, as the renderer reads it (`getOwn`): a key JSON would skip,
 *  such as a nonenumerable one, still hides its layer. */
const visibilityKey = (v: Readonly<Record<string, boolean>> | undefined): [string, unknown][] | null =>
  v === undefined ? null : Object.getOwnPropertyNames(v).sort().map((k) => [k, Reflect.get(v, k)]);
const ZERO = (): number => 0;

/**
 * The minimap's fit view, recomputed when what it frames changes: the scene's
 * version always, and the overrides and scroll offsets under a fit that reads
 * them (`fitReadsShown`: `"live"`, or a function). `layers` is the minimap's own layer map, compared by value.
 */
export function useFitView<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
  width: number,
  height: number,
  fit: MinimapFit<TData, TLayer, TPose>,
  descriptor: PoseDescriptor<TPose>,
  layers: ComputeFitViewOptions['layers'] = {},
): View {
  const layersKey = JSON.stringify([visibilityKey(layers.layerVisibility), layers.layerOrder ?? null]);
  const sceneVersion = useSyncExternalStore(scene.subscribe, scene.getVersion, scene.getVersion);
  const live = fitReadsShown(fit);
  const overrideGeneration = useSyncExternalStore(
    live ? scene.overrides.subscribe : NEVER,
    live ? scene.overrides.getGeneration : ZERO,
    live ? scene.overrides.getGeneration : ZERO,
  );
  const scrollGeneration = useSyncExternalStore(
    live ? scene.scroll.subscribe : NEVER,
    live ? scene.scroll.getGeneration : ZERO,
    live ? scene.scroll.getGeneration : ZERO,
  );
  return useMemo<View>(() => {
    // A `fit` function's result is the caller's; pointer math divides by its scale.
    return normalizeView(computeFitView(scene, { width, height }, fit, descriptor, { layers }));
    // The counters are what say the scene's contents moved.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene, sceneVersion, overrideGeneration, scrollGeneration, width, height, fit, descriptor, layersKey]);
}
