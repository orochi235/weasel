/**
 * Ghosts drawn by the painter's own walk. A ghost is a tree the scene does not hold as it is drawn: previewed nodes with
 * their interim poses and data, or nodes already removed. `ghostCommands` hands `buildSceneTree` that tree as an adapter,
 * so a ghost's gates, planes, clips, copies, rungs and paint over children are the scene's.
 *
 * A ghost starts at its root: what is above the root only places it. Its adapter answers no `pickIdOf`, so a ghost never
 * enters an id frame, and its level of detail reads what the view last drew and records nothing.
 */
import { meanScale, type Affine, type Path } from '@weasel-js/geom';
import type { DrawCommand, GroupDrawCommand } from '@weasel-js/renderer';
import { derivesPath } from 'core/scene/derived/builtInOutlines';
import { carryBoxPath } from 'core/scene/derived/depFrame';
import { inheritedPaintOf, inheritsPaint } from 'core/scene/nodeFields/inheritedPaint';
import { nodeAsShown } from 'core/scene/nodeState/nodeAsShown';
import type { Node, NodeId, Scene } from 'core/scene/types';
import { deriveParallaxView, type ParallaxOptions } from 'core/viewport/parallax';
import type { View } from 'core/viewport/view';
import { paintsLayer } from 'core/selection/chromeState';
import type { WiredSceneSlot } from '../sceneSlot/buildSceneLayer';
import { buildSceneTree, type HierarchicalAdapter } from '../sceneSlot/buildSceneTree';
import { composedCopies, contentUnderCopies, type CopyLevel } from '../bounds/copiesAbove';
import { scenePaintedPoseOf } from '../nodeDraw/derivedPath';
import { chromeStateFrom, slotViewFacts, viewIdFrom, viewKeyAt } from '../nodeDraw/drawEnvelope';
import { createLodWalk, type LadderNode, type LodWalk } from '../lod/lodWalk';
import type { LodPick, LodPicksByView, LodState, LodWalkRecord } from '../lod/lodState';
import { nodeShapesOf, type NodeShapes } from '../shapeTrait/nodeShapeRegistry';
import type { NodePaintCtx } from '../shapeTrait/nodeShapeTypes';
import { createLayerPlaneLookup } from '../picking/pickWalk';
import { clipCarrier, copyCarrier } from '../picking/planeClips';
import { ghostPathReader } from './ghostPaths';
import type { CanvasViewHelpers } from '../viewWiring/useViewHelpers';
import { sceneLayerKey } from '../sceneView/sceneLayerPaint';
import { paintCtxFor } from '../sceneSlot/sceneSlotWalk';
import { wrapNodeOutput } from '../sceneSlot/wrapNodeOutput';

/** What inherited paint reads of a container. */
type PaintSource = { kind?: string; data?: unknown };

/** The node fields the walk and the painters read. */
type GhostableNode = LadderNode & { layer: string; data?: unknown; hidden?: boolean; consumesChildren?: boolean };

/** One node of a ghost. */
export interface GhostNode<TNode, TPose> {
  /** The node, with the data it is shown by. */
  readonly node: TNode;
  /** Where it is, in the world. */
  readonly pose: TPose;
  readonly localPose: TPose;
  readonly dependencyChildren: readonly NodeId[];
  readonly children: readonly GhostNode<TNode, TPose>[];
  /** How opaque it was shown, for a node the slot's `alphaFor` can no longer answer for. Default 1. */
  readonly alpha?: number;
  readonly path?: Path;
  readonly pathPose?: TPose;
}

/** What drawing ghosts reads besides them and the slot, for one frame of one view: the view, and the scene around them. */
export interface GhostCtx<TNode, TPose> {
  /** The scene's layers, each `visible` where the view draws what is on it. */
  readonly layers: readonly { id: string; visible: boolean; parallax?: ParallaxOptions }[];
  /** The scene's painters. */
  readonly shapes: NodeShapes;
  readonly view: View;
  readonly dpr: number;
  /** What a painter is told of the view it draws in, at a node's rung. */
  readonly paintCtx: (view: View, dpr: number, rung: string | undefined) => NodePaintCtx;
  readonly lod: LodWalk<TNode, TPose>;
  /** `node` with the data an override shows it with. */
  readonly shown: (node: TNode) => PaintSource;
  /** The containers above a ghost's root as they are shown, innermost first, which its `'inherit'` paint is read from. */
  readonly containersOf: (root: TNode) => Iterable<PaintSource>;
  readonly derivedIn?: (roots: readonly GhostNode<TNode, TPose>[]) => (node: TNode, pose: TPose) => Path | null;
}

/** The {@link GhostCtx} of a layer drawing `slot`'s ghosts over `scene` with the draw envelope `data`. */
export function sceneGhostCtx<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
  slot: WiredSceneSlot<Node<TData, TLayer, TPose>, TPose>,
  { data, view, dpr }: { data: unknown; view: View; dpr: number },
  containersOf: GhostCtx<Node<TData, TLayer, TPose>, TPose>['containersOf'],
  departed?: LodPicksByView,
  allRoots?: () => readonly GhostNode<Node<TData, TLayer, TPose>, TPose>[],
): GhostCtx<Node<TData, TLayer, TPose>, TPose> {
  const gate = chromeStateFrom(data);
  const shapes = nodeShapesOf(scene);
  // What the slot's own walk hears of the view. The view key is the view's record itself, not the wrapper below.
  const facts = slotViewFacts(slot.lodState, data);
  const state = facts.lodState;
  const ctxIn = paintCtxFor(shapes);
  let layers: GhostCtx<Node<TData, TLayer, TPose>, TPose>['layers'] = scene.layers;
  if (gate !== null) {
    const visible = scene.layers.map((l) => ({ ...l, visible: l.visible && paintsLayer(gate, l.id) }));
    const getRanks = (data as Partial<CanvasViewHelpers<unknown>> | null | undefined)?.getSceneLayerRanks;
    const ranks = getRanks?.();
    const rankOf = ranks ? (id: string) => ranks.get(id) : getRanks ? undefined : gate.layerRank;
    if (rankOf) {
      const ranked = visible.map((layer) => ({ layer, rank: rankOf(layer.id) ?? Infinity }));
      ranked.sort((a, b) => a.rank === b.rank ? 0 : a.rank - b.rank);
      layers = ranked.map(({ layer }) => layer);
    } else layers = visible;
  }
  let readPath: ReturnType<typeof ghostPathReader<TData, TLayer, TPose>> | undefined;
  return {
    // With no gate the scene's own list says what is drawn.
    layers,
    shapes, view, dpr,
    paintCtx: (v, at, rung) => {
      const ctx = ctxIn(v, at, rung);
      const viewKey = viewKeyAt(facts, rung);
      return viewKey ? { ...ctx, viewKey } : ctx;
    },
    lod: createLodWalk({ shapes, dpr, options: slot.lod, selected: facts.selected, state: state && lastRungs(state, scene.layers, departed && ((id) => departed(viewIdFrom(data), id))) }),
    shown: (node) => nodeAsShown(scene.overrides, node),
    derivedIn: (roots) => readPath ??= ghostPathReader(scene, slot, allRoots?.() ?? roots),
    containersOf,
  };
}

/** `(node) => the pose `slot` draws it at`: what the copies of a container still in `scene` are computed from. Made when
 *  first asked, since few ghosts have a container above them that draws copies. */
export function slotDrawnPoseOf<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
  slot: Pick<WiredSceneSlot<Node<TData, TLayer, TPose>, TPose>, 'drawnPose' | 'toPose' | 'sourceToPose'>,
): (node: Node<TData, TLayer, TPose>) => TPose {
  let painted: ReturnType<typeof scenePaintedPoseOf<TData, TLayer, TPose>> | undefined;
  return (node) => {
    const pose = (painted ??= scenePaintedPoseOf(scene, slot.sourceToPose ?? slot.toPose))(node);
    return slot.drawnPose ? slot.drawnPose(node, pose) : pose;
  };
}

/** `state` as a walk may read it: what the view last drew each node as, in whichever of its walks. Nothing is recorded. */
function lastRungs(state: LodState, layers: readonly { id: string }[], departed?: (id: string) => LodPick | undefined): LodState {
  let walks: LodWalkRecord[] | undefined;
  const prev = (id: string): LodPick | undefined => {
    const snapshot = departed?.(id);
    if (snapshot !== undefined) return snapshot;
    // A record that is begun and never ended leaves the state as it was.
    walks ??= ['scene', ...layers.map((l) => sceneLayerKey(l.id))].map((key) => state.begin(key));
    for (const walk of walks) {
      const pick = walk.prev(id);
      if (pick !== undefined) return pick;
    }
    return undefined;
  };
  return { ...state, begin: () => ({ ...(departed ? { replay: true } : {}), prev, record: () => {}, end: () => {} }) };
}

/** Each ghost under `roots` by id, with the one above it, or null for a root. */
function parentsIn<TNode extends { id: string }, TPose>(
  roots: readonly GhostNode<TNode, TPose>[],
): Map<string, GhostNode<TNode, TPose> | null> {
  const out = new Map<string, GhostNode<TNode, TPose> | null>();
  const walk = (ghosts: readonly GhostNode<TNode, TPose>[], parent: GhostNode<TNode, TPose> | null): void => {
    for (const g of ghosts) {
      out.set(g.node.id, parent);
      walk(g.children, g);
    }
  };
  walk(roots, null);
  return out;
}

/**
 * The commands that draw `roots` as the scene slot draws nodes, in the camera's world: one group per scene layer
 * anything is drawn on, in the scene's layer order.
 */
export function ghostCommands<TNode extends GhostableNode, TPose>(
  roots: readonly GhostNode<TNode, TPose>[],
  slot: WiredSceneSlot<TNode, TPose>,
  ctx: GhostCtx<TNode, TPose>,
): DrawCommand[] {
  const byId = new Map<string, GhostNode<TNode, TPose>>();
  let anyFaded = false;
  let anyPath = false;
  // The walk asks for a node only after the list it is in, so the lists fill the map.
  const listed = (ghosts: readonly GhostNode<TNode, TPose>[]): string[] => ghosts.map((g) => {
    byId.set(g.node.id, g);
    if (g.alpha !== undefined) anyFaded = true;
    if (g.path !== undefined) anyPath = true;
    return g.node.id;
  });
  const adapter: HierarchicalAdapter<TNode, TPose> = {
    getLayers: () => ctx.layers,
    getNode: (id) => byId.get(id)?.node,
    getChildren: (id) => {
      const ghosts = id === null ? roots : byId.get(id)!.children;
      return ghosts.length === 0 ? NONE : listed(ghosts);
    },
    getPose: (id) => byId.get(id)!.pose,
  };

  let parents: ReturnType<typeof parentsIn<TNode, TPose>> | undefined;
  /** What is above `node`, innermost first: in the ghost, then the containers above its root. */
  function* above(node: TNode): Generator<PaintSource> {
    parents ??= parentsIn(roots);
    let at = node;
    for (let p = parents.get(at.id); p; p = parents.get(at.id)) {
      yield ctx.shown(p.node);
      at = p.node;
    }
    yield* ctx.containersOf(at);
  }

  let derived: ReturnType<NonNullable<typeof ctx.derivedIn>> | undefined;
  const pathAt = (node: TNode, pose: TPose): Path | null | undefined => {
    const ghost = anyPath ? byId.get(node.id) : undefined;
    if (ghost?.path) return carryBoxPath(ghost.path, ghost.pathPose, pose);
    if (ctx.derivedIn && derivesPath(node as Parameters<typeof derivesPath>[0])) {
      return (derived ??= ctx.derivedIn(roots))(node, pose);
    }
    return undefined;
  };

  const drawOne = (node: TNode, pose: TPose, view: View, rung?: string): DrawCommand[] => {
    const ghost = anyFaded ? byId.get(node.id) : undefined;
    const paintCtx = ctx.paintCtx(view, ctx.dpr, rung);
    const path = pathAt(node, pose);
    const own = path === undefined ? paintCtx : { ...paintCtx, derivedPath: path };
    const cmds = slot.drawOne(node, pose, view, inheritsPaint(node) ? { ...own, inherited: inheritedPaintOf(node, above(node)) } : own);
    return wrapNodeOutput(cmds, pose, (slot.alphaFor?.(node.id) ?? 1) * (ghost?.alpha ?? 1));
  };

  const clipOf = slot.clipOf;
  const drawn = buildSceneTree(adapter, drawOne, ctx.view, {
    derivedPathOf: (node, pose) => {
      const path = pathAt(node, pose);
      return path === undefined ? slot.derivedPathOf?.(node, pose) : path;
    },
    clipOf: clipOf && ((node, pose, scale) => clipOf(node, pose, scale, pathAt(node, pose))),
    flagsOf: slot.flagsOf?.(),
    drawnPose: slot.drawnPose,
    shapes: ctx.shapes,
    lod: ctx.lod,
  });
  return drawn.every(drawsSomething) ? drawn : drawn.filter(drawsSomething);
}

const NONE: readonly string[] = [];
const drawsSomething = (layer: DrawCommand): boolean => (layer as GroupDrawCommand).children.length > 0;

/** What {@link ghostCommands} answered, drawn besides in each copy the containers above the ghost draw. Layer by layer, so
 *  a copy stacks by layer against the original as the scene's does. */
export function underCopiesAbove(
  commands: DrawCommand[],
  levels: readonly CopyLevel[],
  ctx: Pick<GhostCtx<never, never>, 'layers' | 'view'>,
): DrawCommand[] {
  if (levels.length === 0) return commands;
  // A container makes its copies in its own plane's world, and these commands are in the camera's.
  const carry = copyCarrier(createLayerPlaneLookup(ctx.layers, ctx.view));
  const copies: Affine[] = composedCopies(levels, (copy, layer) => carry(copy, layer, undefined));
  return commands.flatMap((layer) => [layer, ...contentUnderCopies(copies, [layer])]);
}

/** A departure keeps the clip at each copying level in its original stacking position. */
export interface DepartureLevel extends CopyLevel {
  readonly clipAt?: (scale: number) => Path | null;
}

export function underDepartureLevels(
  commands: DrawCommand[], levels: readonly DepartureLevel[],
  ctx: Pick<GhostCtx<never, never>, 'layers' | 'view'>,
): DrawCommand[] {
  if (levels.every((level) => level.clipAt === undefined)) return underCopiesAbove(commands, levels, ctx);
  const planes = createLayerPlaneLookup(ctx.layers, ctx.view);
  const carryClip = clipCarrier(planes);
  const carryCopy = copyCarrier(planes);
  const wrappers = levels.map(({ layer, copies, clipAt }) => {
    const parallax = ctx.layers.find((entry) => entry.id === layer)?.parallax;
    const scale = meanScale((parallax ? deriveParallaxView(ctx.view, parallax) : ctx.view).scale);
    const clip = clipAt?.(scale);
    return { copies: copies.map((copy) => carryCopy(copy, layer, undefined)), clip: clip && carryClip(clip, layer, undefined) };
  });
  return commands.flatMap((command) => {
    let content: DrawCommand[] = [command];
    for (let i = wrappers.length - 1; i >= 0; i--) {
      const { clip, copies } = wrappers[i]!;
      const clipped: DrawCommand[] = clip ? [{ kind: 'group', children: content, clip }] : content;
      content = copies.length > 0 ? [...clipped, ...contentUnderCopies(copies, clipped)] : clipped;
    }
    return content;
  });
}
