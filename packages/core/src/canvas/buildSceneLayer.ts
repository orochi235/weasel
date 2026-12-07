/**
 * The scene slot: an adapter's tree as render layers, one per scene layer.
 */
import { getOwn } from '@weasel-js/registry';
import type { NodeShapes } from './nodeShapeRegistry';
import type { Path } from '@weasel-js/geom';
import type { Dims, LayerDims, RenderLayer } from 'core/layers/render';
import type { Bounds } from 'core/viewport/fitViewToBounds';
import type { View } from 'core/viewport/view';
import { cullDrawCommands, viewToMat3, type DrawCommand } from '@weasel-js/renderer';
import { adapterDerivedPathOf, type DerivingAdapter } from './adapterDerivedPath';
import { withoutInheritedFrame } from './derivedPath';
import { composedReads } from './adapterWorldPose';
import { hidesSubtree } from 'core/scene/nodeGates';
import { buildSceneTree, type HierarchicalAdapter, type SubtreeCullFor } from './buildSceneTree';
import type { Rect } from '@weasel-js/geom';
import { debugSinkFrom } from './drawEnvelope';
import type { DebugSink } from '../debug/types';
import type { NodePaintCtx } from './NodeShape';
import { paintMissesView, type PaintBoundsFn } from './paintCull';
import { pixelScaleCtx } from './pixelScale';
import { sceneLayerKey } from './sceneLayerPaint';
import { sceneLayerDeps } from './sceneLayerStamps';
import { wrapNodeOutput } from './wrapNodeOutput';
import { createLodWalk, type LadderNode, type LodOptions } from './lod/lodWalk';
import type { LodState } from './lod/lodState';
import type { TileDamage, TileOptions } from 'core/layers/tiles';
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
  derivedPathOf?: (obj: TNode, pose: TPose) => Path | null;
  /** The painters a container's `clip: 'outline'` is read through: the scene's, which
   *  `<SceneCanvas>` fills in. Absent, `defaultNodeShapes`. */
  shapes?: NodeShapes;
  /** Default ghost alpha for the move-overlay slot. Default 0.85. */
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
   * move-overlay ghost (drag preview) is not post-processed.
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
   *  A parallax layer draws live. */
  tiles?: Readonly<Record<string, TileOptions>>;
  /**
   * Keep each scene layer's commands while nothing it paints from changed, so a layer that holds
   * still is not walked again, and the canvas can keep its pixels (`<Canvas retain>`) rather than
   * draw it every frame — a layer of hundreds of nodes beside one that animates, say.
   *
   * Only for a slot whose paint reads nothing but the scene: `drawOne`, the painters it reaches,
   * `alphaFor` and `postProcess` must answer from their arguments and the nodes alone, since a
   * layer is drawn again only when a node on it changes, a container's children change, the zoom
   * or density moves, or a gesture's ghosting does. A node under a live animated paint override
   * draws its layer every frame. Ignored for a tiled layer, which its damage keeps, and for the
   * single `scene` layer of a slot with `objects` or an adapter without layers.
   */
  cache?: boolean;
}

/** A scene slot wired to its scene, which can also say which subtrees cannot reach a view
 *  `rect` (screen pixels) by `paintBounds`, for the cull to skip them unwalked. `coarser` lets
 *  boxes taken at a coarser zoom answer, as for a tile bake. */
export interface WiredSceneSlot<TNode extends { id: string }, TPose> extends SceneSlotConfig<TNode, TPose> {
  subtreeCull?: (rect: Rect, opts?: { coarser?: boolean }) => SubtreeCullFor | undefined;
  /** What this view drew each node as last frame, which its picking reads too. Absent, each frame
   *  picks rungs afresh, with no hysteresis. */
  lodState?: LodState;
  /** Where a tiled scene layer's content lies and what each change moved: see `createSceneTileSources`. */
  tileSourceFor?: (layer: string) => { bounds(): TileBox | null; damage: TileDamage };
  /** Under `cache`, what a scene layer's commands are kept by: see `createSceneLayerStamps`. */
  stampOf?: (layer: string) => readonly unknown[];
}

/**
 * `cfg`'s `drawOne` and clip lookup, resolving derived paths off the adapter
 * when nothing scene-aware filled `derivedPathOf` in.
 */
function withAdapterDerivedPaths<TNode extends { id: string }, TPose>(
  cfg: SceneSlotConfig<TNode, TPose>,
  adapter: HierarchicalAdapter<TNode, TPose> | undefined,
  toPose: (obj: TNode) => TPose,
): Pick<SceneSlotConfig<TNode, TPose>, 'drawOne' | 'derivedPathOf'> {
  const drawOne = cfg.drawOne;
  if (cfg.derivedPathOf !== undefined || !drawOne || !adapter) return cfg;
  // An adapter that composes but cannot say where a node is drawn gets the walk's fold.
  const answersWorld = typeof (adapter as Partial<DerivingAdapter<TPose>>).getWorldPose === 'function';
  const asIs = cfg.toPose === undefined && (adapter.composePose === undefined || answersWorld);
  const pathOf = adapterDerivedPathOf<TPose>(asIs ? adapter : toPoseReads(adapter, toPose));
  // The pose wrap turns a node by its containers as well as itself, as the scene-wired slot undoes.
  const paintedPathOf = adapter.composePose === undefined
    ? (obj: TNode) => pathOf(obj.id)
    : (obj: TNode, pose: TPose) => {
        const path = pathOf(obj.id);
        return path === null ? null : withoutInheritedFrame(path, pose, toPose(obj));
      };
  return {
    derivedPathOf: (obj) => pathOf(obj.id),
    drawOne: (obj, pose, view, ctx) => ((obj as { dependsOn?: unknown }).dependsOn === undefined
      ? drawOne(obj, pose, view, ctx)
      : drawOne(obj, pose, view, { ...ctx, derivedPath: paintedPathOf(obj, pose) })),
  };
}

/** What deriving reads of `adapter` when `toPose` says where each node is: the local pose, which a
 *  composing adapter folds up the parent chain as the walk does, so a dependency is read where it is drawn. */
function toPoseReads<TNode extends { id: string }, TPose>(
  adapter: HierarchicalAdapter<TNode, TPose>,
  toPose: (obj: TNode) => TPose,
): DerivingAdapter<TPose> {
  return composedReads(adapter, (id) => {
    const obj = adapter.getNode(id);
    return obj ? toPose(obj) : adapter.getPose(id);
  });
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
): RenderLayer<unknown> {
  const toPose =
    cfg.toPose ??
    ((obj: TNode) => (adapter ? adapter.getPose(obj.id) : (obj as unknown as TPose)));
  const { drawOne, derivedPathOf } = withAdapterDerivedPaths(cfg, adapter, toPose);
  const postProcess = cfg.postProcess;
  const drawnAt = cfg.drawnPose ?? ((_obj: TNode, pose: TPose) => pose);
  // A tile bake is culled to its tile whatever the slot says: a tile shows a small part of the scene.
  const culls = (dims: LayerDims) => cfg.cull === true || dims.bake === true;
  const finish = (cmds: DrawCommand[], view: View, dims: LayerDims): DrawCommand[] => (culls(dims)
    ? cullDrawCommands(cmds, viewToMat3(view), { x: 0, y: 0, width: dims.width, height: dims.height }, dims.dpr)
    : cmds);
  const paintBoundsIn = (dims: LayerDims) => (culls(dims) ? cfg.paintBounds : undefined);
  const culledIn = (view: View, dims: LayerDims) => {
    const paintBounds = paintBoundsIn(dims);
    return paintBounds ? paintMissesView(paintBounds, view, { x: 0, y: 0, width: dims.width, height: dims.height }) : undefined;
  };
  const prunedIn = (dims: LayerDims) => paintBoundsIn(dims) && cfg.subtreeCull
    ? cfg.subtreeCull({ x: 0, y: 0, width: dims.width, height: dims.height }, dims.bake ? { coarser: true } : undefined)
    : undefined;
  const ctxIn = paintCtxFor(cfg.shapes);
  const lodFor = (dims: LayerDims) => createLodWalk<TNode & LadderNode, TPose>({
    shapes: cfg.shapes, dpr: dims.dpr, options: cfg.lod,
    // A tile bake is no frame of this view's: it picks rungs afresh and records none.
    ...(cfg.lodState && !dims.bake ? { state: cfg.lodState, key: slot?.id ?? 'scene' } : {}),
  });
  /** One node's paint, wrapped, with its box and origin recorded where a debug sink asks. */
  const paintOne = (obj: TNode, pose: TPose, v: View, dims: LayerDims, rung: string | undefined, debugSink: DebugSink | null): DrawCommand[] => {
    const cmds = drawOne(obj, pose, v, ctxIn(v, dims.dpr, rung));
    if (debugSink) recordDebug(debugSink, obj.id, pose, boundsOfFn ? boundsOfFn(obj.id) : null);
    return wrapNodeOutput(cmds, pose, cfg.alphaFor ? cfg.alphaFor(obj.id) : 1);
  };
  const walked = adapter && cfg.toPose ? withPoses(adapter, toPose) : adapter;
  const stampOf = cfg.stampOf;
  return {
    id: slot?.id ?? 'scene',
    label: slot ? `Scene: ${slot.forLayer}` : 'Scene',
    ...(slot && stampOf && walked && cfg.objects === undefined ? { deps: sceneLayerDeps(stampOf, slot.forLayer, hideIds, culls, postProcess !== undefined) } : {}),
    draw: (data, view, dims) => {
      const debugSink = debugSinkFrom(data);
      const hidden = hideIds();
      if (walked && cfg.objects === undefined) {
        const filteredDrawOne = (obj: TNode, pose: TPose, v: View, rung?: string): DrawCommand[] =>
          (hidden && hidden.has(obj.id) ? [] : paintOne(obj, pose, v, dims, rung, debugSink));
        // World-space commands; drawLayers wraps in viewToMat3 automatically.
        const tree = buildSceneTree(
          walked as unknown as Parameters<typeof buildSceneTree>[0],
          filteredDrawOne as unknown as Parameters<typeof buildSceneTree>[1],
          view,
          slot?.forLayer,
          derivedPathOf as Parameters<typeof buildSceneTree>[4],
          culledIn(view, dims) as Parameters<typeof buildSceneTree>[5],
          cfg.drawnPose as Parameters<typeof buildSceneTree>[6],
          view,
          cfg.shapes,
          prunedIn(dims),
          lodFor(dims) as unknown as Parameters<typeof buildSceneTree>[10],
        );
        return finish(postProcess ? postProcess(tree, view, dims) : tree, view, dims);
      }
      // `cfg.objects`: the caller's own list, which has no scene layers to split by.
      const children: DrawCommand[] = [];
      const culled = culledIn(view, dims);
      const lod = lodFor(dims);
      for (const obj of cfg.objects ?? []) {
        if ((hidden && hidden.has(obj.id)) || hidesSubtree(obj as { hidden?: boolean })) continue;
        // One pose for its rung, its cull and its paint, as the tree walk has.
        const at = drawnAt(obj, toPose(obj));
        const pick = lod.pick(obj as TNode & LadderNode, at, view) ?? null;
        if (pick?.rung === 'none') continue;
        // The cull bounds the full paint, not a coarser rung's.
        if ((pick === null || pick.rung === 'full') && culled?.(obj, at)) continue;
        for (const cmd of paintOne(obj, at, view, dims, pick?.rung, debugSink)) children.push(cmd);
      }
      lod.end();
      // World-space commands; drawLayers wraps in viewToMat3 automatically.
      return finish(postProcess ? postProcess(children, view, dims) : children, view, dims);
    },
  };
}

/** `a` with `getPose` answering `toPose`, every other call forwarded to `a` itself, so a class
 *  adapter's methods keep their own receiver. */
function withPoses<TNode extends { id: string }, TPose>(
  a: HierarchicalAdapter<TNode, TPose>,
  toPose: (obj: TNode) => TPose,
): HierarchicalAdapter<TNode, TPose> {
  return {
    getLayers: () => a.getLayers(),
    getNode: (id) => a.getNode(id),
    getChildren: (id) => a.getChildren(id),
    getPose: (id) => {
      const obj = a.getNode(id);
      return obj ? toPose(obj) : a.getPose(id);
    },
    ...(a.composePose ? { composePose: a.composePose.bind(a) } : {}),
    ...(a.childFrame ? { childFrame: a.childFrame.bind(a) } : {}),
    ...(a.pickIdOf ? { pickIdOf: a.pickIdOf.bind(a) } : {}),
  };
}

/** Record a painted node's box, and its origin: the pose's corner, else the box's. */
function recordDebug(sink: DebugSink, id: string, pose: unknown, b: Bounds | null): void {
  if (b) sink.recordBounds(id, { x: b.x, y: b.y, width: b.width, height: b.height });
  const ox = (pose as { x?: number } | null | undefined)?.x ?? (b ? b.x : 0);
  const oy = (pose as { y?: number } | null | undefined)?.y ?? (b ? b.y : 0);
  sink.recordOrigin(id, { x: ox, y: oy });
}

/** The paint ctx for a view at a density: its pixel scale, the slot's painters, and the node's rung. */
function paintCtxFor(shapes: NodeShapes | undefined): (v: View, dpr: number, rung: string | undefined) => NodePaintCtx {
  let base: NodePaintCtx | undefined;
  let withShapes: NodePaintCtx = {};
  return (v, dpr, rung) => {
    let ctx = pixelScaleCtx(v, dpr);
    if (shapes) {
      // Shared across a frame's nodes, as `pixelScaleCtx`'s own is.
      if (ctx !== base) { base = ctx; withShapes = { ...ctx, shapes }; }
      ctx = withShapes;
    }
    return rung === undefined ? ctx : { ...ctx, rung };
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
  const parallax = new Set(adapter!.getLayers().filter((l) => l.parallax).map((l) => l.id));
  return sceneLayerIds.map((id) => {
    const layer = buildSceneLayer(cfg, adapter, boundsOfFn, hideIds, { id: sceneLayerKey(id), forLayer: id });
    const opts = getOwn(cfg.tiles, id);
    // A plane moves against the camera's world, which tiles are kept in.
    if (opts && !parallax.has(id)) {
      const source = cfg.tileSourceFor?.(id);
      // Its damage keeps a tiled layer; deps holding the zoom would stale every tile.
      delete layer.deps;
      layer.tiles = {
        ...opts,
        ...(opts.bounds ?? source ? { bounds: opts.bounds ?? (() => source!.bounds()) } : {}),
        ...(opts.damage ?? source ? { damage: opts.damage ?? source!.damage } : {}),
      };
    }
    return { key: sceneLayerKey(id), layer };
  });
}
