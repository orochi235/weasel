import type { Op } from '@weasel-js/history';
import type { Node } from 'core/scene/types';
import type { Path, Rect } from '@weasel-js/geom';

/** A layout container's extent in world units. */
export type ContainerBounds = Rect;

/** A child a layout strategy is arranging. */
export interface LayoutChild<TPose> {
  id: string;
  pose: TPose;
  /** The child's own scene node, for a strategy that arranges some children and not others. */
  node?: Node<unknown, string, unknown>;
}

/** One place a drop could land. A strategy offers these as the drag moves,
 *  each one a landing for the whole drop, a `LayoutSnap` picks between them at
 *  the lead member's probe, and the chosen one decides both the preview and
 *  the committed poses. */
export interface DropTarget<TPose> {
  /** Where the drop's lead member lands if this target is picked. */
  pose: TPose;
  /** Reference point for distance metrics (snap algorithms). */
  origin: { x: number; y: number };
  /** Optional axis-aligned region (world units) used by region-aware snaps
   *  (e.g. `containedThenNearest`): a pointer inside this rect is a
   *  containment hit on this target. A point-like target can omit it and
   *  rely on `origin`-distance snaps. */
  hitBounds?: Rect;
  /** Strategy-private metadata (e.g. cell coords for tile-grid). */
  meta?: unknown;
}

/** Chooses which of a strategy's drop targets the pointer means, or `null`
 *  to reject the drop. Separate from the strategy so the same arrangement can
 *  be paired with different snapping rules. */
export interface LayoutSnap<TPose> {
  pickTarget(
    targets: DropTarget<TPose>[],
    pointer: { x: number; y: number },
  ): DropTarget<TPose> | null;
}

/** A container's drop region, in its local frame: the origin is the top-left
 *  of the container's upright bounds, so a turned container's region turns
 *  with it. A path (a `RectPath` for a plain rect) is
 *  filled-region tested; a predicate is handed the local point. */
export type DropRegion = Path | ((point: { x: number; y: number }) => boolean);

/**
 * Which layout container a drag lands in when more than one contains the
 * point being dropped.
 *
 * - `'innermost'` (default) — the deepest container in the tree, whatever is
 *   painted over it; ties at one depth go to the one painted later.
 * - `'topmost'` — the container painted last, in the scene's render order
 *   across the whole tree, so a shallow container drawn over a deep one wins.
 * - `'region'` — only containers whose strategy declares a `dropRegion`, and
 *   only when the point is inside it; ties are broken as for `'innermost'`.
 */
export type LayoutDropTargetMode = 'innermost' | 'topmost' | 'region';

/**
 * Carries a layout's sibling reflow to its targets over time rather than in
 * one frame. A drag `glide`s every sibling it displaces and `settle`s each
 * one when it stops reflowing or the gesture ends; the scene's own reflows
 * (after an insert, delete, reorder, or resize inside a laid-out container)
 * are `settle`d from the pose each child had before. What a node shows
 * meanwhile is published through the scene's pose overrides; the document is
 * never written.
 *
 * `useAnimatedReflow` builds one over the animator. Supply it through
 * `<SceneCanvas reflowTransition>` or `LayoutDep.reflow`, and through
 * `<SceneCanvas poseTransition>` to glide other pose writes too.
 */
export interface ReflowTransition<TPose = unknown> {
  /** Move what `id` shows toward `pose`, in the node's stored frame. A glide
   *  already running is retargeted from where it is now; naming the pose it
   *  is already heading for changes nothing. With `from`, the glide starts
   *  over from that pose instead. */
  glide(id: string, pose: TPose, opts?: ReflowGlideOptions<TPose>): void;
  /** Glide `id` onto its document pose, then stop overriding it. Without
   *  `from` this only touches a node it is already moving; with `from` it
   *  takes the node over from that pose, whatever is showing it. */
  settle(id: string, opts?: ReflowGlideOptions<TPose>): void;
  /** Stop overriding `id` now, wherever it is. */
  stop(id: string): void;
  /** What `id` is being shown at, or `undefined` when this is not moving it. */
  poseOf(id: string): TPose | undefined;
  /** Whether `id` is being shown on its way to its document pose, rather than
   *  at a place a drag asked for. `poseTransition` ends such a glide when a
   *  write it does not glide moves the node; without this it never does. */
  settling?(id: string): boolean;
}

/** Where a {@link ReflowTransition} glide starts. */
export interface ReflowGlideOptions<TPose = unknown> {
  /** The pose to start from, in the node's stored frame — where something
   *  else was last showing it, such as a drag at its release. Default:
   *  wherever the node is shown now. */
  from?: TPose;
}

/** The container a layout strategy is arranging children within. */
export interface LayoutContainer {
  id: string;
  bounds: ContainerBounds;
  /** The container's own scene node, for a strategy that reads its settings off it (`pageRun`). */
  node?: Node<unknown, string, unknown>;
  /** Which scene the container is in: an opaque object, the same for every
   *  container of one scene on every call (`sceneKeyOf`). `id` is unique only
   *  within a scene, so a strategy that keeps state per container keys it by
   *  both; a `WeakMap` on this key drops a scene's state with the scene. */
  sceneKey?: object;
  /** The bounds the children were last arranged in, when the container has
   *  changed size or place since — a resize — and its children have not yet
   *  been arranged for the change. A strategy reads where each child sits
   *  against these (which slot, which cell) and places it in `bounds`.
   *  Absent or `undefined`, the children were last arranged in `bounds`. */
  previousBounds?: ContainerBounds;
}

/** What a container does about an edit to its children: see
 *  {@link LayoutStrategy.arrive} and {@link LayoutStrategy.depart}. */
export interface LayoutArrival<TPose> {
  /** Poses to write, in the frame the strategy was handed the children in (see
   *  {@link LayoutStrategy}) — the arrivals', and any sibling the strategy moves
   *  to make room. A child left out keeps its world pose, however the container changes. */
  poses: Map<string, TPose>;
  /** The container's new bounds, in the same frame, when the arrangement needs a
   *  different extent. Absent keeps the container as it is. */
  bounds?: ContainerBounds;
}

/** The child currently being dragged: where it started, where the pointer
 *  currently proposes it goes, and which container it came from. */
export interface LayoutDragged<TPose> {
  id: string;
  /** The pose the dragged child currently has (pre-drop). */
  originPose: TPose;
  /** The pose the gesture proposes (pointer-driven, pre-snap). */
  pose: TPose;
  sourceContainerId: string | null;
  /** The dragged child's own scene node, as {@link LayoutChild.node} carries a resident child's. */
  node?: Node<unknown, string, unknown>;
}

/** One member of a {@link LayoutDrop}: a dragged child, and the point the drag means for it. */
export interface LayoutDropMember<TPose> extends LayoutDragged<TPose> {
  /** Where a snap reads this member: the point picking its target, in the
   *  same space as a target's `origin` and `hitBounds`. */
  probe: { x: number; y: number };
}

/** A drag onto or within a container, whole: every dragged child at once,
 *  so a strategy places them together against the container without them. */
export interface LayoutDrop<TPose> {
  /** Every dragged child, in drag order. The first leads: a drop target says
   *  where it lands, and the snap picks one at its probe. The rest land where
   *  the strategy puts them once the lead has. */
  members: ReadonlyArray<LayoutDropMember<TPose>>;
}

/**
 * How a container arranges its children, and what happens when one is dragged
 * into or around it.
 *
 * Declared on any node that holds children (`NodeBase.layout`). `childPoses` is the
 * resting arrangement, which the scene re-applies whenever the container's
 * children or size change or a child is moved, `getDropTargets` enumerates where a drag could
 * land, `reflowPoses` is the live preview once a target is picked, and
 * `commitDrop` turns the result into ops so the drop is undoable.
 *
 * Those three see a drop whole ({@link LayoutDrop}): one call carries every
 * dragged child, and `children` is the container without any of them — what
 * stays put. A member from this container is one whose `sourceContainerId`
 * is its id, so the container held `children.length` plus those before the
 * drag.
 *
 * Poses and bounds are in world, except that every hook sees a turned
 * container upright: in its own frame, placed where its unturned box sits,
 * with its children and anything dragged into or out of it taken into that
 * frame, so a strategy lays children out along its axes.
 */
export interface LayoutStrategy<TPose> {
  childPoses(
    container: LayoutContainer,
    children: ReadonlyArray<LayoutChild<TPose>>,
  ): Map<string, TPose>;

  /** Optional: the resting arrangement with the bounds it needs, for a
   *  container that sizes itself to its children. Present, the scene calls it
   *  wherever it would call `childPoses`, and resizes the container when it
   *  returns `bounds`. */
  fit?(
    container: LayoutContainer,
    children: ReadonlyArray<LayoutChild<TPose>>,
  ): LayoutArrival<TPose>;

  /** Every landing the whole drop could take; one where some member finds
   *  no place is not offered. */
  getDropTargets(
    container: LayoutContainer,
    children: ReadonlyArray<LayoutChild<TPose>>,
    drop: LayoutDrop<TPose>,
  ): DropTarget<TPose>[];

  /** Where the drop on `target` puts everything it moves: every member's
   *  landing, and each child that moves to make room. */
  reflowPoses(
    container: LayoutContainer,
    children: ReadonlyArray<LayoutChild<TPose>>,
    drop: LayoutDrop<TPose>,
    target: DropTarget<TPose> | null,
  ): Map<string, TPose>;

  /** The drop's pose ops only (`dropOpsFor` builds them from `reflowPoses`). Reparenting the dragged nodes into the container, and choosing which container
   *  takes the drop (`dropRegion`, `move`'s `layoutDropTarget` param), belong to the move action's `layoutDrop`
   *  behavior, so no strategy can reparent differently. */
  commitDrop(
    container: LayoutContainer,
    children: ReadonlyArray<LayoutChild<TPose>>,
    drop: LayoutDrop<TPose>,
    target: DropTarget<TPose> | null,
  ): Op[];

  snap: LayoutSnap<TPose>;

  /** Optional: whether a world-space point is inside this container, for
   *  containers that aren't rectangular. The one hook not shown the container
   *  upright: it receives the world pose and the world point. When absent, the
   *  point is tested against the container's box in its own upright frame, so
   *  a turned container holds what its drawn box covers. */
  contains?(containerPose: TPose, point: { x: number; y: number }): boolean;

  /** Optional: where this container takes drops. When it returns a region,
   *  the region replaces the container body (and `contains`) as the hit area
   *  for choosing a drop container — it may be smaller than the body or reach
   *  past it — and it is what makes the container a candidate at all under
   *  `LayoutDropTargetMode` `'region'`. `null` or absent keeps the body. */
  dropRegion?(container: LayoutContainer): DropRegion | null;

  /** Optional: reject a drop before any drop-target work happens. On `false`
   *  the drag falls through to whatever container is under it next. When
   *  absent, every drop is considered — rejection is still possible later, by
   *  `getDropTargets` offering nothing or `snap.pickTarget` returning null. */
  acceptsDrop?(
    container: LayoutContainer,
    drop: LayoutDrop<TPose>,
  ): boolean;

  /** Optional: place children that joined this container by an edit — an
   *  insert, a reparent, a duplicate or group landing inside it — rather than
   *  by a drag onto one of its targets. `children` is the container as the
   *  edit left it, `arrivals` included, posed as {@link LayoutStrategy} says. Return `null` to
   *  refuse: the whole edit is reverted and nothing lands, as with a drop
   *  that finds no target. A drag onto the container arrives here too, after
   *  `commitDrop` has placed it, so a strategy leaves a child that already
   *  sits where it belongs alone. Absent, or returning `undefined` to
   *  decline this call, `fit` or `childPoses` arranges them like any other
   *  change to the container's children. */
  arrive?(
    container: LayoutContainer,
    children: ReadonlyArray<LayoutChild<TPose>>,
    arrivals: ReadonlySet<string>,
  ): LayoutArrival<TPose> | null | undefined;

  /** Optional: rearrange a container that children left by an edit — a
   *  delete, or a reparent or drag out of it. `children` is what stays,
   *  posed as {@link LayoutStrategy} says, still where they were; `departed` is who went, so
   *  `children.length + departed.size` is how many it held before. The
   *  edit's arrivals are placed afterward, by `arrive`, or with `fit` or
   *  `childPoses` when there is none. Absent, or returning `undefined` to
   *  decline this call, the container is arranged once, by `arrive` when the
   *  edit also brought children and by `fit` or `childPoses` otherwise, as for
   *  any other change. Applied in the same undo step as the departure. A drag
   *  shows what it answers, and asks again only once something it was given
   *  changes, so it answers from its arguments alone. */
  depart?(
    container: LayoutContainer,
    children: ReadonlyArray<LayoutChild<TPose>>,
    departed: ReadonlySet<string>,
  ): LayoutArrival<TPose> | undefined;

  /** Optional: the region the arrangement of `children` covers, in the
   *  frame of `container.bounds`. Larger
   *  than `container.bounds` when children sit past it — a grid whose
   *  overflow runs on below its last visible row — and that difference is
   *  what a host scrolling the container's content scrolls over. Absent means
   *  the container's own bounds. */
  contentExtent?(
    container: LayoutContainer,
    children: ReadonlyArray<LayoutChild<TPose>>,
  ): ContainerBounds;

  /** Optional: what this container does about a child of its own that was
   *  released without an accepting layout target, including inside its own
   *  body or over a container that rejects the drop. Returning ops replaces the
   *  free-space commit — put the child back in its slot, reflow the gap
   *  closed — and an empty array leaves the container unchanged, which snaps
   *  the child home because the drag only ever wrote previews. `null` lets
   *  the drop stand where the pointer left it, which is also what a strategy
   *  without this method gets; dropped outside the container's body, the
   *  child then leaves it for the plain container under the drop, or the top
   *  level. The child follows the pointer either way. It is asked on each move
   *  there too, since a child it leaves out is shown leaving and a refusal the
   *  release would meet is drawn, so it only computes an answer from its
   *  arguments and changes nothing. */
  releaseDrop?(
    container: LayoutContainer,
    children: ReadonlyArray<LayoutChild<TPose>>,
    dragged: LayoutDragged<TPose>,
  ): Op[] | null;
}
