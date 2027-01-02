import { layerGroupsOf, prepareLayers } from './sceneTreePlanes';
import { queueTreeFade, type FadeNode } from './sceneTreeFade';
import { NO_CHAIN, startCopies, pushStandInCopies, wrapperFor, type ChainEntry, type StandInCopy } from './sceneTreePaint';
import { composeInFrame, type WorldFrame } from 'core/scene/posing/composeFrame';
import type { NodeShapes } from '../shapeTrait/nodeShapeRegistry';
import type { DrawCommand } from '@weasel-js/renderer';
import type { View } from 'core/viewport/view';
import { ownClipOf, type ClipBearing } from '../nodeDraw/ownClip';
import { meanScale, type Affine, type Path } from '@weasel-js/geom';
import { definesFrame } from 'core/scene/posing/effectivePose';
import type { ParallaxOptions } from 'core/viewport/parallax';
import { splitMarkedChildren, takeKitLabel } from './overChildren';
import { DRAWS_CHILDREN, DRAWS_NOTHING, DRAWS_SELF, DRAWS_STAND_IN, drawnParts, partsAtRung } from 'core/scene/nodeFields/drawnParts';
import { ownCopiesOf, type CopyBearing } from '../bounds/copiesAbove';
import type { LodWalk } from '../lod/lodWalk';
import type { LodPick } from '../lod/lodState';
import { paintAtRung } from '../lod/fade';

export { viewOfPlane } from './sceneTreePlanes';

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
export function buildSceneTree<TNode extends TreeNode, TPose>(
  adapter: HierarchicalAdapter<TNode, TPose>,
  /** `rung` is the representation `lod` chose for the node, when it has more than one. */
  drawOne: (obj: TNode, pose: TPose, view: View, rung?: string) => DrawCommand[],
  view: View,
  options: SceneTreeOptions<TNode, TPose> = {},
): DrawCommand[] {
  const layers = adapter.getLayers();
  const prepared = prepareLayers(layers, view, options);
  new SceneTreeWalk(adapter, drawOne, view, options, prepared).walk();
  return layerGroupsOf(layers, options.forLayer, prepared.buckets, prepared.planes);
}

interface TreeNode {
  id: string;
  layer: string;
  hidden?: boolean;
  consumesChildren?: boolean;
  scrollWithParent?: boolean;
}

interface Siblings<TPose> {
  children: readonly string[];
  at: number;
  clips: readonly ChainEntry[];
  frame: WorldFrame<TPose> | null;
  copied: boolean;
  as: number | null | undefined;
  outgoing: boolean;
}

interface Below<TPose> {
  ownClip: ChainEntry | null;
  clips: readonly ChainEntry[];
  frame: WorldFrame<TPose> | null;
  copies: readonly Affine[];
}

class SceneTreeWalk<TNode extends TreeNode, TPose> {
  private readonly pending: (Siblings<TPose> | (() => void))[] = [];
  private readonly compose: HierarchicalAdapter<TNode, TPose>['composePose'];
  private readonly scrolled: HierarchicalAdapter<TNode, TPose>['childFrame'];

  constructor(
    private readonly adapter: HierarchicalAdapter<TNode, TPose>,
    private readonly drawOne: (obj: TNode, pose: TPose, view: View, rung?: string) => DrawCommand[],
    private readonly view: View,
    private readonly options: SceneTreeOptions<TNode, TPose>,
    private readonly prepared: ReturnType<typeof prepareLayers>,
  ) {
    this.compose = adapter.composePose?.bind(adapter);
    this.scrolled = this.compose ? adapter.childFrame?.bind(adapter) : undefined;
  }

  private queueChildren(
    children: readonly string[], clips: readonly ChainEntry[], frame: WorldFrame<TPose> | null,
    copied: boolean, as: number | null | undefined, outgoing: boolean,
  ): void {
    if (children.length > 0) this.pending.push({ children, at: 0, clips, frame, copied, as, outgoing });
  }

  private clipBelow(node: TNode, drawn: TPose, v: View): ChainEntry | null {
    const { clipOf, derivedPathOf, shapes } = this.options;
    const scale = meanScale(v.scale);
    const clip = clipOf ? clipOf(node, drawn, scale)
      : ownClipOf(node as ClipBearing<TPose>, drawn, () => derivedPathOf?.(node, drawn), shapes, scale);
    return clip ? { path: clip, layer: node.layer } : null;
  }

  private belowGeometry(
    id: string, node: TNode, pose: TPose, drawn: TPose, v: View, ancestorClips: readonly ChainEntry[],
    parentFrame: WorldFrame<TPose> | null, copies?: readonly Affine[],
  ): Below<TPose> {
    const ownClip = this.clipBelow(node, drawn, v);
    return {
      ownClip,
      clips: ownClip ? [...ancestorClips, ownClip] : ancestorClips,
      frame: this.compose && definesFrame(node as never) ? { id, world: pose } : parentFrame,
      copies: copies ?? ownCopiesOf(node as CopyBearing<TPose>, drawn),
    };
  }

  /** The children `node` draws, as authored and under each copy it draws. Its clip and its copies are computed from
   *  `drawn`, as its paint is, and only where there are children to take them: most nodes walked are leaves. */
  private visitBelow(
    id: string,
    children: readonly string[],
    node: TNode,
    pose: TPose,
    drawn: TPose,
    v: View,
    ancestorClips: readonly ChainEntry[],
    parentFrame: WorldFrame<TPose> | null,
    copied: boolean,
    /** The `pickId` everything below carries in place of its own, null for none: what a rung keeps is part of its node. */
    as: number | null | undefined,
    outgoing: boolean,
    standIn?: StandInCopy,
    geometry?: Below<TPose>,
  ): void {
    if (children.length === 0) return;
    const { buckets, keep, carry } = this.prepared;
    const { culled } = this.options;
    const ownClip = geometry ? geometry.ownClip : this.clipBelow(node, drawn, v);
    const ownClips = geometry?.clips ?? (ownClip ? [...ancestorClips, ownClip] : ancestorClips);
    const childFrame = geometry ? geometry.frame : this.compose && definesFrame(node as never) ? { id, world: pose } : parentFrame;
    const copies = geometry?.copies ?? standIn?.copies ?? ownCopiesOf(node as CopyBearing<TPose>, drawn);
    if (copies.length === 0) {
      this.queueChildren(keep && !copied ? keep(id, children) : children, ownClips, childFrame, copied, as, outgoing);
      return;
    }

    // Uncut, or under a copy already, the children as authored draw what a copy draws.
    const alike = copied || (keep === null && culled === undefined);
    this.pending.push(() => {
      this.pending.push(startCopies(buckets, { copies, layer: node.layer, ownClip, original: alike, standIn }, ancestorClips, carry));
      this.queueChildren(children, NO_CHAIN, childFrame, true, as, outgoing);
    });
    if (!alike) this.queueChildren(keep ? keep(id, children) : children, ownClips, childFrame, false, as, outgoing);
  }

  private queueFade(state: FadeNode<TNode, TPose>, pick: LodPick, fade: NonNullable<LodPick['fade']>): void {
    const { id, node, pose, drawn, view: at, clips, frame, copied, inherited, pickId, own, bucket, outgoing } = state;
    const { adapter, drawOne } = this;
    const { buckets, carry } = this.prepared;
    const { culled, lod } = this.options;
    let below: Below<TPose> | undefined;
    let copies: readonly Affine[] | undefined;
    const copiesOf = () => copies ??= ownCopiesOf(node as CopyBearing<TPose>, drawn);
    const childrenOf = (rung: LodPick) => {
      const parts = partsAtRung(own, rung);
      if ((parts & DRAWS_CHILDREN) !== 0) return adapter.getChildren(id);
      return (parts & DRAWS_STAND_IN) !== 0 && rung.keeps !== undefined
        ? keptOf(adapter, id, node, rung.keeps, lod?.selected ?? NO_IDS) : NO_IDS;
    };
    const belowAt = (rung: LodPick, children: readonly string[], as: number | null | undefined, retiring: boolean, standIn?: StandInCopy) => {
      if (children.length === 0) return;
      below ??= this.belowGeometry(id, node, pose, drawn, at, clips, frame, copiesOf());
      const childId = (partsAtRung(own, rung) & DRAWS_STAND_IN) !== 0 ? (as === undefined ? pickId ?? null : as) : as;
      this.visitBelow(id, children, node, pose, drawn, at, clips, frame, copied, childId, outgoing || retiring, standIn, below);
    };
    queueTreeFade(this.pending, buckets, pick, fade, pickId, {
      children: childrenOf,
      shared: (children) => belowAt(pick, children, inherited, false),
      side(rung, children, retiring, override) {
        const standIn = (partsAtRung(own, rung) & DRAWS_STAND_IN) !== 0;
        const sideCopies = bucket && standIn ? copiesOf() : null;
        const cullable = !copied && !sideCopies?.length && rung.rung === 'full';
        const painted = bucket && !(cullable && culled?.(node, drawn, at)) ? drawOne(node, drawn, at, rung.rung) : null;
        const split = painted === null ? undefined : splitMarkedChildren(painted);
        const self = split?.under ?? painted ?? [];
        const over = split?.over;
        const indexed = over !== undefined && over.length > 0 && takeKitLabel(over, node, pose) && drawn === pose;
        const sideId = override === null ? undefined : override ?? pickId;
        const wrap = wrapperFor(sideId, clips, node.layer, carry);
        if (bucket) bucket.push(wrap(self));

        if (children.length > 0) {
          const copyPaint = sideCopies?.length && self.length > 0
            ? { copies: sideCopies, under: wrapperFor(sideId, NO_CHAIN, node.layer, carry)(self) } : undefined;
          belowAt(rung, children, override === undefined ? inherited : override, retiring, copyPaint);
        } else if (bucket && sideCopies?.length) {
          pushStandInCopies(bucket, sideCopies, self, sideId, clips, node.layer, carry);
        }

        if (!bucket || !over?.length) return undefined;
        return () => {
          if (sideCopies?.length) pushStandInCopies(bucket, sideCopies, over, sideId, clips, node.layer, carry);
          bucket.push(wrap(over));
          if (!outgoing && !retiring) lod?.paintedOver?.(id, over, indexed);
        };
      },
    });
  }

  private visit(
    id: string,
    ancestorClips: readonly ChainEntry[],
    parentFrame: WorldFrame<TPose> | null,
    /** Under a copy: the pose is not where it paints, so the cull cannot judge it. */
    copied: boolean,
    as?: number | null,
    outgoing = false,
  ): void {
    const { adapter, compose, scrolled, drawOne, view } = this;
    const { buckets, planeViews, carry } = this.prepared;
    const { forLayer, leave, flagsOf, drawnPose, culled, lod } = this.options;
    const stored = adapter.getNode(id);
    if (!stored) return;
    const node = flagsOf ? flagsOf(stored) : stored;
    const layerBucket = buckets.get(node.layer);
    const own = drawnParts(node, layerBucket !== undefined);
    if (own === DRAWS_NOTHING) return;
    const local = adapter.getPose(id);
    // Fold once, on the way down: O(1) per node where walking the parent chain
    // per node would be O(depth).
    const pose = compose && parentFrame !== null
      ? composeInFrame(compose, node.scrollWithParent === false ? undefined : scrolled, parentFrame.id, parentFrame.world, id, local)
      : local;
    // Skip the (potentially expensive) painter for nodes we won't emit; their
    // clip still extends the chain for descendants below.
    const bucket = (forLayer === undefined || node.layer === forLayer) && !(leave !== undefined && leave.has(node.layer)) ? layerBucket : undefined;
    const v = planeViews?.get(node.layer) ?? view;
    // One pose for everything the node draws: its rung, its cull, its paint and its clip.
    const drawn = drawnPose ? drawnPose(node, pose) : pose;
    const pick = (own & DRAWS_SELF) !== 0 ? lod?.pick(node, drawn, v) ?? null : null;
    const ownId = as === null ? undefined : adapter.pickIdOf?.(id);
    const inheritedId = as === null || (adapter.pickIdOf !== undefined && ownId === undefined) ? null : as;
    const pickId = inheritedId === null ? undefined : inheritedId ?? ownId;
    if (pick?.fade !== undefined && (pick.skip || pick.fade.from.skip)) {
      return this.queueFade({
        id, node, pose, drawn, view: v, clips: ancestorClips, frame: parentFrame,
        copied, outgoing, inherited: inheritedId, pickId, own, bucket,
      }, pick, pick.fade);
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
    const kept = pick?.keeps !== undefined && (parts & DRAWS_STAND_IN) !== 0 ? keptOf(adapter, id, node, pick.keeps, lod?.selected ?? NO_IDS) : NO_IDS;
    const children = (parts & DRAWS_CHILDREN) !== 0 ? adapter.getChildren(id) : kept;
    if (bucket && over !== undefined && over.length > 0) {
      const after = () => {
        bucket.push(wrap(over));
        if (!outgoing) lod?.paintedOver?.(id, over, indexed);
      };
      this.pending.push(after);
    }
    if ((parts & DRAWS_CHILDREN) !== 0) {
      this.visitBelow(id, children, node, pose, drawn, v, ancestorClips, parentFrame, copied, inheritedId, outgoing);
    }
    if (kept.length > 0) {
      const copyPaint = bucket && standInCopies?.length ? {
        copies: standInCopies,
        ...(self.length > 0 ? { under: wrapperFor(pickId, NO_CHAIN, node.layer, carry)(self) } : {}),
        ...(over?.length ? { over: wrapperFor(pickId, NO_CHAIN, node.layer, carry)(over) } : {}),
      } : undefined;
      this.visitBelow(id, kept, node, pose, drawn, v, ancestorClips, parentFrame, copied, pickId ?? null, outgoing, copyPaint);
    } else if (bucket && standInCopies?.length) {
      pushStandInCopies(bucket, standInCopies, over?.length ? [...self, ...over] : self, pickId, ancestorClips, node.layer, carry);
    }
  }

  walk(): void {
    const { keep, buckets } = this.prepared;
    const { leave, lod } = this.options;
    const roots = this.adapter.getChildren(null);
    // With every layer left to the caller, there is nothing to walk.
    const paints = leave === undefined || [...buckets.keys()].some((layer) => !leave.has(layer));
    if (paints) this.queueChildren(keep ? keep(null, roots) : roots, NO_CHAIN, null, false, undefined, false);
    const { pending } = this;
    while (pending.length > 0) {
      const step = pending[pending.length - 1]!;
      if (typeof step === 'function') {
        pending.pop();
        step();
      } else {
        const id = step.children[step.at++]!;
        if (step.at === step.children.length) pending.pop();
        this.visit(id, step.clips, step.frame, step.copied, step.as, step.outgoing);
      }
    }
    lod?.end();
  }
}
