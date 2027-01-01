/**
 * `renderSceneToCanvas` — substrate for detached, read-only scene views
 * (`<SceneViewCanvas>` / `<MinimapCanvas>`). Given a `<canvas>`, a `Scene`,
 * a `View`, and a per-node `drawOne`, render one frame.
 */

import { sceneClipOf } from '../nodeDraw/sceneOutlineClip';
import { drawnPoseOf } from 'core/scene/poseWrites/outputGrid';
import type { WeaselRenderer } from '@weasel-js/renderer';
import { cachedCanvasRenderer, paintCanvas, resolveDpr, sizeForPaint } from '../backend/canvasRenderer';
import { viewToMat3 } from '@weasel-js/geom';
import type { DrawCommand } from '@weasel-js/renderer';
import type { View } from '../../core/viewport/view';
import type { Node, NodeId, Scene } from '../../core/scene/types';
import { wrapNodeOutput } from '../sceneSlot/wrapNodeOutput';
import { createLodWalk, type LodClock, type LodOptions } from '../lod/lodWalk';
import { viewKeyOf, type LodState } from '../lod/lodState';
import { buildSceneTree, type HierarchicalAdapter } from '../sceneSlot/buildSceneTree';
import { scenePickIds } from '../pixelReads/scenePickIds';
import { sceneToAdapter } from '../sceneAdapter/sceneAdapter';
import { withInheritedPaints } from '../shapeTrait/inheritedPaints';
import { sceneCullPaintBounds } from '../sceneSlot/sceneSlotWiring';
import { withSceneShapes } from '../shapeTrait/sceneShapes';
import { nodeShapesOf } from '../shapeTrait/nodeShapeRegistry';
import { withDerivedPaths } from '../nodeDraw/derivedPath';
import { withPaintOverrides, type PaintOverrides } from '../nodeDraw/paintOverrides';
import type { SceneViewDrawOne } from '../shapeTrait/NodeShape';
import { paintedSceneLayers } from './sceneLayerPaint';
import { cullDrawCommands } from '@weasel-js/renderer';
import { noteOnceWalk, sceneSubtreeCull } from '../reach/sceneVisibility';
import { paintMissesView, type CullTally, type PaintBoundsFn } from '../nodeDraw/paintCull';
import { paintBoundsFor } from '../nodeDraw/defaultDrawOne';
import { pixelScaleCtx } from '../headless/pixelScale';
import { shownNodeReader, shownLookup } from 'core/scene/nodeState/nodeAsShown';
import { previewPathsOf, proposedWalkOf, withProposedLookup } from '../sceneSlot/proposedWalk';
import type { TiledViewLayers } from './sceneViewTiles';

export type { SceneViewDrawOne } from '../shapeTrait/NodeShape';

/**
 * Which scene layers a detached view paints, on top of each layer's own
 * `visible` flag. Keyed the way `<SceneCanvas>` keys its scene layers —
 * `scene:<layerId>` — so the map a main canvas takes serves its minimap too.
 */
export interface SceneViewLayers {
  /** `false` hides that layer in this view. It cannot show one the scene hides. */
  layerVisibility?: Record<string, boolean>;
  /** Paint order, bottom first. A listed order is the whole list: a scene
   *  layer left out of it is not painted. */
  layerOrder?: readonly string[];
}

/** The view size `buildSceneViewCommands` culls to, the density it will be
 *  painted at, and how it bounds a node's paint before painting it. */
export interface SceneViewCull<TData, TLayer extends string, TPose> {
  width: number;
  height: number;
  dpr: number;
  paintBounds?: PaintBoundsFn<Node<TData, TLayer, TPose>, TPose>;
  /** These commands are drawn once, as an export's are, so no visibility index is built for the scene's
   *  first such draw, nor for this zoom where a coarser one's serves. */
  once?: boolean;
}

/** What to draw into an existing canvas: the scene, the view, and the same
 *  painting hooks `<SceneCanvas>` takes, its animated paint among them. */
export interface RenderSceneToCanvasArgs<TData, TLayer extends string, TPose> extends PaintOverrides {
  /** The DOM canvas to paint into. The first call on a given canvas creates
   *  its renderer and later calls reuse it;
   *  `releaseCanvasRenderer(canvas)` frees it. */
  canvas: HTMLCanvasElement;
  scene: Scene<TData, TLayer, TPose>;
  /** Camera view applied to scene and `extraCommands` alike. */
  view: View;
  /** CSS-pixel size. The drawing buffer is set to `width × dpr` and
   *  `height × dpr`; the element's CSS size is the caller's to set. */
  width: number;
  height: number;
  drawOne: SceneViewDrawOne<TData, TLayer, TPose>;
  /** Commands appended after the scene-node output, wrapped in the same view
   *  transform as scene commands. */
  extraCommands?: DrawCommand[];
  /** Per-id alpha multiplier, mirroring `<SceneCanvas>`'s scene-slot
   *  `alphaFor`. Defaults to `() => 1`. */
  alphaFor?: (id: string) => number;
  /** Per-view layer visibility. See {@link SceneViewLayers}. */
  layerVisibility?: SceneViewLayers['layerVisibility'];
  /** Per-view layer order. See {@link SceneViewLayers}. */
  layerOrder?: SceneViewLayers['layerOrder'];
  /** Skip what cannot reach the `width × height` view: nodes `paintBounds`
   *  places outside it are not painted, and scene commands that cannot reach
   *  it are dropped before the renderer — the scene slot's `cull`. Off by
   *  default. `extraCommands` are never culled. */
  cull?: boolean;
  /** Where `drawOne`'s output for a node can reach, as on the scene slot.
   *  Defaults to `defaultPaintBounds` when `drawOne` is `defaultDrawOne`. */
  paintBounds?: PaintBoundsFn<Node<TData, TLayer, TPose>, TPose>;
  /** Device-pixel ratio. Defaults to `window.devicePixelRatio || 1` when
   *  available, otherwise 1. */
  dpr?: number;
}

/** Test seam: the renderer `renderSceneToCanvas` created for a canvas. Not
 *  re-exported from the barrel. */
export function __getCachedRendererForTest(
  canvas: HTMLCanvasElement,
): WeaselRenderer | undefined {
  return cachedCanvasRenderer(canvas);
}

/**
 * Present a `Scene` as the reading surface `buildSceneTree` walks: the scene
 * adapter's own reads, under this view's layer list.
 */
function sceneAsHierarchy<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
  layers: SceneViewLayers = {},
): HierarchicalAdapter<Node<TData, TLayer, TPose>, TPose> {
  const { getNode, getChildren, getPose, composePose, childFrame } = sceneToAdapter(scene);
  const pickIds = scenePickIds(scene);
  return {
    getLayers: () => {
      const authored = scene.layers;
      const painted = paintedSceneLayers(authored, layers);
      if (painted === authored) return authored;
      const included = new Set(painted.map((layer) => layer.id));
      return [
        ...painted,
        ...authored.filter((layer) => !included.has(layer.id)).map((layer) => ({ ...layer, visible: false })),
      ];
    },
    getNode,
    getChildren,
    getPose,
    ...(composePose ? { composePose } : {}),
    ...(childFrame ? { childFrame } : {}),
    pickIdOf: (id) => pickIds.pickIdOf(id),
    childrenVersion: (id) => scene.childrenVersion(id as NodeId),
  };
}

/**
 * Build the DrawCommand list that `renderSceneToCanvas` would dispatch, in
 * screen space. Pure — no GL, no DOM. Walks the scene through `buildSceneTree`,
 * the same walk `<SceneCanvas>` uses, which is what keeps hidden layers
 * unpainted and container clips applied here.
 *
 * Each node's commands go through `wrapNodeOutput` — pose rotation, then the
 * `alphaFor` multiplier — so a `drawOne` that rotates its own output rotates
 * twice; emit unrotated geometry and let the pose drive it.
 *
 * Output is one group per **visible** layer, in scene-layer order (or
 * `layers.layerOrder`), each holding one group per node on that layer, all in
 * one group under the view. `tiled` layers are drawn from their tiles in their
 * places instead, each parting the rest into one such group below it and one above.
 */
export function buildSceneViewCommands<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
  view: View,
  drawOne: SceneViewDrawOne<TData, TLayer, TPose>,
  extraCommands?: ReadonlyArray<DrawCommand>,
  alphaFor?: (id: string) => number,
  /** This view's own layer visibility and order. */
  layers?: SceneViewLayers,
  /** Animated paint to lay over the nodes, typically an animator. */
  overrides?: PaintOverrides,
  /** Cull the scene to this CSS-pixel view size — see
   *  `RenderSceneToCanvasArgs.cull`. Omit to paint every node. */
  cull?: SceneViewCull<TData, TLayer, TPose>,
  /** Device pixels per CSS pixel these commands will be painted at, which
   *  sizes resolution-dependent paint (`NodePaintCtx.pixelScale`). Defaults
   *  to `cull`'s, and otherwise to `window.devicePixelRatio`. */
  dpr: number = cull?.dpr ?? resolveDpr(undefined),
  /** The camera parallax layers are placed from — see `buildSceneTree`. Default `view`; null
   *  draws every layer at its world pose. */
  camera: View | null = view,
  /** Level of detail for the groups, and the record of what this view drew last frame for its
   *  hysteresis. Without a record each node takes the rung its size reaches. A `clock` lets a change of rung fade over
   *  frames, for a view that draws another while its record is `fading`. */
  lod?: { options?: LodOptions; state?: LodState; clock?: LodClock; selected?: readonly string[] },
  /** The layers this view draws from tiles, at `size` CSS pixels. */
  tiled?: { layers: TiledViewLayers; size: { width: number; height: number } },
): DrawCommand[] {
  const shown = withProposedLookup(scene, shownLookup(scene));
  const paths = previewPathsOf(scene);
  const derivedOnly = withDerivedPaths(scene, withSceneShapes(scene, withInheritedPaints(shown, drawOne)), undefined, paths.paint);
  const derived = withPaintOverrides(overrides, derivedOnly);
  const drawnAt = drawnPoseOf(scene);
  // Nodes painted, and those of them standing wholly in the cull rect.
  let painted = 0;
  const tally: CullTally = { inside: 0 };
  const wrappedDrawOne = (
    node: Node<TData, TLayer, TPose>,
    pose: TPose,
    v: View,
    rung?: string,
  ): DrawCommand[] => {
    painted++;
    const overrideAlpha = scene.overrides.read(node.id as NodeId)?.alpha ?? 1;
    const ctx = pixelScaleCtx(v, dpr);
    return wrapNodeOutput(
      derived(node, pose, v, rung === undefined ? ctx : { ...ctx, rung, ...(lod?.state ? { viewKey: viewKeyOf(lod.state) } : {}) }),
      pose,
      (alphaFor ? alphaFor(node.id) : 1) * overrideAlpha,
    );
  };

  const stored = sceneAsHierarchy(scene, layers);
  const proposed = proposedWalkOf(scene);
  const hierarchy = proposed ? proposed.over(stored) : stored;

  const cullRect = cull ? { x: 0, y: 0, width: cull.width, height: cull.height } : undefined;
  const culled = cullRect && cull?.paintBounds
    ? paintMissesView(sceneCullPaintBounds(scene, cull.paintBounds, shown), view, cullRect, tally)
    : undefined;
  const prune = cullRect && cull?.paintBounds ? sceneSubtreeCull(scene, cull.paintBounds, cullRect, undefined, { once: cull.once }) : undefined;
  const tree: DrawCommand[] = buildSceneTree(
    hierarchy as Parameters<typeof buildSceneTree>[0],
    wrappedDrawOne as unknown as Parameters<typeof buildSceneTree>[1],
    view,
    {
      clipOf: sceneClipOf(scene, undefined, paths.paint),
      flagsOf: shownNodeReader(scene.overrides),
      culled,
      drawnPose: drawnAt,
      camera,
      ...(tiled ? { leave: tiled.layers.ids } : {}),
      shapes: nodeShapesOf(scene),
      prune: proposed ? proposed.keeping(prune) : prune,
      lod: createLodWalk({
        shapes: nodeShapesOf(scene), dpr, ...(lod?.selected ? { selected: lod.selected } : {}), ...(lod?.options ? { options: lod.options } : {}), ...(lod?.state ? { state: lod.state } : {}), ...(lod?.clock ? { clock: lod.clock } : {}),
      }),
    } as unknown as Parameters<typeof buildSceneTree>[3],
  );
  if (cull?.once && cull.paintBounds) noteOnceWalk(scene, cull.paintBounds, painted);
  // With every node painted standing in the rect, there is nothing off it to drop.
  const seen = (cmds: DrawCommand[]): DrawCommand[] =>
    (cull && cullRect && painted > tally.inside ? cullDrawCommands(cmds, viewToMat3(view), cullRect, cull.dpr) : cmds);
  const inView = (cmds: DrawCommand[]): DrawCommand => ({ kind: 'group', transform: viewToMat3(view), children: cmds });
  const out: DrawCommand[] = [];
  let run = tree;
  if (tiled) {
    run = [];
    // The walk answers a group a visible layer, in this order.
    stored.getLayers().filter((l) => l.visible).forEach((l, i) => {
      if (!tiled.layers.ids.has(l.id)) {
        run.push(tree[i]!);
        return;
      }
      if (run.length > 0) out.push(inView(seen(run)));
      run = [];
      out.push(...tiled.layers.draw(l.id, view, { ...tiled.size, dpr }));
    });
  }
  const children = seen(run);
  if (extraCommands && extraCommands.length > 0) {
    for (const cmd of extraCommands) children.push(cmd);
  }
  if (!tiled || children.length > 0) out.push(inView(children));
  return out;
}

/**
 * The commands `renderSceneToCanvas` paints for one frame — everything in
 * `args` but the canvas. `<SceneViewCanvas>` paints these through its own
 * renderer lease. Its animated paint comes as one `overrides`, which an
 * animator is.
 */
export function sceneViewFrame<TData, TLayer extends string, TPose>(
  args: Omit<RenderSceneToCanvasArgs<TData, TLayer, TPose>, 'canvas' | keyof PaintOverrides>
    & { overrides?: PaintOverrides; camera?: View | null; tiled?: TiledViewLayers; lod?: { options?: LodOptions; state?: LodState; clock?: LodClock; selected?: readonly string[] } },
): DrawCommand[] {
  const {
    scene, view, width, height, drawOne, extraCommands, alphaFor, layerVisibility, layerOrder,
    overrides, cull, dpr,
  } = args;
  const density = resolveDpr(dpr);
  return buildSceneViewCommands(
    scene, view, drawOne, extraCommands, alphaFor, { layerVisibility, layerOrder }, overrides,
    cull ? { width, height, dpr: density, paintBounds: args.paintBounds ?? paintBoundsFor(drawOne) } : undefined,
    density,
    args.camera === undefined ? view : args.camera,
    args.lod,
    args.tiled ? { layers: args.tiled, size: { width, height } } : undefined,
  );
}

/**
 * Render one frame of `scene` at `view` into `canvas`. Where no WebGL2
 * context is available (jsdom) the call paints nothing. The canvas's renderer
 * lives until `releaseCanvasRenderer(canvas)`.
 */
export function renderSceneToCanvas<TData, TLayer extends string, TPose>(
  args: RenderSceneToCanvasArgs<TData, TLayer, TPose>,
): void {
  const { canvas, view, width, height, dpr } = args;
  const size = { width, height, dpr };
  const density = sizeForPaint(canvas, size);
  paintCanvas(canvas, sceneViewFrame({ ...args, dpr: density, overrides: args }), view, size);
}
