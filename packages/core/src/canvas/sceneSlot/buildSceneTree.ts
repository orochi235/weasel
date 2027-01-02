import type { NodeShapes } from '../shapeTrait/nodeShapeRegistry';
import type { DrawCommand, GroupDrawCommand } from '@weasel-js/renderer';
import type { View } from 'core/viewport/view';
import { ownClipOf, type ClipBearing } from '../nodeDraw/ownClip';
import { mat3, meanScale, type Affine, type Path } from '@weasel-js/geom';
import { definesFrame } from 'core/scene/posing/effectivePose';
import { deriveParallaxView, planeMap, type ParallaxOptions, type PlaneMap } from 'core/viewport/parallax';
import { createLayerPlaneLookup } from '../picking/pickWalk';
import { clipCarrier, copyCarrier, planeTransform } from '../picking/planeClips';
import { splitMarkedChildren, takeKitLabel } from './overChildren';
import { DRAWS_CHILDREN, DRAWS_NOTHING, DRAWS_SELF, DRAWS_STAND_IN, drawnParts, partsAtRung } from 'core/scene/nodeFields/drawnParts';
import { ownCopiesOf, type CopyBearing } from '../bounds/copiesAbove';
import type { LodWalk } from '../lod/lodWalk';
import type { LodPick } from '../lod/lodState';
import { paintAtRung, pushFading } from '../lod/fade';

/** The scene-tree reading surface `buildSceneTree` walks. A `SceneCanvasAdapter` is one. */
export interface HierarchicalAdapter<TNode, TPose> {
  getLayers(): readonly { id: string; visible: boolean; parallax?: ParallaxOptions }[];
  getNode(id: string): TNode | undefined;
  getChildren(parentId: string | null): readonly string[];
  getPose(id: string): TPose;
  /** Folds a child's local pose into its parent's frame. Absent means the
   *  scene stores absolute poses and a parent contributes no transform —
   *  see `PoseComposition`. */
  composePose?(parent: TPose, child: TPose): TPose;
  /** The frame a container gives its children from its world pose: moved by
   *  its scroll offset where the view scrolls it. Absent means the pose itself. */
  childFrame?(id: string, world: TPose, child?: string): TPose;
  /** The `pickId` a node's paint carries into an id frame — `scenePickIds`
   *  for a scene. Absent, nodes carry none, as does one it answers undefined for. */
  pickIdOf?(id: string): number | undefined;
  /** `Scene.childrenVersion`, which a rung's `keeps` holds its answer by. Absent or undefined: it reads them anew. */
  childrenVersion?(parentId: string): number | undefined;
}

/** The children of `parent` (`null` for the roots) whose subtrees can paint in the view, in their order. */
export type SubtreeCull = (parent: string | null, children: readonly string[]) => readonly string[];

/** A visibility index's answer for one walk: given the view each layer is drawn in and the layers the walk
 *  paints, the filter it prunes children by. See `sceneSubtreeCull`. */
export type SubtreeCullFor = (viewOf: (layer: string) => View, painting: ReadonlySet<string>) => SubtreeCull;

/** A clip on the chain, or the transform of a copy a container draws (see `NodeBase.copiesFromPose`),
 *  with the layer whose world it is made in. */
type ChainEntry = { path: Path; layer: string } | { copy: Affine; layer: string };

/** How the chain's entries reach the plane of the node they wrap. */
interface Carriers { clip: ReturnType<typeof clipCarrier>; copy: ReturnType<typeof copyCarrier> }

/** Wrap `inner` in one nested group per chain entry, so the renderer intersects
 *  the clips and applies each copy's transform to everything inside it.
 *  Outermost group carries the ancestor-most entry. */
function wrapInChain(
  inner: GroupDrawCommand,
  chain: readonly ChainEntry[],
  toLayer: string,
  carry: Carriers,
): DrawCommand {
  let node = inner;
  for (let i = chain.length - 1; i >= 0; i--) {
    const e = chain[i];
    node = 'copy' in e
      ? { kind: 'group', children: [node], transform: mat3.fromAffine(carry.copy(e.copy, e.layer, toLayer)) }
      : { kind: 'group', children: [node], clip: carry.clip(e.path, e.layer, toLayer) };
  }
  return node;
}

/** What wraps a node's paint: a group carrying its `pickId`, inside the chain of clips and copies above it. */
function wrapperFor(
  pickId: number | undefined,
  chain: readonly ChainEntry[],
  layer: string,
  carry: Carriers,
): (cmds: DrawCommand[]) => DrawCommand {
  return (cmds) => {
    const inner: GroupDrawCommand = pickId === undefined
      ? { kind: 'group', children: cmds } : { kind: 'group', pickId, children: cmds };
    return chain.length > 0 ? wrapInChain(inner, chain, layer, carry) : inner;
  };
}

function pushStandInCopies(
  bucket: DrawCommand[],
  copies: readonly Affine[],
  cmds: DrawCommand[],
  pickId: number | undefined,
  ancestorClips: readonly ChainEntry[],
  layer: string,
  carry: Carriers,
): void {
  if (cmds.length === 0) return;
  for (const copy of copies) bucket.push(wrapperFor(pickId, [...ancestorClips, { copy, layer }], layer, carry)(cmds));
}

const NO_CHAIN: readonly ChainEntry[] = [];

/** Put what `draw` pushes into `buckets` under each of `copies` instead, drawn once and shared: what a container's copies
 *  hold is the same wherever each puts it. `original` puts it where it was authored first. A copy is a copy of the clipped
 *  content, so its transform encloses the container's own clip and sits inside every clip above it. */
function pushCopied(
  buckets: ReadonlyMap<string, DrawCommand[]>,
  { copies, layer, ownClip, original }: { copies: readonly Affine[]; layer: string; ownClip: ChainEntry | null; original: boolean },
  ancestorClips: readonly ChainEntry[],
  carry: Carriers,
  draw: () => void,
): void {
  const from = [...buckets.values()].map((bucket) => bucket.length);
  draw();
  let i = 0;
  for (const [on, bucket] of buckets) {
    const drawn = bucket.splice(from[i++]!);
    if (drawn.length === 0) continue;
    const content: GroupDrawCommand = { kind: 'group', children: drawn };
    const clipped = ownClip ? wrapInChain(content, [ownClip], on, carry) as GroupDrawCommand : content;
    if (original) bucket.push(wrapInChain(clipped, ancestorClips, on, carry));
    const children = [clipped];
    for (const copy of copies) {
      bucket.push(wrapInChain({ kind: 'group', children, transform: mat3.fromAffine(carry.copy(copy, layer, on)) }, ancestorClips, on, carry));
    }
  }
}

/** `view` as it reaches a plane `m` maps the camera's world into: the view that puts a point of
 *  the plane's world under the pixel its camera-world point lands on. */
function viewInPlane(view: View, m: PlaneMap): View {
  return {
    x: m.offset.x + m.scale.x * view.x,
    y: m.offset.y + m.scale.y * view.y,
    scale: { x: view.scale.x / m.scale.x, y: view.scale.y / m.scale.y },
  };
}

/** The view a layer with `parallax` is painted through when `view` shows a scene whose planes are placed from
 *  `camera`: `view` itself for a layer with none, and for every layer with `camera` null. */
export function viewOfPlane(view: View, camera: View | null, parallax: ParallaxOptions | undefined): View {
  if (camera === null || !parallax) return view;
  return camera === view ? deriveParallaxView(view, parallax) : viewInPlane(view, planeMap(camera, parallax));
}

/** The view each parallax layer is painted through, or null when none is a plane. */
function planeViewsOf(
  layers: readonly { id: string; parallax?: ParallaxOptions }[],
  view: View,
  camera: View | null,
): Map<string, View> | null {
  let out: Map<string, View> | null = null;
  for (const l of layers) if (camera !== null && l.parallax) (out ??= new Map()).set(l.id, viewOfPlane(view, camera, l.parallax));
  return out;
}

/** The filter `prune` answers for a walk painting the visible layers but those in `leave`, or `forLayer` alone. */
function pruneFor(
  prune: SubtreeCullFor,
  layers: readonly { id: string; visible: boolean }[],
  forLayer: string | undefined,
  leave: ReadonlySet<string> | undefined,
  viewOf: (layer: string) => View,
): SubtreeCull {
  const painting = new Set<string>();
  for (const l of layers) if (l.visible && (forLayer === undefined || l.id === forLayer) && !leave?.has(l.id)) painting.add(l.id);
  return prune(viewOf, painting);
}

const NO_IDS: readonly string[] = [];

/** The children of `node` its rung draws as part of it, less any that has since moved to another parent. */
function keptOf<TNode extends { id: string }, TPose>(
  adapter: HierarchicalAdapter<TNode, TPose>, id: string, node: TNode, keeps: NonNullable<LodPick['keeps']>,
  selected: readonly string[],
): readonly string[] {
  const get = (cid: string) => adapter.getNode(cid);
  const version = adapter.childrenVersion?.(id);
  return keeps(node as never, adapter.getChildren(id), { get: get as never, selected, ...(version === undefined ? {} : { childrenVersion: version }) })
    .filter((cid) => {
      const child = get(cid) as { parent?: string | null } | undefined;
      return child !== undefined && (child.parent === undefined || child.parent === id);
    });
}

/** How {@link buildSceneTree} walks, each part optional. */
export interface SceneTreeOptions<TNode, TPose> {
  /** When set, only nodes on this layer paint (others are still walked for
   *  ancestor clips) and only this layer's group is returned. */
  forLayer?: string;
  /** Visible layers the caller draws itself: their nodes are walked for the clips they carry and not
   *  painted, and each one's group comes back empty, in its place. */
  leave?: ReadonlySet<string>;
  /** The path a container computes from its dependencies' poses: the scene's
   *  lookup, or `adapterDerivedPathOf` for an adapter with no scene. Left out,
   *  a derived container contributes no clip. */
  derivedPathOf?: (node: TNode, pose: TPose) => Path | null | undefined;
  /** The node as shown by data and visibility overrides. Absent, the adapter's node. */
  flagsOf?: ((node: TNode) => TNode) | null;
  /** True for a node whose paint cannot be seen — see `paintMissesView`. Its
   *  painter is not called; its clip and its children are walked as usual. */
  culled?: (node: TNode, pose: TPose, view: View) => boolean;
  /** Where a node is drawn, given its world pose: the scene's output grid moves it. Its cull
   *  and its painter both read this pose. Absent, a node is drawn at its world pose. */
  drawnPose?: (node: TNode, pose: TPose) => TPose;
  /** The camera parallax planes are placed from. Default `view`, as on screen; a render that
   *  resamples a camera's frame at another scale passes that camera, and null draws no planes. */
  camera?: View | null;
  /** The painters a `clip: 'outline'` container is outlined by. Default `defaultNodeShapes`. */
  shapes?: NodeShapes;
  clipOf?: (node: TNode, pose: TPose, scale: number) => Path | null;
  /** A visibility index: a subtree it says cannot paint in the view is not walked at all, so it
   *  emits no painter, no clip and no wrapper group. Copies are walked whole. */
  prune?: SubtreeCullFor;
  /** Level of detail: the rung each node shows at its size on screen. A rung that skips children
   *  draws in place of the subtree, which is not visited; `'none'` draws nothing. */
  lod?: LodWalk<TNode, TPose>;
}

function prepareLayers(
  layers: ReturnType<HierarchicalAdapter<unknown, unknown>['getLayers']>,
  view: View,
  { camera = view, prune, forLayer, leave }: Pick<SceneTreeOptions<unknown, unknown>, 'camera' | 'prune' | 'forLayer' | 'leave'>,
) {
  const buckets = new Map<string, DrawCommand[]>();
  for (const layer of layers) if (layer.visible) buckets.set(layer.id, []);
  const planes = camera === null ? null : createLayerPlaneLookup(layers, camera);
  const planeViews = planeViewsOf(layers, view, camera);
  const keep = prune ? pruneFor(prune, layers, forLayer, leave, (layer) => planeViews?.get(layer) ?? view) : null;
  const carry: Carriers = { clip: clipCarrier(planes), copy: copyCarrier(planes) };
  return { buckets, planes, planeViews, keep, carry };
}

/**
 * Walk the adapter's scene tree once and emit each node's own paint into the bucket for
 * **that node's own `layer`** — not its parent's. What of each node is drawn is `drawnParts`'
 * answer. So a child whose `layer` differs from its
 * parent draws in its own layer's pass while staying a tree child for hit-testing / move /
 * reparent. Output is one group per visible layer, in adapter (`getLayers`) order.
 *
 * A node paints before its children. What its `drawOne` wraps in `overChildren` paints after
 * them instead, in the node's own layer.
 *
 * `drawOne` returns world-coord commands. Because a node may be drawn outside its parent's
 * group, the tree nesting cannot carry geometry as renderer state; the walk folds each node's
 * pose into its parent's frame on the way down and hands the painter a **world** pose. Clips
 * are accumulated the same way — each in its container's plane, carried into the plane of the
 * node it clips. With no `composePose` on the adapter the fold is the identity.
 *
 * A layer carrying `parallax` is a plane placed from `camera`: its painters and its cull see
 * `view` as it reaches that plane, and its group carries the transform from the plane's world
 * to the camera's, so the caller's single wrap in `view` still lands it right. With `camera`
 * null no layer is a plane, and every node draws at its world pose.
 */
export function buildSceneTree<
  TNode extends { id: string; layer: string; hidden?: boolean; consumesChildren?: boolean; scrollWithParent?: boolean },
  TPose,
>(
  adapter: HierarchicalAdapter<TNode, TPose>,
  /** `rung` is the representation `lod` chose for the node, when it has more than one. */
  drawOne: (obj: TNode, pose: TPose, view: View, rung?: string) => DrawCommand[],
  view: View,
  options: SceneTreeOptions<TNode, TPose> = {},
): DrawCommand[] {
  const { forLayer, leave, derivedPathOf, culled, drawnPose, shapes, lod, flagsOf, clipOf } = options;
  const layers = adapter.getLayers();
  const { buckets, planes, planeViews, keep, carry } = prepareLayers(layers, view, options);
  const compose = adapter.composePose?.bind(adapter);
  const scrolled = compose ? adapter.childFrame?.bind(adapter) : undefined;

  /** The children `node` draws, as authored and under each copy it draws. Its clip and its copies are computed from
   *  `drawn`, as its paint is, and only where there are children to take them: most nodes walked are leaves. */
  function visitBelow(
    id: string,
    children: readonly string[],
    node: TNode,
    pose: TPose,
    drawn: TPose,
    v: View,
    ancestorClips: readonly ChainEntry[],
    parentFrame: TPose | null,
    parentUnscrolled: TPose | null,
    copied: boolean,
    /** The `pickId` everything below carries in place of its own, null for none: what a rung keeps is part of its node. */
    as: number | null | undefined,
    outgoing: boolean,
  ): void {
    if (children.length === 0) return;
    const scale = meanScale(v.scale);
    const clip = clipOf ? clipOf(node, drawn, scale)
      : ownClipOf(node as ClipBearing<TPose>, drawn, () => derivedPathOf?.(node, drawn), shapes, scale);
    const ownClip: ChainEntry | null = clip ? { path: clip, layer: node.layer } : null;
    const ownClips = ownClip ? [...ancestorClips, ownClip] : ancestorClips;
    // An envelope's children share its own parent's frame.
    const framed = definesFrame(node as never);
    const childFrame = framed ? (scrolled ? scrolled(id, pose) : pose) : parentFrame;
    const unscrolled = framed ? pose : parentUnscrolled;
    const copies = ownCopiesOf(node as CopyBearing<TPose>, drawn);
    if (copies.length === 0) {
      for (const cid of keep && !copied ? keep(id, children) : children) visit(cid, ownClips, childFrame, copied, as, undefined, outgoing, unscrolled);
      return;
    }

    // Uncut, or under a copy already, the children as authored draw what a copy draws.
    const alike = copied || (keep === null && culled === undefined);
    if (!alike) for (const cid of keep ? keep(id, children) : children) visit(cid, ownClips, childFrame, false, as, undefined, outgoing, unscrolled);
    pushCopied(buckets, { copies, layer: node.layer, ownClip, original: alike }, ancestorClips, carry, () => {
      for (const cid of children) visit(cid, NO_CHAIN, childFrame, true, as, undefined, outgoing, unscrolled);
    });
  }

  function visit(
    id: string,
    ancestorClips: readonly ChainEntry[],
    parentFrame: TPose | null,
    /** Under a copy: the pose is not where it paints, so the cull cannot judge it. */
    copied: boolean,
    as?: number | null,
    /** The rung to draw it at, for one of the two drawn while it changes. Absent, `lod` picks. */
    forced?: LodPick,
    outgoing = false,
    parentUnscrolled = parentFrame,
  ): void {
    const stored = adapter.getNode(id);
    if (!stored) return;
    const node = flagsOf ? flagsOf(stored) : stored;
    const layerBucket = buckets.get(node.layer);
    const own = drawnParts(node, layerBucket !== undefined);
    if (own === DRAWS_NOTHING) return;
    const local = adapter.getPose(id);
    // Fold once, on the way down: O(1) per node where walking the parent chain
    // per node would be O(depth).
    const frame = node.scrollWithParent === false ? parentUnscrolled : parentFrame;
    const pose = compose && frame !== null ? compose(frame, local) : local;
    // Skip the (potentially expensive) painter for nodes we won't emit; their
    // clip still extends the chain for descendants below.
    const bucket = (forLayer === undefined || node.layer === forLayer) && !(leave !== undefined && leave.has(node.layer)) ? layerBucket : undefined;
    const v = planeViews?.get(node.layer) ?? view;
    // One pose for everything the node draws: its rung, its cull, its paint and its clip.
    const drawn = drawnPose ? drawnPose(node, pose) : pose;
    const pick = forced ?? ((own & DRAWS_SELF) !== 0 ? lod?.pick(node, drawn, v) ?? null : null);
    const ownId = as === null ? undefined : adapter.pickIdOf?.(id);
    const inheritedId = as === null || (adapter.pickIdOf !== undefined && ownId === undefined) ? null : as;
    const pickId = inheritedId === null ? undefined : inheritedId ?? ownId;
    if (pick?.fade !== undefined && (pick.skip || pick.fade.from.skip)) {
      return pushFading(buckets, pick, pick.fade, pickId,
        (old, at, retiring) => visit(id, ancestorClips, parentFrame, copied, old === undefined ? inheritedId : old, at, outgoing || retiring, parentUnscrolled));
    }
    const parts = pick === null ? own : partsAtRung(own, pick);
    if (parts === DRAWS_NOTHING) return;
    const standInCopies = bucket && (parts & DRAWS_STAND_IN) !== 0 ? ownCopiesOf(node as CopyBearing<TPose>, drawn) : null;
    // The source bounds cannot reject paint that a stand-in copy can move into view.
    const cullable = !copied && !standInCopies?.length && (pick === null || (pick.rung === 'full' && pick.fade === undefined));
    const painted = bucket && !(cullable && culled?.(node, drawn, v)) ? paintAtRung(drawOne, node, drawn, v, pick) : null;
    const split = painted === null ? undefined : splitMarkedChildren(painted);
    const self = split?.under ?? painted ?? [];
    const over = split?.over;
    const indexed = over !== undefined && over.length > 0 && takeKitLabel(over, node, pose) && drawn === pose;

    // Every node walked emits a wrapper group even with empty paint, keeping the per-node tree
    // shape stable. A node's own clip is its children's, so its own paint, over
    // its children or under them, takes only the clips above it.
    const wrap = wrapperFor(pickId, ancestorClips, node.layer, carry);
    if (bucket) bucket.push(wrap(self));
    if ((parts & DRAWS_CHILDREN) !== 0) visitBelow(id, adapter.getChildren(id), node, pose, drawn, v, ancestorClips, parentFrame, parentUnscrolled, copied, inheritedId, outgoing);
    if (bucket && standInCopies) pushStandInCopies(bucket, standInCopies, self, pickId, ancestorClips, node.layer, carry);
    const kept = pick?.keeps !== undefined && (parts & DRAWS_STAND_IN) !== 0 ? keptOf(adapter, id, node, pick.keeps, lod?.selected ?? NO_IDS) : NO_IDS;
    if (kept.length > 0) visitBelow(id, kept, node, pose, drawn, v, ancestorClips, parentFrame, parentUnscrolled, copied, pickId ?? null, outgoing);

    if (bucket && over !== undefined && over.length > 0) {
      if (standInCopies) pushStandInCopies(bucket, standInCopies, over, pickId, ancestorClips, node.layer, carry);
      bucket.push(wrap(over));
      if (!outgoing) lod?.paintedOver?.(id, over, indexed);
    }
  }

  const roots = adapter.getChildren(null);
  // With every layer it would paint left to the caller, there is nothing to walk for.
  const paints = leave === undefined || [...buckets.keys()].some((l) => !leave.has(l));
  if (paints) for (const rootId of keep ? keep(null, roots) : roots) visit(rootId, [], null, false);
  lod?.end();

  return layerGroupsOf(layers, forLayer, buckets, planes);
}

/** One group per visible layer the walk paints, in `layers` order, a plane's carrying its transform. */
function layerGroupsOf(
  layers: readonly { id: string; visible: boolean }[],
  forLayer: string | undefined,
  buckets: ReadonlyMap<string, DrawCommand[]>,
  planes: ReturnType<typeof createLayerPlaneLookup> | null,
): DrawCommand[] {
  const out: DrawCommand[] = [];
  for (const layer of layers) {
    if (!layer.visible) continue;
    if (forLayer !== undefined && layer.id !== forLayer) continue;
    const children = buckets.get(layer.id) ?? [];
    const map = planes?.(layer.id) ?? null;
    const transform = map ? planeTransform(map, null) : undefined;
    out.push(transform ? { kind: 'group', transform, children } : { kind: 'group', children });
  }
  return out;
}
