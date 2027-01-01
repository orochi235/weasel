import type { InsertBatch } from '../ops/create';
import type { NodeFnKeys } from '../scene/nodeFields/nodeFnFields';
import type { ApplyOps } from '../applyOps';
import type { NodeId } from '../scene/types';
import type { ParallaxOptions } from '../viewport/parallax';
import type { View } from '../viewport/view';
import type { PoseDescriptor } from '../geometry/poseDescriptor';
import type { Target } from '@weasel-js/animator';
import type { WorldPoint } from '@weasel-js/routing';
import type { Rect } from '@weasel-js/geom';

/**
 * Clipboard payload: actions pass it through unread, though the kit's own scene
 * adapter checks each item (`clipboardFault`). The adapter both
 * produces snapshots (`snapshotSelection`) and consumes them (`commitPaste`).
 */
export interface ClipboardSnapshot {
  items: unknown[];
}

/**
 * A copied node a paste did not make, and why:
 *
 * - `dependency-not-copied` — it derives from the nodes in `missing`, which
 *   were not copied with it.
 * - `derivation-not-registered` — it derives from other nodes through a
 *   function that did not survive the clipboard and is not in the scene's
 *   registry.
 * - `container-not-pasted` — its container was left out.
 */
export interface PasteOmission {
  /** The id the node had when it was copied. */
  id: string;
  reason: 'dependency-not-copied' | 'derivation-not-registered' | 'container-not-pasted';
  missing?: string[];
}

/** A container that says no to nodes an edit would add to it, and the reason it gives (`DropRefusal`). */
export interface ContainerRefusal {
  container: NodeId;
  reason: string;
}

/** What `commitPaste` is told beyond the snapshot and the offset. */
export interface PasteCtx {
  dropPoint?: WorldPoint;
  /** Called once per copied node the paste leaves out. */
  onOmit?: (omission: PasteOmission) => void;
  /** Called when a container refuses the paste with a reason (`DropRefusal`), which then makes nothing. */
  onRefuse?: (refusal: ContainerRefusal) => void;
}

/**
 * Where a dragged node would re-parent to if released. `slotPose` is the pose
 * (in world coordinates) the node should snap to within the target;
 * `metadata` is an opaque pass-through for app-specific snap details.
 */
export interface SnapTarget<TPose = unknown> {
  parentId: string;
  slotPose: TPose;
  metadata?: unknown;
}

/**
 * The contracts below are slices: each names what one reader asks of an
 * adapter. The whole of it, as the kit builds it over a `Scene`, is
 * `SceneCanvasAdapter` (`sceneToAdapter`).
 *
 * **Pose semantics:** `getPose` / `setPose` work in **local** coordinates —
 * relative to the nearest container above that defines a frame (an envelope
 * is passed over), or world where there is none.
 * `getWorldPose`, where an adapter has it, is the composed reading.
 *
 * **The tree-walking slices carry the tree** (`MoveAdapter`, `InsertAdapter`):
 * `getNode`, `getParent`, and `getChildren`. A list with no nesting is a tree whose nodes are all roots:
 * `getParent` answers `null` and `getChildren(null)` answers every id,
 * bottom first.
 */

/** What a rewinding pose move reads of a history, to follow the entry it recorded. */
export interface PoseAnimationHistory {
  /** The id of the last applied entry. */
  lastApplied(): string | undefined;
  isApplied(id: string): boolean;
  /** The number of applied history entries. */
  index(): number;
}

/** Narrow adapter for move. */
export interface MoveAdapter<TNode extends { id: string }, TPose> {
  getNode(id: string): TNode | undefined;
  getNodes(): TNode[];
  getPose(id: string): TPose;
  /** The node's container, `null` for a root. */
  getParent(id: string): string | null;
  /** Optional paint depth, read by `topmostOf` to resolve two *siblings*
   *  whose bodies both cover the pointer. Without it the hit list's own order
   *  decides, which is right for a back-to-front walk and wrong for anything
   *  else. See `TopmostTree` for the `compareZ` alternative. */
  getZIndex?(id: string): number | null | undefined;
  compareZ?(a: string, b: string): number;
  setPose(id: string, pose: TPose): void;
  /** Optional. Used only by reparent ops; an adapter that never reparents may omit. */
  setParent?(id: string, parentId: string | null): void;
  /** Optional. The commit point of a gesture. When omitted, ops are applied
   *  against the adapter one by one; an adapter with a history of its own
   *  takes them here as one entry. */
  applyOps?: ApplyOps;
  /** Optional. Show each node at its pose without writing the document, so
   *  nothing is recorded; `null` withdraws a node's preview. What a behavior
   *  that keeps moving nodes after the gesture ends writes each frame. */
  previewPoses?(poses: ReadonlyMap<string, TPose | null>): void;
  /** Optional. Runs `fn`, whose writes through this adapter go unrecorded. An animation that writes
   *  `setPose` each frame writes through it, so the op it records is the move's only history. */
  untracked?<T>(fn: () => T): T;
  /** Optional history access for rewinding pose moves. */
  poseHistory?: PoseAnimationHistory;
  /** Optional stored pose, without display overrides, or undefined if the node is absent. */
  getDocumentPose?(id: string): TPose | undefined;
  /** Optional geometry used by pose animations when the caller supplies none. */
  poseDescriptor?: PoseDescriptor<TPose>;
  /** Optional. The animation target of node `id`'s pose, the same one on
   *  every call, so everything animating the node adds; `descriptor` supplies
   *  its axes the first time. `tweenPose`, `springPose`, and `momentum` move
   *  it where it is there, and write `setPose` each frame where it is not or
   *  it answers `undefined`. */
  poseTarget?(id: string, descriptor?: PoseDescriptor<TPose>): Target<TPose> | undefined;
  /** Ordered children of `parentId`, `null` for the root siblings, in
   *  z-order: index 0 is the bottom. One contract with
   *  {@link OrderedAdapter.getChildren} — the two land on the same adapter
   *  object. Picking walks it, and the ops read a node's sibling slot from it.
   *  A node with no children answers `[]`. */
  getChildren(parentId: string | null): string[];
  /** Optional: layout strategy attached to a container, or null if the
   *  container uses absolute positioning. When present, a move uses it to
   *  compute drop targets, sibling reflow, and the commit op batch. */
  getLayout?(containerId: string): import('../../layout/types').LayoutStrategy<TPose> | null;
}

/** What any pick consults of the view it is asked for: its camera, and which layers it paints and in what order. Point picks take it too. */
export interface PickingView {
  /** The camera the region was drawn under. With it, a node on a parallax
   *  layer is tested where that camera's plane paints it. */
  get?(): View;
  /** Whether that view paints a layer at all. */
  layerIsPainted?(layer: string): boolean;
  /** Where that view paints each layer, higher being nearer the top, or null for the document's order. */
  layerRanks?(): ReadonlyMap<string, number> | null;
  /** Which view asks: a `<CanvasView>`'s id, or `null` for the surface's own
   *  camera. A host whose camera is not a 2D `View` reads its own by it. */
  viewId?: string | null;
}

/**
 * Narrow adapter for area selection, which `<SceneCanvas>`'s adapter implements over its scene.
 * `useSelectTool`'s marquee does not read it: `areaSelectAction` reads the `areaSelect` dep, which
 * `useAreaSelectDepSource` builds from the scene and the selection, so these methods neither turn
 * the marquee on nor change what it picks. All fields are optional.
 */
export interface AreaSelectAdapter {
  /** Returns ids of nodes intersecting the world-space rect, as the view the
   *  rect was drawn in paints them. */
  hitTestArea?(
    rect: Rect,
    view?: PickingView,
  ): string[];
  /** Current selection — read by behaviors to compute additive merges. */
  getSelection?(): readonly string[];
  /** Mutator wired by `setSelection` op. */
  setSelection?(ids: readonly string[]): void;
  /** Apply a batch. Transient implementations can ignore the optional history label. */
  applyOps?: ApplyOps;
}

/**
 * Hit mode for `LassoSelectAdapter.hitTestLasso`:
 *   - 'centers'   — the center of the node's visual bounds is inside the polygon.
 *   - 'intersect' — the node's outline meets the polygon anywhere.
 *   - 'enclosed'  — the node's whole outline is inside the polygon.
 *
 * The outline is the drawn silhouette, rotation included.
 */
export type LassoHitMode = 'centers' | 'intersect' | 'enclosed';

/**
 * Narrow adapter for lasso selection: `AreaSelectAdapter` plus a polygon
 * hit-test. `selectFromLasso` does nothing without `hitTestLasso`.
 */
export interface LassoSelectAdapter extends AreaSelectAdapter {
  /** Hit-test against a closed polygon. Vertex order may be CW or CCW; the
   *  closing edge from last → first is implicit. */
  hitTestLasso?(
    polygon: ReadonlyArray<{ x: number; y: number }>,
    mode: LassoHitMode,
    view?: PickingView,
  ): string[];
}

/**
 * Narrow adapter for insert and editing's `useClipboardOps`. The kit knows nothing
 * about what shape to construct; it asks the adapter to produce node(s) given
 * gesture or paste inputs, and wraps each in an `InsertOp`.
 */
export interface InsertAdapter<TNode extends { id: string }> {
  getNode(id: string): TNode | undefined;
  getParent(id: string): string | null;
  /** Ordered children of `parentId`, `null` for the root siblings. An insert
   *  resolves its sibling slot against it. */
  getChildren(parentId: string | null): string[];
  /** Materialize a new node from drag-rect bounds (drag-to-insert tools).
   *  Optional: `sceneToAdapter` only fills it in when `options.commitInsert`
   *  is supplied. */
  commitInsert?(bounds: Rect): TNode | null;
  /** Materialize the new nodes from a clipboard snapshot, in order.
   *  Optional — required only for paste. `clipboard` is the copy as it was
   *  taken; `offset` is the steps the run of pastes of it has taken so far,
   *  this one included, and `ctx.dropPoint`, when given, where it lands instead. */
  commitPaste?(
    clipboard: ClipboardSnapshot,
    offset: { dx: number; dy: number },
    ctx?: PasteCtx,
  ): TNode[];
  /** Snapshot the current selection into the clipboard payload shape.
   *  Optional — required only for copy, cut, and clone's ghost capture. */
  snapshotSelection?(ids: string[]): ClipboardSnapshot;
  /** One step of a run of pastes: the nth paste of one copy is offset by n of them. */
  getPasteOffset?(clipboard: ClipboardSnapshot): { dx: number; dy: number };
  /** What the run of pastes into this adapter is held by. Adapters answering the same object share one run, so a
   *  paste through any of them steps on from the last paste of the same copy through any other: `sceneToAdapter`
   *  answers its scene. Absent, the adapter holds a run of its own. */
  readonly pasteRunOwner?: object;
  /** Mutator wired by `insertNode`-using ops (kit-side InsertOp). `index` is
   *  the node's z-position among its siblings. `createDeleteOp` captures it
   *  and `invert()` forwards it, so an implementation that drops it makes
   *  undo of a delete restore the node at the top instead of where it was.
   *  Omit only for an unordered store. */
  insertNode(node: TNode, index?: number, fnKeys?: NodeFnKeys, parentId?: string | null): void;
  /** Place a cascade as one edit, resolving sibling indexes in insertion order. */
  insertNodes?(...args: Parameters<InsertBatch<TNode>>): void;
  /** Mutator wired by `setSelection` ops batched alongside paste. */
  setSelection(ids: readonly string[]): void;
  /** Optional: see MoveAdapter.applyOps. */
  applyOps?: ApplyOps;
  /** Returns the current selection. Used by clone behaviors. */
  getSelection(): readonly string[];
}

/**
 * The layer list of an adapter whose nodes sit on layers. The scene slot
 * paints one canvas layer per entry; a pick over a bare adapter reads it for
 * parallax planes where it is there.
 */
export interface LayerEnumerableAdapter<TLayer extends string = string> {
  getLayers?(): readonly { id: TLayer; visible: boolean; locked?: boolean; parallax?: ParallaxOptions }[];
  /** Call `listener` whenever the list `getLayers` answers may have changed.
   *  A canvas reads the list at mount and again on each call, so an adapter
   *  whose list never changes leaves this out. */
  subscribeLayers?(listener: () => void): () => void;
}

/**
 * Sibling z-order: what the reorder ops read and write.
 *
 * **Convention:** array order IS z-order. Index 0 is the bottom of the
 * stack, the last index is the top. Hit-testing should iterate the returned
 * list in REVERSE (top to bottom). Render layers iterate FORWARD (bottom to
 * top).
 */
export interface OrderedAdapter {
  /** Parent of a child, or null for a root or a flat store. */
  getParent(id: string): string | null;
  /** The child's paint layer, where sibling order is partitioned by layer. */
  getNode?(id: string): { layer?: string } | undefined;

  /** Ordered children of `parentId` (or root siblings if null), in z-order:
   *  index 0 is bottom, last index is top. The same contract
   *  {@link MoveAdapter.getChildren} declares — one method, two readers. */
  getChildren(parentId: string | null): string[];

  /** Rewrite the order of `parentId`'s children. Length and contents must
   *  match the existing children — reorder only, no add/remove. */
  setChildOrder(parentId: string | null, ids: string[]): void;
}
