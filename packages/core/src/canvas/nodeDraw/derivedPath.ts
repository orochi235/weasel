/**
 * The render walk's half of derived paths: resolving one against a scene, and
 * handing it to the painter.
 *
 * The resolver itself lives in `core/scene/derived/derivedPath.ts`, beside
 * `effectivePose.ts` — a *pose* can derive from a dependency's path, so
 * `effectivePose` has to be able to reach it.
 */
import { createPart } from '@weasel-js/registry';
import { nodeShapesOf } from '../shapeTrait/nodeShapeRegistry';
import type { DerivedDep, Node, NodeId, Scene } from 'core/scene/types';
import { multiply, poseFrameInverseOf, poseFrameOf, type Path } from '@weasel-js/geom';
import { asNodeId } from 'core/scene/types';
import { definesFrame, derivedDepOf, effectivePose } from 'core/scene/posing/effectivePose';
import { composesFrames, composeWorldPose, type PoseAdapter } from 'core/scene/posing/composeFrame';
import { viewPoseAdapter } from 'core/scene/layout/scrollOffsets';
import { derivesPath } from 'core/scene/derived/builtInOutlines';
import { resolveDerivedPath } from 'core/scene/derived/derivedPath';
import { inheritedPaintIn, type InheritedPaint } from 'core/scene/nodeFields/inheritedPaint';
import { createNodeMemoScope, type NodeMemoScope } from 'core/scene/nodeState/nodeMemo';
import { carryBoxPath, carryPathBy, pathAsPainted } from 'core/scene/derived/depFrame';
import type { SceneViewDrawOne } from '../shapeTrait/NodeShape';
import type { PaintBoundsFn } from './paintCull';
import type { DrawnBoundsScene } from '../bounds/drawnBounds';
import { nodeAsShown, shownLookup } from 'core/scene/nodeState/nodeAsShown';

export { resolveDerivedPath } from 'core/scene/derived/derivedPath';

type ToPose<TData, TLayer extends string, TPose> = (node: Node<TData, TLayer, TPose>) => TPose;

/** `node` as the scene shows it, its `pose` an override's or a derived one and its `data` an
 *  override's: the stored node itself where they agree. */
function shownNode<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
  stored: Node<TData, TLayer, TPose>,
): Node<TData, TLayer, TPose> {
  const node = nodeAsShown(scene.overrides, stored);
  const pose = effectivePose(scene, stored);
  return pose === node.pose ? node : { ...node, pose };
}

/** A slot's `toPose`, handed each node as the scene shows it, so a view drawn through one
 *  shows a drag in flight and a rig's motion as every other view does. */
export function sceneShownToPose<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
  toPose: ToPose<TData, TLayer, TPose>,
): ToPose<TData, TLayer, TPose> {
  return (node) => toPose(shownNode(scene, node));
}

/** `(node) => the pose it is shown at in its own frame`: its `toPose` answer, else the scene's effective pose. */
export function shownLocalPoseOf<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
  toPose?: ToPose<TData, TLayer, TPose>,
): ToPose<TData, TLayer, TPose> {
  return toPose ? sceneShownToPose(scene, toPose) : (node) => effectivePose(scene, node);
}

/**
 * `(node, pose) => the path its pose override shows it by`, in the unturned box of `pose`, the
 * pose it is painted at. Where the scene composes frames that pose is the world one, and the
 * override's path, given in the node's own box, is carried there. Without `pose`, the local box.
 */
export function sceneOverridePathAt<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
  toPose?: ToPose<TData, TLayer, TPose>,
): (node: Node<TData, TLayer, TPose>, pose?: TPose) => Path | undefined {
  const overridePathOf = sceneOverridePathOf(scene, toPose);
  const ownPoseOf = shownLocalPoseOf(scene, toPose);
  return (node, pose) => {
    const path = overridePathOf(node);
    return path === undefined || pose === undefined ? path : carryBoxPath(path, ownPoseOf(node), pose);
  };
}

/**
 * `(node) => the path its pose override shows it by`, in the frame the reader paints in: as
 * the override has it, or under a `toPose` carried from the box the scene shows the node at
 * to the box `toPose` answers.
 */
function sceneOverridePathOf<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
  toPose?: ToPose<TData, TLayer, TPose>,
): (node: Node<TData, TLayer, TPose>) => Path | undefined {
  if (toPose === undefined) return (node) => scene.overrides?.read(node.id)?.path;
  return (node) => {
    const path = scene.overrides?.read(node.id)?.path;
    if (path === undefined) return undefined;
    const shown = shownNode(scene, node);
    return carryBoxPath(path, shown.pose, toPose(shown));
  };
}

/**
 * `(node) => the pose it is painted at`: the slot's `toPose` of the node as the scene shows
 * it if it has one, else the scene's effective pose, folded through the parent chain when
 * the scene's composition makes a stored pose local to its container, and through each
 * container's scroll offset.
 */
export function scenePaintedPoseOf<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
  toPose?: (node: Node<TData, TLayer, TPose>) => TPose,
): (node: Node<TData, TLayer, TPose>) => TPose {
  return paintedPoseWithLookup(scene, toPose);
}

export function paintedPoseWithLookup<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
  toPose?: (node: Node<TData, TLayer, TPose>) => TPose,
  nodeAt: (id: NodeId) => Node<TData, TLayer, TPose> | undefined = (id) => scene.get(id),
): (node: Node<TData, TLayer, TPose>) => TPose {
  const local = shownLocalPoseOf(scene, toPose);
  if (!composesFrames(scene.composition)) return local;
  const chain: PoseAdapter<TPose> = viewPoseAdapter(scene, {
    getPose: (id) => {
      const n = nodeAt(asNodeId(id));
      return n ? local(n) : (undefined as unknown as TPose);
    },
    getParent: (id) => nodeAt(asNodeId(id))?.parent ?? null,
    definesFrame: (id) => {
      const n = nodeAt(asNodeId(id));
      return n === undefined || definesFrame(n);
    },
  } as PoseAdapter<TPose>);
  // A root's own pose is its world pose.
  return (node) => (node.parent === null ? local(node) : composeWorldPose(chain, node.id, scene.composition.compose));
}

/**
 * `(id) => that node, the pose it is painted at, and the path it derives` —
 * resolved against the scene, so a dependency that is itself derived resolves
 * before it is read.
 *
 * A derived edge is drawn from these coordinates and must meet the nodes it
 * connects, so this reads the pose each one is painted at: see
 * {@link scenePaintedPoseOf}.
 */
export function sceneDepLookup<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
  toPose?: (node: Node<TData, TLayer, TPose>) => TPose,
): (id: NodeId) => DerivedDep<TPose> | undefined {
  const slot = memoSlotFor(toPose, composesFrames(scene.composition));
  if (slot === undefined) return (id) => derivedDepOf(scene, id);
  return slotDepLookup(scene, scenePaintedPoseOf(scene, toPose), slot, toPose);
}

/**
 * {@link sceneDepLookup} for a caller that says itself where each node is painted: `at` answers the pose of a
 * node as the scene shows it. Its paths are memoized in a scope of their own, since `at` can answer poses the
 * scene's own slot never saw. Each dependency is complete, as the scene's are: its children, its inherited
 * paint, and its override path carried to `at`.
 */
interface DrawnDep<TData, TLayer extends string, TPose> {
  node: Node<TData, TLayer, TPose>;
  pose: TPose;
  children: readonly NodeId[];
  path?: Path | undefined;
  pathPose?: TPose | undefined;
}

export function sceneDepLookupAt<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
  at: (node: Node<TData, TLayer, TPose>) => TPose,
  drawn?: (id: NodeId) => DrawnDep<TData, TLayer, TPose> | undefined,
  toPose?: ToPose<TData, TLayer, TPose>,
): { lookup: (id: NodeId) => DerivedDep<TPose> | undefined; slot: NodeMemoScope } {
  const slot = createNodeMemoScope();
  const inScene = slotDepLookup(scene, at, slot, toPose);
  if (!drawn) return { lookup: inScene, slot };
  const shown = shownLookup(scene);
  const ctx: SlotLookup<TPose> = {
    at: (node) => drawn((node as { id: NodeId }).id)!.pose,
    local: (node) => {
      const entry = drawn((node as { id: NodeId }).id)!;
      return entry.pathPose ?? entry.node.pose;
    },
    shown: (node) => drawn((node as { id: NodeId }).id)?.path,
    childrenOf: (id) => drawn(id)?.children ?? scene.childrenOf(id),
    slot,
    source: scene,
    scene: { get: (id) => drawn(id)?.node ?? shown.get(id) },
    lookup: (id) => {
      const entry = drawn(id);
      return entry ? new SlotDep(entry.node, ctx) : inScene(id);
    },
  };
  return { lookup: ctx.lookup, slot };
}

function slotDepLookup<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
  at: (node: Node<TData, TLayer, TPose>) => TPose,
  slot: string | NodeMemoScope,
  toPose?: ToPose<TData, TLayer, TPose>,
): (id: NodeId) => DerivedDep<TPose> | undefined {
  const ctx: SlotLookup<TPose> = {
    at: at as (node: unknown) => TPose,
    local: shownLocalPoseOf(scene, toPose) as (node: unknown) => TPose,
    slot,
    shown: sceneOverridePathOf(scene, toPose) as (node: unknown) => Path | undefined,
    childrenOf: (id: NodeId) => scene.childrenOf(id),
    scene: shownLookup(scene) as never,
    source: scene,
    lookup: (id: NodeId) => {
      const node = scene.get(id);
      return node === undefined ? undefined : new SlotDep(nodeAsShown(scene.overrides, node), ctx);
    },
  };
  return ctx.lookup;
}

interface SlotLookup<TPose> {
  at: (node: unknown) => TPose;
  /** The pose the node is shown at in its own frame: the box its override path is drawn in. */
  local: (node: unknown) => TPose;
  slot: string | NodeMemoScope;
  /** The path a pose override shows a node by, where it has one. */
  shown: (node: unknown) => Path | undefined;
  childrenOf: (id: NodeId) => readonly NodeId[];
  lookup: (id: NodeId) => DerivedDep<TPose> | undefined;
  /** Where a node's `'inherit'` paint is looked up. */
  scene: { get(id: NodeId): Node<unknown, string, TPose> | undefined };
  /** The scene read, whose painters outline each dependency. */
  source: object;
}

/** A class, not an object literal with a `get path()` — see `SceneDep` in
 *  `core/scene/posing/effectivePose.ts` for why. */
class SlotDep<TPose> implements DerivedDep<TPose> {
  readonly node: Node<unknown, string, TPose>;
  readonly pose: TPose;

  constructor(posed: unknown, private readonly ctx: SlotLookup<TPose>) {
    this.node = posed as Node<unknown, string, TPose>;
    this.pose = ctx.at(posed);
  }

  get path(): Path | null {
    const shown = this.ctx.shown(this.node);
    if (shown !== undefined) return pathAsPainted(shown, this.ctx.local(this.node), this.pose);
    const path = resolveDerivedPath(
      this.node as never, this.ctx.lookup, this.ctx.childrenOf, this.ctx.slot, this.ctx.source,
    );
    return path && pathAsPainted(path, this.pose, derivedFramePose(this.pose, this.ctx.local(this.node)));
  }

  get inherited(): InheritedPaint | undefined {
    return inheritedPaintIn(this.ctx.scene, this.node);
  }

  get scene(): object {
    return this.ctx.source;
  }

  // Every pose this lookup answers is the painted one, so a child needs no rebase.
  get children(): readonly (DerivedDep<TPose> | undefined)[] {
    return this.ctx.childrenOf(this.node.id).map(this.ctx.lookup);
  }
}

/** Whether something outside `node`'s data says what path it shows: it derives one, or a
 *  pose override carries one. The gate both scene walks check before resolving a path. */
export function showsComputedPath<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
  node: { id: NodeId; dependsOn?: readonly NodeId[] | 'children'; derivePath?: unknown },
): boolean {
  return derivesPath(node) || scene.overrides?.read(node.id)?.path !== undefined;
}

/**
 * `(node, pose) => the path it shows in place of its data's`: a pose override's `path`, else the
 * one it derives from the data it shows, read through {@link sceneDepLookup}. The override's path is answered in the
 * unturned box of `pose`, the pose the node is painted at, as {@link sceneOverridePathAt} carries it.
 */
export function sceneDerivedPathOf<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
  toPose?: (node: Node<TData, TLayer, TPose>) => TPose,
): (node: Node<TData, TLayer, TPose>, pose?: TPose) => Path | null | undefined {
  const depOf = sceneDepLookup(scene, toPose);
  const slot = memoSlotFor(toPose, composesFrames(scene.composition));
  const childrenOf = (id: NodeId): readonly NodeId[] => scene.childrenOf(id);
  const derived = (node: Node<TData, TLayer, TPose>): Path | null =>
    resolveDerivedPath(nodeAsShown(scene.overrides, node), depOf, childrenOf, slot, scene);
  const overridePathAt = sceneOverridePathAt(scene, toPose);
  return (node, pose) => overridePathAt(node, pose) ?? (derivesPath(node) ? derived(node) : undefined);
}

const toPoseScopes = createPart((_toPose: object): { local?: NodeMemoScope; world?: NodeMemoScope } => ({}));

/** Where one way of reading poses memoizes its paths, or `undefined` for the
 *  scene's own slot: two readers painting one scene at different poses must
 *  not serve each other's paths. Every reader composing stored poses shares a
 *  slot; a `toPose` gets a scope that is collected with the function. */
function memoSlotFor(
  toPose: object | undefined,
  composes: boolean,
): string | NodeMemoScope | undefined {
  const frame = composes ? 'world' : 'local';
  if (toPose === undefined) return frame === 'world' ? 'kit:derivedPath:world' : undefined;
  const scopes = toPoseScopes(toPose);
  let scope = scopes[frame];
  if (scope === undefined) {
    scope = createNodeMemoScope();
    scopes[frame] = scope;
  }
  return scope;
}

/**
 * Wrap a `drawOne` so a node that derives its geometry, or whose pose override
 * carries a path, arrives at the painter with the resolved path. The painter has no scene handle and so cannot read
 * the dependencies' poses itself; both scene walks wrap here instead.
 *
 * A node that derives nothing passes the caller's `ctx` through untouched —
 * this runs per node per frame, and an added `{ derivedPath: null }` would be
 * an allocation per node for a field no painter reads.
 */
export function withDerivedPaths<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
  drawOne: SceneViewDrawOne<TData, TLayer, TPose>,
  toPose?: (node: Node<TData, TLayer, TPose>) => TPose,
  pathOf = scenePaintPathOf(scene, toPose),
): SceneViewDrawOne<TData, TLayer, TPose> {
  return (node, pose, view, ctx) => ctx?.derivedPath === undefined && showsComputedPath(scene, node)
    ? drawOne(node, pose, view, { ...ctx, derivedPath: pathOf(node, pose) })
    : drawOne(node, pose, view, ctx);
}

export function scenePaintPathOf<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
  toPose?: ToPose<TData, TLayer, TPose>,
): (node: Node<TData, TLayer, TPose>, pose: TPose) => Path | null | undefined {
  const derivedPathOf = sceneDerivedPathOf(scene, toPose);
  const ownPoseOf = composesFrames(scene.composition) ? shownLocalPoseOf(scene, toPose) : null;
  return (node, pose) => {
    let path = derivedPathOf(node, pose);
    if (path != null && ownPoseOf !== null && scene.overrides.read(node.id)?.path === undefined) {
      path = withoutInheritedFrame(path, pose, ownPoseOf(node));
    }
    return path;
  };
}

/** {@link withDerivedPaths} for a cull's `paintBounds`: a node shown by a pose override's path is measured
 *  by that path, which can reach past the pose box, carried into the box `toPose` answers as paint carries it. */
export function withOverridePathBounds<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
  paintBounds: PaintBoundsFn<Node<TData, TLayer, TPose>, TPose>,
  toPose?: ToPose<TData, TLayer, TPose>,
): PaintBoundsFn<Node<TData, TLayer, TPose>, TPose> {
  const overridePathAt = sceneOverridePathAt(scene, toPose);
  return (node, pose, view, ctx) => {
    const path = overridePathAt(node, pose);
    return paintBounds(node, pose, view, path === undefined ? ctx : { ...ctx, derivedPath: path });
  };
}

/**
 * A derived path is drawn from its dependencies' painted poses, so it is already where it
 * shows; but the pose rotation the walk wraps every node in is `painted`'s, which carries its
 * containers' turns as well as its own. Carried back through what the containers add, the
 * wrap turns it by its own frame alone, as it does a root's.
 */
export function withoutInheritedFrame(path: Path, painted: unknown, own: unknown): Path {
  const undo = poseFrameInverseOf(painted);
  if (undo === null && poseFrameOf(painted) !== null) return path;
  const redo = poseFrameOf(withOwnFrame(painted, own));
  const frame = undo === null ? redo : redo === null ? undo : multiply(undo, redo);
  return frame === null ? path : carryPathBy(path, frame);
}

/**
 * The pose a derived path is drawn through, as painting draws it: the painted
 * box turned by the node's own frame (`own`'s rotation and transform) alone,
 * where `painted` carries its containers' turns as well. A pick testing the
 * path against this pose finds it where it shows.
 */
export function derivedFramePose<TPose>(painted: TPose, own: unknown): TPose {
  if (poseFrameOf(painted) !== null && poseFrameInverseOf(painted) === null) return painted;
  return withOwnFrame(painted, own);
}

function withOwnFrame<TPose>(painted: TPose, own: unknown): TPose {
  const o = own as { rotation?: number; transform?: unknown } | null;
  return { ...painted, rotation: o?.rotation, transform: o?.transform };
}

const drawnScenes = createPart((scene: Scene<unknown, string, unknown>): DrawnBoundsScene => {
  const pathOf = sceneDerivedPathOf(scene);
  const shown = shownLookup(scene);
  const ownPoseOf = shownLocalPoseOf(scene);
  return {
    derivedFrameOf: (id, pose) => {
      const node = scene.get(id);
      // A root's painted turn is its own, which a pose handed in for a preview carries and the stored one does not.
      if (node?.parent == null || !composesFrames(scene.composition)) return pose;
      // An override's path is given in the node's own box, so every turn is still to come.
      if (scene.overrides.read(id)?.path !== undefined) return pose;
      return derivedFramePose(pose, ownPoseOf(node));
    },
    get: (id) => shown.get(id) as never,
    childrenOf: (id) => scene.childrenOf(id),
    get layers() { return scene.layers; },
    shapes: nodeShapesOf(scene),
    renderOrderNodes: () => scene.renderOrderNodes(),
    getVersion: () => scene.getVersion(),
    get overrides() { return scene.overrides; },
    // An override's path is carried to the pose the node is drawn at, where a derived one already is.
    derivedPathOf: (id, pose) => {
      const node = scene.get(id);
      return node !== undefined && showsComputedPath(scene, node) ? pathOf(node, pose) : undefined;
    },
  };
});

/** `scene` read as `drawnBoundsOf` reads one, each node that shows a computed
 *  path answering it. One object per scene, so it can key a memo. */
export function drawnBoundsScene<TData, TLayer extends string, TPose>(scene: Scene<TData, TLayer, TPose>): DrawnBoundsScene {
  return drawnScenes(scene as unknown as Scene<unknown, string, unknown>);
}
