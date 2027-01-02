/**
 * The tiled layers of a scene view that walks the scene itself, as `<SceneViewCanvas>` and a render
 * worker do. Each is the render layer `<SceneCanvas>` builds for it, drawn from its tiles by the same
 * `drawOneLayer`, so the two paths share how a tile is baked and placed; what is kept here is the view's damage feed.
 */
import type { DrawCommand } from '@weasel-js/renderer';
import type { LayerDims } from 'core/layers/dims';
import { drawOneLayer, type RenderLayer } from 'core/layers/render';
import type { TileHost } from 'core/layers/tileHost';
import type { TileOptions } from 'core/layers/tiles';
import type { Node, Scene } from 'core/scene/types';
import type { View } from 'core/viewport/view';
import { buildSceneLayers, type SceneSlotConfig } from '../sceneSlot/buildSceneLayer';
import { tilePaintBounds } from '../nodeDraw/defaultDrawOne';
import type { LodOptions } from '../lod/lodWalk';
import type { SceneViewDrawOne } from '../shapeTrait/NodeShape';
import type { PaintBoundsFn } from '../nodeDraw/paintCull';
import type { PaintOverrides } from '../nodeDraw/paintOverrides';
import { createSceneTileSources, type SceneTileSources } from '../reach/tileDamage';
import { sceneToAdapter } from '../sceneAdapter/sceneAdapter';
import { sceneLayerKey } from './sceneLayerPaint';
import { wireSceneSlotToScene } from '../sceneSlot/sceneSlotWiring';

/** How a view paints a scene, as far as its tiles' content goes. */
export interface TiledViewPaint<TData, TLayer extends string, TPose> {
  scene: Scene<TData, TLayer, TPose>;
  drawOne: SceneViewDrawOne<TData, TLayer, TPose>;
  paintBounds?: PaintBoundsFn<Node<TData, TLayer, TPose>, TPose>;
  alphaFor?: (id: string) => number;
  overrides?: PaintOverrides;
  lod?: LodOptions;
  /** The camera parallax layers are placed from, null for none. Absent, the view itself. */
  camera?: View | null;
}

/** One frame's tiled layers, for `buildSceneViewCommands` to leave out of its walk and put in their places. */
export interface TiledViewLayers {
  /** The scene layers drawn from tiles. */
  readonly ids: ReadonlySet<string>;
  /** Scene layer `id` from its tiles, in screen space. */
  draw(id: string, view: View, dims: LayerDims): DrawCommand[];
}

/** One view's tiled layers, kept across its frames. */
export interface SceneViewTiles {
  /** This frame's, drawn through `host`. */
  frame<TData, TLayer extends string, TPose>(
    host: TileHost, tiles: Readonly<Record<string, TileOptions>>, paint: TiledViewPaint<TData, TLayer, TPose>,
  ): TiledViewLayers;
  /** The nodes `ids` paint differently though the scene has not changed, as under a new alpha. */
  repaint(ids: Iterable<string>): void;
}

/** The tiled layers of one view. A view needs its own: a damage feed is drained by the view that reads it. */
export function createSceneViewTiles(): SceneViewTiles {
  let kept: { scene: unknown; drawOne: unknown; paintBounds: unknown; collapseBelowPx: number | undefined; sources: SceneTileSources } | null = null;
  let animated: PaintOverrides | undefined;
  return {
    frame<TData, TLayer extends string, TPose>(host: TileHost, tiles: Readonly<Record<string, TileOptions>>, { scene, drawOne, paintBounds, alphaFor, overrides, lod, camera }: TiledViewPaint<TData, TLayer, TPose>): TiledViewLayers {
      const bounds = tilePaintBounds(drawOne, paintBounds);
      animated = overrides;
      // Fresh sources stale every tile, which another painter's hold.
      if (kept?.scene !== scene || kept.drawOne !== drawOne || kept.paintBounds !== bounds || kept.collapseBelowPx !== lod?.collapseBelowPx) {
        kept = { scene, drawOne, paintBounds: bounds, collapseBelowPx: lod?.collapseBelowPx, sources: createSceneTileSources(scene, bounds, undefined, () => animated, lod) };
      }
      // A tile shows a small part of the scene, and so does what is drawn live through its tiles.
      const slot: SceneSlotConfig<Node<TData, TLayer, TPose>, TPose> = { drawOne, tiles, cull: true, ...(paintBounds ? { paintBounds } : {}), ...(lod ? { lod } : {}) };
      const wired = wireSceneSlotToScene(slot, scene, alphaFor, overrides, undefined, kept.sources);
      if (camera !== undefined) wired.cameraFor = () => camera;
      const layers = new Map<string, RenderLayer<unknown>>(
        buildSceneLayers(wired, sceneToAdapter(scene), undefined, () => null).filter(({ layer }) => layer.tiles).map(({ key, layer }) => [key, layer]),
      );
      return {
        ids: new Set(scene.layers.filter((l) => layers.has(sceneLayerKey(l.id))).map((l) => l.id)),
        draw: (id, view, dims) => drawOneLayer(layers.get(sceneLayerKey(id))!, undefined, view, dims, undefined, undefined, host),
      };
    },
    repaint(ids) {
      kept?.sources.repaint(ids);
    },
  };
}
