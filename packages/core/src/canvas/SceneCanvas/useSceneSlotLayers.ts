/**
 * The scene slot, built: the caller's config wired to the scene, and the
 * canvas layers it paints as. A hierarchical scene gets one canvas layer per
 * scene layer, so the list follows the scene's layers after mount.
 */
import { useEffect, useMemo } from 'react';
import { useLatest, useStableByContent } from '@weasel-js/react';
import { getOwn } from '@weasel-js/registry';
import type { PaintOverrides } from '../nodeDraw/paintOverrides';
import type { Node, Scene } from 'core/scene/types';
import type { Bounds } from 'core/viewport/fitViewToBounds';
import { buildSceneLayers, type SceneSlotConfig, type WiredSceneSlot } from '../sceneSlot/buildSceneLayer';
import type { HierarchicalAdapter } from '../sceneSlot/buildSceneTree';
import { isCustomEntry, type LayersMap, type SceneSlotLayers } from '../layers/layerSlots';
import { wireSceneSlotToScene } from '../sceneSlot/sceneSlotWiring';
import { createSceneTileSources } from '../reach/tileDamage';
import { tilePaintBounds } from '../nodeDraw/defaultDrawOne';
import { useTiledAlphas } from '../sceneView/useTiledAlphas';
import type { RedrawSource } from 'core/layers/render';
import { useSceneLayersKey } from '../sceneAdapter/useSceneLayersKey';
import type { LodState } from '../lod/lodState';
import type { TileOptions } from 'core/layers/tiles';

type SceneSlot<TData, TLayer extends string, TPose> =
  LayersMap<Node<TData, TLayer, TPose>, TPose>['scene'];

export type BuiltSceneSlot<TData, TLayer extends string, TPose> =
  | WiredSceneSlot<Node<TData, TLayer, TPose>, TPose>
  | Exclude<SceneSlot<TData, TLayer, TPose>, SceneSlotConfig<Node<TData, TLayer, TPose>, TPose>>;

export function useSceneSlotLayers<TData, TLayer extends string, TPose>(args: {
  /** The slot after `mergeLayersWithDefaults`. */
  slot: SceneSlot<TData, TLayer, TPose>;
  scene: Scene<TData, TLayer, TPose>;
  adapter: HierarchicalAdapter<Node<TData, TLayer, TPose>, TPose>;
  alphaFor: ((id: string) => number) | undefined;
  paintOverrides: PaintOverrides | undefined;
  /** Committed bounds of a node, for the debug overlay's record of it. */
  boundsOf: (id: string) => Bounds | null;
  /** Ids an in-flight gesture is ghosting; their committed paint is left out
   *  so the source does not show through the ghost. */
  previewIds: () => Iterable<string> | null;
  previewChanges?: ((update: () => void) => () => void) | undefined;
  /** What the canvas drew each node as last frame, shared with its picking. */
  lodState?: LodState;
  /** `<SceneCanvas tiles>`, laid over the slot's own. */
  tiles?: Readonly<Record<string, TileOptions>>;
  /** Where what `alphaFor` consults changes: `<SceneCanvas redrawOn>`. */
  redrawOn?: readonly RedrawSource[];
}): {
  /** The scene-wired config, for whatever else paints with its `drawOne`. */
  config: BuiltSceneSlot<TData, TLayer, TPose>;
  /** Absent when the slot is empty or carries no `drawOne`; a pre-built layer is the whole slot. */
  layers: SceneSlotLayers | undefined;
} {
  const { slot, scene, adapter, alphaFor, paintOverrides, boundsOf, previewIds, previewChanges, lodState } = args;
  const tiles = useTilesByContent(args.tiles);

  const own = slot && !isCustomEntry(slot) ? slot as SceneSlotConfig<Node<TData, TLayer, TPose>, TPose> : null;
  const paintBounds = tilePaintBounds(own?.drawOne, own?.paintBounds);
  const drawOne = own?.drawOne;
  const toPose = own?.toPose;
  const lodCollapse = own?.lod?.collapseBelowPx;
  // Kept apart from the wiring so a new `alphaFor` or override does not box the whole scene again.
  const tiled = own?.tiles !== undefined || tiles !== undefined;
  const latestOverrides = useLatest(paintOverrides);
  const tileSources = useMemo(
    () => (tiled ? createSceneTileSources(scene, paintBounds, toPose, () => latestOverrides.current, { collapseBelowPx: lodCollapse }) : undefined),
    // Fresh sources stale every tile, which another painter's hold.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [tiled, scene, drawOne, paintBounds, toPose, latestOverrides, lodCollapse],
  );
  useTiledAlphas(scene, alphaFor, args.redrawOn, tileSources?.repaint);
  useEffect(() => {
    if (!tileSources || !previewChanges) return;
    let previous = new Set<string>();
    const update = () => {
      const current = new Set(previewIds() ?? []);
      const changed = [...previous].filter((id) => !current.has(id));
      for (const id of current) if (!previous.has(id)) changed.push(id);
      previous = current;
      if (changed.length > 0) tileSources.repaint(changed);
    };
    const unsubscribe = previewChanges(update);
    update();
    return () => {
      unsubscribe();
      if (previous.size > 0) tileSources.repaint(previous);
    };
  }, [previewChanges, previewIds, tileSources]);

  const config = useMemo<BuiltSceneSlot<TData, TLayer, TPose>>(() => {
    if (!slot || isCustomEntry(slot)) return slot;
    return wireSceneSlotToScene(
      tiles ? { ...slot, tiles: { ...slot.tiles, ...tiles } } : slot,
      scene,
      alphaFor,
      paintOverrides,
      lodState,
      tileSources,
    );
  }, [slot, alphaFor, scene, paintOverrides, lodState, tiles, tileSources]);

  const sceneLayersKey = useSceneLayersKey(adapter);
  const layers = useMemo<SceneSlotLayers | undefined>(() => {
    if (isCustomEntry(config)) return { layers: [{ key: 'scene', layer: config.layer }] };
    if (!config || !config.drawOne) return undefined;
    return {
      layers: buildSceneLayers(config, adapter, boundsOf, () => {
        const ids = new Set(previewIds() ?? []);
        return ids.size > 0 ? ids : null;
      }),
    };
    // `sceneLayersKey` stands for `adapter.getLayers()`, which `buildSceneLayers` reads.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config, adapter, boundsOf, previewIds, sceneLayersKey]);

  // Each scene layer walks under its canvas layer's key; a layer gone takes its picks with it.
  useEffect(() => {
    lodState?.keep(layers?.layers.map((l) => l.key) ?? []);
  }, [layers, lodState]);

  return { config, layers };
}

/** `tiles` kept while its values hold, so an inline literal keeps the tiled layers and the tiles they hold. Each
 *  `bounds` is read from the latest render's, so a fresh closure neither rebuilds them nor goes stale. */
function useTilesByContent(
  tiles: Readonly<Record<string, TileOptions>> | undefined,
): Readonly<Record<string, TileOptions>> | undefined {
  const latest = useLatest(tiles);
  const stable = useStableByContent(tiles, sameTiles);
  return useMemo(() => stable && Object.fromEntries(Object.entries(stable).map(([key, opts]) => [
    key,
    opts.bounds ? { ...opts, bounds: () => (latest.current && getOwn(latest.current, key))?.bounds?.() ?? null } : opts,
  ])), [stable, latest]);
}

function sameTiles(a: Readonly<Record<string, TileOptions>> | undefined, b: Readonly<Record<string, TileOptions>> | undefined): boolean {
  if (!a || !b) return a === b;
  const keys = Object.keys(a);
  if (keys.length !== Object.keys(b).length) return false;
  return keys.every((key) => {
    const y = getOwn(b, key);
    return y !== undefined && sameTileOptions(a[key]!, y);
  });
}

/** Every field the same value, with `bounds` compared only by whether it is given. */
function sameTileOptions(x: TileOptions, y: TileOptions): boolean {
  const fields = new Set([...Object.keys(x), ...Object.keys(y)] as (keyof TileOptions)[]);
  return [...fields].every((f) => (f === 'bounds' ? !x.bounds === !y.bounds : x[f] === y[f]));
}
