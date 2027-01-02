/** How a scene slot reads and paints one node, for everything that walks the slot's tree. */
import type { Path } from '@weasel-js/geom';
import type { DrawCommand } from '@weasel-js/renderer';
import type { View } from 'core/viewport/view';
import { adapterDerivedPathOf, type DerivingAdapter } from '../nodeDraw/adapterDerivedPath';
import { composedReads } from '../bounds/adapterWorldPose';
import type { SceneSlotConfig, WiredSceneSlot } from './buildSceneLayer';
import type { HierarchicalAdapter } from './buildSceneTree';
import { withoutInheritedFrame } from '../nodeDraw/derivedPath';
import type { NodePaintCtx } from '../shapeTrait/NodeShape';
import type { NodeShapes } from '../shapeTrait/nodeShapeRegistry';
import { pixelScaleCtx } from '../headless/pixelScale';
import { wrapNodeOutput } from './wrapNodeOutput';

/** A slot's poses, paths and paint over its adapter: one answer for the live draw and for what measures it. */
export interface SceneSlotWalk<TNode extends { id: string }, TPose> {
  toPose(obj: TNode): TPose;
  /** The slot's adapter, answering `toPose`'s poses. */
  adapter: HierarchicalAdapter<TNode, TPose> | undefined;
  derivedPathOf?: (obj: TNode, pose: TPose) => Path | null | undefined;
  /** Everything `obj` draws of itself at `pose`, turned and dimmed. */
  paint(obj: TNode, pose: TPose, view: View, at: { dpr: number; rung?: string; viewKey?: NodePaintCtx['viewKey'] }): DrawCommand[];
}

export function sceneSlotWalk<TNode extends { id: string }, TPose>(
  cfg: SceneSlotConfig<TNode, TPose>, adapter: HierarchicalAdapter<TNode, TPose> | undefined,
): SceneSlotWalk<TNode, TPose> {
  const toPose = cfg.toPose
    ?? ((obj: TNode) => (adapter ? adapter.getPose(obj.id) : (obj as unknown as TPose)));
  const { drawOne, derivedPathOf } = withAdapterDerivedPaths(cfg, adapter, toPose);
  const hasTree = adapter !== undefined && cfg.objects === undefined;
  const ctxIn = paintCtxFor(cfg.shapes);
  return {
    toPose,
    adapter: adapter && cfg.toPose ? withPoses(adapter, toPose) : adapter,
    derivedPathOf,
    paint(obj, pose, view, { dpr, rung, viewKey }) {
      const ctx = ctxIn(view, dpr, rung);
      const cmds = drawOne(obj, pose, view, viewKey ? { ...ctx, viewKey } : ctx);
      return wrapNodeOutput(cmds, pose, cfg.alphaFor ? cfg.alphaFor(obj.id) : 1, hasTree);
    },
  };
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
        return path == null ? path : withoutInheritedFrame(path, pose, toPose(obj));
      };
  return {
    derivedPathOf: (obj) => pathOf(obj.id),
    drawOne: (obj, pose, view, ctx) => {
      if ((obj as { dependsOn?: unknown }).dependsOn === undefined) return drawOne(obj, pose, view, ctx);
      const path = paintedPathOf(obj, pose);
      return drawOne(obj, pose, view, path === undefined ? ctx : { ...ctx, derivedPath: path });
    },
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
    ...(a.childrenVersion ? { childrenVersion: a.childrenVersion.bind(a) } : {}),
  };
}

/** The paint ctx for a view at a density: its pixel scale, the slot's painters, and the node's rung. */
export function paintCtxFor(shapes: NodeShapes | undefined): (v: View, dpr: number, rung: string | undefined) => NodePaintCtx {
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

/** Geometry every tree walking a slot reads, including live preview measurement. */
export function slotTreeGeometry<TNode extends { id: string }, TPose>(
  cfg: WiredSceneSlot<TNode, TPose>, walk: SceneSlotWalk<TNode, TPose>,
) {
  return {
    derivedPathOf: walk.derivedPathOf, clipOf: cfg.clipOf, flagsOf: cfg.flagsOf?.(),
    drawnPose: cfg.drawnPose, shapes: cfg.shapes,
  };
}
