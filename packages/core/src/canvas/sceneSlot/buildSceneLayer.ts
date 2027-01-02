/**
 * The scene slot: an adapter's tree as render layers, one per scene layer.
 */
import { createPart, getOwn } from '@weasel-js/registry';
import type { NodeShapes } from '../shapeTrait/nodeShapeRegistry';
import type { Path } from '@weasel-js/geom';
import type { Dims, LayerDims, RenderLayer } from 'core/layers/render';
import type { Bounds } from 'core/viewport/fitViewToBounds';
import type { View } from 'core/viewport/view';
import { cullDrawCommands, viewToMat3, type DrawCommand } from '@weasel-js/renderer';
import { DRAWS_NOTHING, DRAWS_SELF, drawnParts, type PartsNode } from 'core/scene/nodeFields/drawnParts';
import { buildSceneTree, viewOfPlane, type HierarchicalAdapter, type SubtreeCullFor } from './buildSceneTree';
import type { ProposedWalk } from './proposedWalk';
import { proposedBoxes } from '../sceneView/proposedBoxes';
import type { Rect } from '@weasel-js/geom';
import { debugRecordsNodes, debugSinkFrom, slotViewFacts, viewKeyAt } from '../nodeDraw/drawEnvelope';
import { prefersReducedMotion } from '@weasel-js/react';
import type { DebugSink } from '../../debug/types';
import type { NodePaintCtx } from '../shapeTrait/NodeShape';
import { paintMissesView, type PaintBoundsFn } from '../nodeDraw/paintCull';
import { sceneLayerKey } from '../sceneView/sceneLayerPaint';
import { sceneLayerDeps } from '../sceneView/sceneLayerStamps';
import { sceneSlotWalk, slotTreeGeometry, type SceneSlotWalk } from './sceneSlotWalk';
import { createLodWalk, type LadderNode, type LodOptions } from '../lod/lodWalk';
import { paintAtRung } from '../lod/fade';
import type { LodState } from '../lod/lodState';
import { SCENE_TILE_DAMAGE, type TileDamage, type TileOptions } from 'core/layers/tiles';
import type { TileBox } from '@weasel-js/tiles';

/** Scene slot config — describes how to draw one object with its effective pose. */
export interface SceneSlotConfig<TNode extends { id: string }, TPose> {
  /** Paint these, in this order, in place of the adapter's tree: one flat run with no
   *  scene layers, no container clips, and no pose composition. */
  objects?: TNode[];
  /** The pose an object is painted at. Defaults to `adapter.getPose(obj.id)`. `<SceneCanvas>`
   *  hands it each node as the scene shows it, its `pose` an override's or a derived one,
   *  and carries an override's `path` into the box it answers; return a pose placed from
   *  `obj.pose`, or a drag in flight and a rig's motion do not show in this view. */
  toPose?: (obj: TNode) => TPose;
  /** Draw a single object as a `DrawCommand` tree. `ctx` carries a derived
   *  node's path: `<SceneCanvas>` resolves it from the scene, and
   *  `buildSceneLayer` called without one from its adapter. */
  drawOne: (obj: TNode, pose: TPose, view: View, ctx?: NodePaintCtx) => DrawCommand[];
  /** Where an object is drawn, from its world pose: a scene's quantize rule's
   *  `drawn` half. Painting and its cull read it; picking keeps the pose. */
  drawnPose?: (obj: TNode, pose: TPose) => TPose;
  /** The path a container derives from its dependencies' poses, for the clip
   *  it imposes on its subtree — `drawOne`'s `ctx` carries the derived path a
   *  node *paints*, this one the clip it *imposes*. A scene-aware caller
   *  supplies it; left out, both are resolved off the adapter. */
  derivedPathOf?: (obj: TNode, pose: TPose) => Path | null | undefined;
  /** A bare canvas adapter's clip at the node's painted pose and layer scale. In `SceneCanvas`,
   *  declare it on the node with `clip` or `clipFromPose`. */
  clipOf?: (obj: TNode, pose: TPose, scale: number, shownPath?: Path | null) => Path | null;
  /** Per frame, the reader of shown nodes, or null if the walk can use stored nodes. `<SceneCanvas>` fills it in. */
  flagsOf?: () => ((obj: TNode) => TNode) | null;
  /** The painters a container's `clip: 'outline'` is read through: the scene's, which
   *  `<SceneCanvas>` fills in. Absent, `defaultNodeShapes`. */
  shapes?: NodeShapes;
  /** Default ghost alpha for the preview ghost layer. Default 0.85. */
  ghostAlpha?: number;
  /** Per-id alpha multiplier. A node's emitted `DrawCommand[]` is wrapped in a
   *  `{ kind: 'group', alpha }` when the returned value is not 1. */
  alphaFor?: (id: string) => number;
  /**
   * Post-processor for the scene slot's emitted commands: called with the final
   * world-space `DrawCommand[]` each time a scene canvas layer draws (after per-node
   * rotation wrapping and `alphaFor`), once per layer when the slot is split into
   * `scene:<layerId>` layers. Its return value replaces the array handed to the renderer.
   *
   * Commands are world-space — `drawLayers` applies the view transform afterward. Clip
   * nesting is capped at 7 levels; a wrapping group with `clip` consumes one. The
   * preview ghost (drag preview) is not post-processed. Keep this callback stable
   * for tiled layers: replacing it invalidates every tile. Each bake walks the full layer before
   * trimming the processed commands, since this callback can move paint anywhere.
   */
  postProcess?: (cmds: DrawCommand[], view: View, dims: Dims) => DrawCommand[];
  /**
   * Skip what cannot reach the view. A node `paintBounds` places outside the
   * `dims` rectangle under `view` is not painted at all; then, after
   * `postProcess`, `cullDrawCommands` drops any remaining command that cannot
   * reach it — see there for what it can and cannot bound. So `postProcess`
   * sees an empty group where a culled node would have painted.
   *
   * Off by default because it makes the layer's world-space output depend on
   * the view: anything that draws this layer once and shows the result under
   * another view — a cache keyed without `view`, a consumer re-wrapping the
   * commands — would show the first view's cull.
   */
  cull?: boolean;
  /**
   * Where `drawOne`'s output for a node can reach, in the frame it paints in
   * — before the pose rotation the slot wraps it in. `null` for a node it
   * cannot bound cheaply. Read only under `cull`, which skips `drawOne` for a
   * node whose box misses the view, so it must enclose everything `drawOne`
   * paints: a box too small makes a node vanish before it leaves the screen.
   *
   * `<SceneCanvas>` supplies `defaultPaintBounds` while `drawOne` is
   * `defaultDrawOne`. Omit it with any other `drawOne` and culling only
   * trims commands after painting.
   */
  paintBounds?: PaintBoundsFn<TNode, TPose>;
  /** Level of detail for the scene's groups: see `LodOptions`. Painters with a `ladder`, and nodes
   *  with a `lod`, switch representations by size on screen whether or not this is set. */
  lod?: LodOptions;
  /** Scene layers kept as tile pyramids, by id: see `TileOptions`. A tiled layer is baked into
   *  tiles at power-of-two scales and drawn from them, its tiles staled by the boxes each edit moves.
   *  A parallax layer's are kept in its plane's world, which its view of the camera slides. A layer holding a
   *  node clipped or copied by a container on another plane, a node a gesture would add included, draws live:
   *  its picture moves with the camera. With `postProcess`, edits stale the whole layer, and the floor
   *  is pinned only when you provide `bounds`. */
  tiles?: Readonly<Record<string, TileOptions>>;
  /**
   * Keep each scene layer's commands while nothing it paints from changed, so a layer that holds
   * still is not walked again, and the canvas can keep its pixels (`<Canvas retain>`) rather than
   * draw it every frame — a layer of hundreds of nodes beside one that animates, say.
   *
   * Only for a slot whose paint reads nothing but the scene: `drawOne`, the painters it reaches,
   * `alphaFor` and `postProcess` must answer from their arguments and the nodes alone, since a
   * layer is drawn again only when a node on it changes, a container's children change, the zoom
   * or density moves, or a gesture's ghosting does, and, in a scene with a parallax layer, when the
   * view pans. A node under a live animated paint override draws its layer every frame. Ignored for a tiled layer, which its damage keeps, and for the
   * single `scene` layer of a slot with `objects` or an adapter without layers.
   */
  cache?: boolean;
}

/** A scene slot wired to its scene, which can also say which subtrees cannot reach a view
 *  `rect` (screen pixels) by `paintBounds`, for the cull to skip them unwalked. `coarser` lets
 *  boxes taken at a coarser zoom answer, as for a tile bake. */
export interface WiredSceneSlot<TNode extends { id: string }, TPose> extends SceneSlotConfig<TNode, TPose> {
  drawnPoseKey?: object;
  /** The slot's pose converter before the scene supplies shown poses. */
  sourceToPose?: (node: TNode) => TPose;
  subtreeCull?: (rect: Rect, opts?: { coarser?: boolean }) => SubtreeCullFor | undefined;
  /** What this view drew each node as last frame, which its picking reads too. Absent, each frame
   *  picks rungs afresh, with no hysteresis. */
  lodState?: LodState;
  /** Where a tiled scene layer's content lies and what each change moved: see `createSceneTileSources`. */
  tileSourceFor?: (layer: string) => { bounds(): TileBox | null; damage: TileDamage; crossesPlanes?(): boolean };
  /** The camera parallax layers are placed from under `view`, or null to draw every layer at its world
   *  pose. Absent, `view` itself. */
  cameraFor?: (view: View) => View | null;
  /** The nodes the scene's overrides propose now, or null. A tile bake leaves them out, since its tiles outlive
   *  them, and a tiled layer is drawn live where they paint. */
  proposed?: () => ProposedWalk<TNode, TPose> | null;
  /** Under `cache`, what a scene layer's commands are kept by: see `createSceneLayerStamps`. */
  stampOf?: (layer: string) => readonly unknown[];
}

/**
 * Build the scene layer, which draws committed poses. `hideIds()` skips the committed paint
 * of ids the active tool is currently ghosting so the source doesn't show through. With a
 * debug sink on its draw envelope, it records each node's bounds and origin there.
 */
export function buildSceneLayer<TNode extends { id: string }, TPose>(
  cfg: WiredSceneSlot<TNode, TPose>,
  adapter: HierarchicalAdapter<TNode, TPose> | undefined,
  boundsOfFn: ((id: string) => Bounds | null) | undefined,
  hideIds: () => Set<string> | null,
  /** When set, the returned layer carries this `id` and paints ONLY the named
   *  scene layer (the rest are walked for ancestor clips). Omit for the single
   *  bundled `scene` layer. */
  slot?: { id: string; forLayer: string },
  walk: SceneSlotWalk<TNode, TPose> = sceneSlotWalk(cfg, adapter),
): RenderLayer<unknown> {
  const { toPose, adapter: walked } = walk;
  const postProcess = cfg.postProcess;
  const drawnAt = cfg.drawnPose ?? ((_obj: TNode, pose: TPose) => pose);
  // A tile bake is culled to its tile whatever the slot says: a tile shows a small part of the scene.
  const culls = (dims: LayerDims) => cfg.cull === true || dims.bake === true;
  const finish = (cmds: DrawCommand[], view: View, dims: LayerDims): DrawCommand[] => (culls(dims)
    ? cullDrawCommands(cmds, viewToMat3(view), { x: 0, y: 0, width: dims.width, height: dims.height }, dims.dpr)
    : cmds);
  const paintBoundsIn = (dims: LayerDims) =>
    culls(dims) && !(dims.bake && postProcess !== undefined) ? cfg.paintBounds : undefined;
  const culledIn = (view: View, dims: LayerDims) => {
    const paintBounds = paintBoundsIn(dims);
    return paintBounds ? paintMissesView(paintBounds, view, { x: 0, y: 0, width: dims.width, height: dims.height }) : undefined;
  };
  const prunedIn = (dims: LayerDims) => paintBoundsIn(dims) && cfg.subtreeCull
    ? cfg.subtreeCull({ x: 0, y: 0, width: dims.width, height: dims.height }, dims.bake ? { coarser: true } : undefined)
    : undefined;
  // A tile bake is no frame of this view's: it picks rungs afresh, records none, and hands no view key.
  const factsFor = (data: unknown, dims: LayerDims) => slotViewFacts(cfg.lodState, data, !dims.bake);
  const lodFor = (data: unknown, dims: LayerDims) => {
    const { lodState: state, selected } = factsFor(data, dims);
    return createLodWalk<TNode & LadderNode, TPose>({
      shapes: cfg.shapes, dpr: dims.dpr, options: cfg.lod, selected,
      ...(state ? { state, key: slot?.id ?? 'scene', clock: { now: performance.now(), reducedMotion: prefersReducedMotion } } : {}),
    });
  };
  /** One node's paint, wrapped, with its box and origin recorded where a debug sink asks. */
  const paintOne = (
    obj: TNode, pose: TPose, v: View, dims: LayerDims, rung: string | undefined, debugSink: DebugSink | null, data: unknown, canvasView: View,
  ): DrawCommand[] => {
    const viewKey = viewKeyAt(factsFor(data, dims), rung);
    const cmds = walk.paint(obj, pose, v, { dpr: dims.dpr, rung, viewKey });
    // A tile bake paints nodes of a tile, not of the view, so it records none: the frame draws them live instead.
    if (debugSink && !dims.bake) recordDebug(debugSink, obj.id, pose, boundsOfFn ? boundsOfFn(obj.id) : null, v, canvasView);
    return cmds;
  };
  const stampOf = cfg.stampOf;
  const readsPlace = () => postProcess !== undefined || walked!.getLayers().some((l) => l.parallax !== undefined);
  return {
    id: slot?.id ?? 'scene',
    label: slot ? `Scene: ${slot.forLayer}` : 'Scene',
    // A node between two rungs needs the next frame, which nothing else asks for.
    ...(cfg.lodState?.subscribe ? { subscribe: cfg.lodState.subscribe } : {}),
    ...(slot && stampOf && walked && cfg.objects === undefined ? { deps: sceneLayerDeps(stampOf, slot.forLayer, hideIds, culls, readsPlace, cfg.lodState) } : {}),
    draw: (data, view, dims) => {
      const debugSink = debugSinkFrom(data);
      const hidden = hideIds();
      if (walked && cfg.objects === undefined) {
        const filteredDrawOne = (obj: TNode, pose: TPose, v: View, rung?: string): DrawCommand[] =>
          (hidden && hidden.has(obj.id) ? [] : paintOne(obj, pose, v, dims, rung, debugSink, data, view));
        // World-space commands; drawLayers wraps in viewToMat3 automatically.
        const proposed = dims.bake ? null : cfg.proposed?.() ?? null;
        const prune = prunedIn(dims);
        const tree = buildSceneTree(
          (proposed ? proposed.over(walked) : walked) as unknown as Parameters<typeof buildSceneTree>[0],
          filteredDrawOne as unknown as Parameters<typeof buildSceneTree>[1],
          view,
          {
            ...(dims.bake || dims.inPlane ? { camera: null } : cfg.cameraFor ? { camera: cfg.cameraFor(view) } : {}),
            ...slotTreeGeometry(cfg, walk), forLayer: slot?.forLayer, culled: culledIn(view, dims),
            prune: proposed ? proposed.keeping(prune) : prune, lod: lodFor(data, dims),
          } as unknown as Parameters<typeof buildSceneTree>[3],
        );
        return finish(postProcess ? postProcess(tree, view, dims) : tree, view, dims);
      }
      // `cfg.objects`: the caller's own list, which has no scene layers to split by.
      const children: DrawCommand[] = [];
      const culled = culledIn(view, dims);
      const lod = lodFor(data, dims);
      const flagsOf = cfg.flagsOf?.();
      const draw = (obj: TNode, pose: TPose, v: View, rung?: string) =>
        paintOne(obj, pose, v, dims, rung, debugSink, data, view);
      for (const stored of cfg.objects ?? []) {
        const obj = flagsOf ? flagsOf(stored) : stored;
        const parts = hidden?.has(obj.id) ? DRAWS_NOTHING : drawnParts(obj as PartsNode, true);
        if ((parts & DRAWS_SELF) === 0) continue;
        // One pose for its rung, its cull and its paint, as the tree walk has.
        const at = drawnAt(obj, toPose(obj));
        const pick = lod.pick(obj as TNode & LadderNode, at, view) ?? null;
        // The cull bounds the full paint, not a coarser rung's.
        if ((pick === null || (pick.rung === 'full' && pick.fade === undefined)) && culled?.(obj, at)) continue;
        for (const cmd of paintAtRung(draw, obj, at, view, pick)) children.push(cmd);
      }
      lod.end();
      // World-space commands; drawLayers wraps in viewToMat3 automatically.
      return finish(postProcess ? postProcess(children, view, dims) : children, view, dims);
    },
  };
}

/** Record a painted node's box, and its origin: the pose's corner, else the box's. */
function recordDebug(sink: DebugSink, id: string, pose: unknown, b: Bounds | null, plane: View, canvas: View): void {
  if (b) sink.recordBounds(id, { x: b.x, y: b.y, width: b.width, height: b.height });
  const at = pose as { x?: number; y?: number } | null | undefined;
  const project = (value: number, from: number, to: number, zoom: number, canvasZoom: number) =>
    plane === canvas ? value : to + (value - from) * zoom / canvasZoom;
  sink.recordOrigin(id, {
    x: at?.x === undefined ? b?.x ?? 0 : project(at.x, plane.x, canvas.x, plane.scale.x, canvas.scale.x),
    y: at?.y === undefined ? b?.y ?? 0 : project(at.y, plane.y, canvas.y, plane.scale.y, canvas.scale.y),
  });
}

const wholeLayerDamage = createPart((damage: TileDamage): TileDamage => ({
  since() {
    const hit = damage.since();
    return hit === 'all' || hit.length > 0 ? 'all' : hit;
  },
}));

function addOverlay(
  custom: TileOptions['over'], proposed: TileOptions['over'],
): TileOptions['over'] {
  if (!custom || !proposed) return custom ?? proposed;
  return (view, dims) => {
    const a = custom(view, dims);
    if (a === 'all') return a;
    const b = proposed(view, dims);
    if (b === 'all' || a.length === 0) return b;
    return b.length === 0 ? a : [...a, ...b];
  };
}

/**
 * The scene slot as one canvas layer **per scene layer** — keyed `scene:<layerId>` — so
 * consumers can interleave custom layers *between* scene layers via the standard slot
 * anchoring (`before: 'scene:plantings'`). A single `scene` layer when `cfg.objects` replaces
 * the tree, or the adapter declares no layers.
 */
export function buildSceneLayers<TNode extends { id: string }, TPose>(
  cfg: WiredSceneSlot<TNode, TPose>,
  adapter: HierarchicalAdapter<TNode, TPose> | undefined,
  boundsOfFn: ((id: string) => Bounds | null) | undefined,
  hideIds: () => Set<string> | null,
): Array<{ key: string; layer: RenderLayer<unknown> }> {
  const sceneLayerIds =
    cfg.objects === undefined && adapter ? adapter.getLayers().map((l) => l.id) : null;
  if (!sceneLayerIds || sceneLayerIds.length === 0) {
    return [{ key: 'scene', layer: buildSceneLayer(cfg, adapter, boundsOfFn, hideIds) }];
  }
  const walk = sceneSlotWalk(cfg, adapter);
  return sceneLayerIds.map((id) => {
    const layer = buildSceneLayer(cfg, adapter, boundsOfFn, hideIds, { id: sceneLayerKey(id), forLayer: id }, walk);
    const opts = getOwn(cfg.tiles, id);
    if (opts) {
      const source = cfg.tileSourceFor?.(id);
      // Its damage keeps a tiled layer; deps holding the zoom would stale every tile. What a bake reads besides the
      // scene does go in, by value: another collapse size draws every tile differently.
      const bakeDeps = [cfg.lod?.collapseBelowPx, cfg.postProcess, cfg.drawnPoseKey ?? cfg.drawnPose, cfg.shapes];
      if (!source) {
        bakeDeps.push(cfg.drawOne, cfg.toPose, cfg.alphaFor, cfg.derivedPathOf, cfg.clipOf, cfg.paintBounds, cfg.flagsOf, adapter);
      }
      layer.deps = source ? () => bakeDeps : () => {
        const hidden = hideIds();
        return hidden?.size ? [...bakeDeps, ...[...hidden].sort()] : bakeDeps;
      };
      const unbounded = cfg.postProcess !== undefined;
      const sceneDamage = unbounded && source ? wholeLayerDamage(source.damage) : source?.damage;
      const bounds = opts.bounds ?? (source && !unbounded ? () => source.bounds() : undefined);
      const over = addOverlay(opts.over, cfg.proposed
        ? (view, dims) => proposedBoxes(cfg, walk, id, hideIds(), view, dims)
        : undefined);
      layer.tiles = {
        ...opts,
        ...(bounds ? { bounds } : {}),
        ...(sceneDamage ? opts.damage ? { [SCENE_TILE_DAMAGE]: sceneDamage } : { damage: sceneDamage } : {}),
        ...(over ? { over } : {}),
        // While a debug sink records each node as it is painted, which kept tiles would skip, the frame draws it live.
        live: (data) => opts.live?.(data) === true || debugRecordsNodes(data),
        plane: opts.plane ?? ((view) => {
          const camera = cfg.cameraFor ? cfg.cameraFor(view) : view;
          const shown = adapter!.getLayers();
          if (camera === null || !shown.some((l) => l.parallax)) return view;
          if (source?.crossesPlanes?.() || cfg.proposed?.()?.crossesPlanes(id)) return null;
          return viewOfPlane(view, camera, shown.find((l) => l.id === id)?.parallax);
        }),
      };
    }
    return { key: sceneLayerKey(id), layer };
  });
}
