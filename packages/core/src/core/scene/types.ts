import type { History, HistoryBatchOptions, Journal } from '@weasel-js/history';
import type { Reflection } from '@weasel-js/registry';
import type { SceneHistoryPersistence, SceneReplay } from './undo/historyForm';
import type { LayoutStrategy } from '../../layout/types';
import type { AddLayerSpec, LayerRecord, SceneLayerMembers, SystemLayerRecord, SystemLayerSpec, UserLayerRecord } from './layers/layerTypes';
import type { LayoutFrame, LayoutMove } from './layout/layoutTypes';
import type { PoseComposition } from './posing/composeFrame';
import type { PoseRemoval, PoseWrite, PoseWriteOrigin, RemovedNode, ScenePoseReports } from './poseWrites/poseWrites';
import type { PoseHold, PoseOverride, PoseOverrides, ShownOverride } from './poseOverrides/poseOverrideTypes';
import type { SceneChanges } from './store/sceneChanges';
import type { SceneSelectionMembers } from './sessions/sceneSelection';
import type {
  SavedScene, SerializedLayer, SerializedNode, SerializedNodeV1, SerializedScene, SerializedSceneV1, SerializedSceneV2,
} from './saving/serializedTypes';
import type { FoldsRigidly, SceneOptions, SceneQuantize, UseSceneOptions } from './store/useSceneOptions';
import type { SceneDocValues } from './saving/docValues';
import type { SceneDeclaredFieldSetters } from './nodeFields/declaredFieldSetters';
import type { SceneEditPasses, SetPoseOptions } from './sessions/editPass';
import type { SceneScroll } from './layout/scrollOffsets';
import type { SceneArrivalHandler } from './layout/arrivalTypes';
import type { RegisteredOp } from './ops/registeredOp';
import type { SpecsFromSerializedOptions } from './saving/serialization';
import type { RectPose } from '../geometry/rectPose';
import type { NodeUpgrade, SavedNode, SceneRegistry } from './nodeFields/sceneRegistry';
export type { FoldsRigidly, RectPose, RegisteredOp, SceneArrivalHandler, SceneOptions, SetPoseOptions, UseSceneOptions };
export type { AddLayerSpec, LayerRecord, SystemLayerRecord, SystemLayerSpec, UserLayerRecord };
export type { PoseRemoval, PoseWrite, PoseWriteOrigin, RemovedNode, ScenePoseReports };
export type { LayoutFrame, LayoutMove, PoseHold, PoseOverride, PoseOverrides, ShownOverride, SerializedLayer, SerializedNode, SerializedNodeV1, SerializedScene, SerializedSceneV1, SerializedSceneV2, SavedScene };

/**
 * # SceneNode — the thing in the scene
 *
 * Everything the user sees on the canvas — a shape, a group, an annotation,
 * a tile — is a node. Marks and groups are both nodes; the kit has no
 * other concept of "scene element."
 *
 * Every node carries three independent slots, plus its tree position:
 *
 *   - **`data: TData`** — app-defined payload. The kit never inspects it.
 *   - **`pose: TPose`** — local transform, relative to the nearest container
 *     above that defines a frame (an envelope is passed over), or world
 *     where there is none.
 *   - **`layer: TLayer`** — a string tag associating the node with a
 *     visual `RenderLayer` at draw time. Separate from `LayerRecord` (the
 *     per-layer visible/locked metadata held by the `Scene`).
 *
 * Nodes are addressed by `NodeId` everywhere outside the scene tree. Don't
 * hold references to a `Node` object across scene updates; look up by id
 * when you need the latest.
 *
 * The kit-internal name is `Node`; the public re-export is `SceneNode`
 * (avoids collision with DOM `Node` at call sites).
 */

/** Opaque branded id. Treat as opaque outside the kit. */
import type { NodeId } from '@weasel-js/routing';
export type { NodeId, NodeUpgrade, SavedNode, SceneRegistry };

/** Brand a string as a NodeId. */
export const asNodeId = (s: string): NodeId => s as NodeId;

import type { DerivedDep, Bivariant, DerivePathFn, DerivePoseFn, ClipFromPoseFn, CopiesFromPoseFn } from './nodeFields/nodeFnTypes';
export type { DerivedDep, Bivariant, DerivePathFn, DerivePoseFn, ClipFromPoseFn, CopiesFromPoseFn };

import type { AddNodeSpec, GroupNode, MarkNode, Node, NodeBase, NodeClip } from './nodeTypes';
export type { AddNodeSpec, GroupNode, MarkNode, Node, NodeBase, NodeClip };

/** A scene's undo history, as {@link Scene.history} answers it.
 *
 *  While a `scene.batch` is collecting its entry, `undo`, `redo`, `goto`, `clear`, `prune`, `dropRedo`,
 *  `switchBranch`, `dropBranch`, `restore`, `beginJournal`, `resumeJournal`, `beginSession` and a session's `discard`
 *  throw, as do `undo`, `redo`, `dropRedo`, `beginJournal`, `resumeJournal`, `suspend`, `commit` and `cancel` on a
 *  journal opened here: a batch is one entry on one stack, each of these would step, change or close what it is
 *  collecting over, and a throw out of the batch could not put it back. `apply`, `applyOps` and `recordEntry`, here or
 *  on the journal edits go to, join the batch instead. */
export interface SceneHistory extends History {
  /** As {@link History.recordEntry}. Called inside an open `scene.batch`, the ops join that batch's entry, whose
   *  label and options stand, and are taken back with it when it throws. */
  recordEntry(...args: Parameters<History['recordEntry']>): void;
  /** {@link Scene.batch}: scene edits made in `write` join the entry too, and with a journal open it lands there. */
  batch<T>(label: string, write: () => T, options?: HistoryBatchOptions): T;
  /** Every journal opened on this history and not yet closed, suspended ones included, and the one the scene's
   *  active-journal accessor answers. `loadState` throws while there is one. */
  openJournals(): readonly Journal[];
}

/** What {@link Scene.removeMany} leaves of what it would take. */
export interface RemoveOptions {
  /** Nodes to leave as they are. */
  readonly keep?: readonly NodeId[];
}

/**
 * The kit-owned scene tree: nodes, layers, and the undo history over both.
 *
 * A scene is logical, not visual — it says what exists and where, and nothing
 * about how it is painted. Every mutating method is undoable, and reads are
 * live, readonly views: a node object `get` returns, like `roots`, `layers` and
 * `childrenOf`, shows every later edit, and stops being the node once it leaves
 * the scene (`incarnation` tells the two apart). Hold ids across mutations, not
 * node objects, and copy what has to stay as it was.
 *
 * A pose or `data` value handed to the scene is the scene's from then on: the
 * node and its undo history keep it by reference, and it changes only by being
 * replaced through another edit. A development build freezes its plain objects
 * and arrays so a write into one throws; typed arrays and class instances it
 * cannot guard, and they are held to the same rule unchecked. `toJSON` copies
 * plain values and typed arrays, so a snapshot is the caller's to edit and stays
 * as it was through later edits; loading one copies it in the same way.
 *
 * Three type parameters keep it domain-agnostic: `TData` is the app's payload,
 * which the kit never inspects; `TPose` is the transform shape, `RectPose` by
 * default; `TLayer` is the union of layer names.
 */
export interface Scene<TData, TLayer extends string, TPose = RectPose>
  extends ScenePoseReports<TPose, Node<TData, TLayer, TPose>>, SceneChanges, SceneDocValues, SceneEditPasses, SceneDeclaredFieldSetters, SceneScroll, SceneQuantize<TData, TPose>, SceneSelectionMembers,
  SceneLayerMembers<TLayer>, SceneHistoryPersistence, SceneReplay {
  // Reads
  readonly nodes: ReadonlyMap<NodeId, Node<TData, TLayer, TPose>>;
  readonly roots: readonly NodeId[];
  readonly layers: readonly LayerRecord<TLayer>[];
  /** The registry this scene resolves node functions against — the consumer's entries over the kit's. */
  readonly registry: SceneRegistry<TPose, TData, TLayer>;
  /** See {@link SceneOptions.composition}. */
  readonly composition: PoseComposition<TPose>;
  /** The node `id` names, or `undefined` when it is not in the scene. */
  get(id: NodeId): Node<TData, TLayer, TPose> | undefined;
  /** A token for the node `id` names right now, for telling one node from a
   *  later one that reuses its id. It holds for as long as the node stays in
   *  the scene, whatever edits it takes, and is different every time the id
   *  enters the scene — by `add`, by an undo or redo that brings it back, or
   *  by `loadState`. `undefined` when `id` is not in the scene. Compare tokens
   *  for equality only; their order means nothing. */
  incarnation(id: NodeId): number | undefined;
  /** `id`'s children in sibling order, the order `move` and `reorder` index; empty for a childless node or an unknown
   *  id. Children on different layers paint layer by layer, so read paint order from `renderOrder` or
   *  `renderOrderNodes`. */
  childrenOf(id: NodeId): readonly NodeId[];
  /** `id`'s parent, its parent's parent, and so on up to a root. */
  ancestorsOf(id: NodeId): readonly NodeId[];
  /** Every node id in paint order: layer by layer from the bottom, and
   *  depth-first within a layer, a parent before its children. */
  renderOrder(): Iterable<NodeId>;
  /** The same layer-major sequence as {@link Scene.renderOrder}, as the nodes
   *  themselves. Prefer this wherever the ids are only going to be resolved
   *  back to nodes. Cached until a structural edit, so repeat calls hand back
   *  the same array — a snapshot, not a live view, and not yours to mutate. */
  renderOrderNodes(): readonly Node<TData, TLayer, TPose>[];
  /** The nodes on one layer, in render order. Cached alongside
   *  {@link Scene.renderOrderNodes} until a structural edit. A snapshot, not
   *  a live view, and not yours to mutate. An unknown layer id yields an
   *  empty array. */
  nodesOnLayer(layer: TLayer): readonly Node<TData, TLayer, TPose>[];

  /** A fresh id from this scene's `generateId`, or the kit default: the id
   *  `add` would give a spec with none. For code that has to name a node
   *  before it exists, such as one building an insert op. */
  mintId(): NodeId;

  // Mutations (all auto-undoable)
  /** Add a node, under `spec.parent` when it names one, as one undoable step.
   *  Returns its id: `spec.id`, or a fresh one from {@link Scene.mintId}. */
  add(spec: AddNodeSpec<TData, TLayer, TPose>): NodeId;
  /** Delete `id`, its **entire subtree**, and **everything that derives from**
   *  any of those nodes — a node listing one of them in `dependsOn` goes too,
   *  along with its own subtree, transitively. A dependent can live anywhere in
   *  the tree, so this deletes nodes the caller never named and may unlink
   *  several disjoint subtrees at once. Recorded as one undoable step; `undo()`
   *  restores every one of them where it was, child order intact. */
  remove(id: NodeId): void;
  /** {@link remove} over several roots at once, as a **single** undoable step.
   *  Ids resolve against the tree as it stands at the call, so an id that
   *  another one would cascade away is absorbed rather than removed twice —
   *  which is what makes it safe to pass a whole selection. Throws if any id is
   *  not in the scene; an empty list does nothing and records no step.
   *
   *  `options.keep` names nodes to leave exactly as they are, with whatever is
   *  taken only through them: a kept dependent goes on naming the node it
   *  derives from, which may come back. Throws, removing nothing, where a kept
   *  node sits under one that goes. */
  removeMany(ids: readonly NodeId[], options?: RemoveOptions): void;
  /** Every node {@link removeMany} would take if given `ids`: each id, its
   *  subtree, everything deriving from any of those, and those nodes' subtrees
   *  in turn. Ids not in the scene come back unchanged. `options` is what
   *  `removeMany` would be given.
   *
   *  A set, not a restore order: a dependent can be reached before the parent
   *  it sits under, which is also in the closure. */
  removalClosure(ids: readonly NodeId[], options?: RemoveOptions): readonly NodeId[];
  /** Replace `id`'s `data` with `patch.data`, as one undoable step. Throws
   *  on a locked node, and on a patch with no `data` key (a pose is written
   *  with `setPose`); data equal to what the node holds records nothing. */
  update(id: NodeId, patch: { data: TData }): void;
  /** Write `id`'s pose, as one undoable step. Throws on a locked node; the
   *  pose it already holds records nothing. A container with a layout
   *  re-arranges in the same step, whether the write moves one of its
   *  children or resizes the container. `options.anchor` names the side a
   *  resize holds, which the edit summary's `poseAnchors` carries to a
   *  quantize rule. */
  setPose(id: NodeId, pose: TPose, options?: SetPoseOptions): void;
  /** Retag `id` to `layer`. On a **container this cascades**: every descendant
   *  is moved to the same layer, recorded as a **single** undo step.
   *
   *  Invariants:
   *  - **Layer floor** — a child may not render below its parent, so retagging
   *    to a layer *below* the node's parent throws. Retagging to the parent's
   *    layer or any higher one is allowed; a node with no parent is
   *    unconstrained.
   *  - **No-op elision** — setting the layer a node already has does nothing
   *    and pushes **no** history entry. */
  setLayer(id: NodeId, layer: TLayer): void;
  /** Point `id` at a different set of dependencies — retargeting an edge's end
   *  onto another node, or switching a container between an id list and
   *  `'children'`. Recorded as one undoable step.
   *
   *  Order is significant: a derivation reads its dependencies positionally,
   *  so `[b, a]` is not `[a, b]`. Ids need not be in the scene — a declared
   *  dependency that appears later invalidates the node when it does, the same
   *  as one declared at `add`. Passing `undefined` drops the declaration, after
   *  which nothing cascades the node away.
   *
   *  **No-op elision** — declaring what the node already declares does nothing
   *  and pushes no history entry. */
  setDependsOn(id: NodeId, dependsOn: readonly NodeId[] | 'children' | undefined): void;
  /** Give container `id` a different layout — a strategy, its key in
   *  `SceneRegistry.layout`, or `null` for none — and re-arrange its children
   *  under it, as one undoable step. Throws for a key the registry
   *  does not hold. A registered layout is recorded by its key, so a
   *  serialized history restores it; an unregistered one lives only as long
   *  as the session.
   *
   *  **No-op elision** — setting the layout a container already has does
   *  nothing and pushes no history entry. */
  setLayout(id: NodeId, layout: LayoutStrategy<TPose> | string | null): void;
  /** Reparent `id` under `parent` (or to a root when `parent` is `null`) at
   *  `index` within the new sibling list, appending when `index` is omitted.
   *  Siblings are reindexed. Recorded as one undoable step.
   *
   *  Rejected (throws) when:
   *  - the move would form a **cycle** — `parent` is `id` itself or one of
   *    `id`'s own descendants;
   *  - it would drop `id` **below its new parent's layer** (child may not
   *    render below its parent).
   *
   *  `move(id, null)` — detaching to a root — is always allowed regardless of
   *  layer, since a root has no parent to render beneath. */
  move(id: NodeId, parent: NodeId | null, index?: number): void;
  /** Shift `id` to `index` within its **current** parent's child list. Unlike
   *  {@link move}, the parent never changes — only sibling order. */
  reorder(id: NodeId, index: number): void;
  /** Whether `id` is locked: it or an ancestor carries `locked`, or sits on a
   *  locked layer. A lock covers its whole subtree, whatever layers the
   *  descendants are tagged to. An id not in the scene is not locked. */
  isLocked(id: NodeId): boolean;
  /** Whether `id` is not drawn: its own layer is hidden, or it or an ancestor
   *  carries `hidden`. A hidden layer hides only the nodes tagged to it. An
   *  id not in the scene is not hidden. */
  isHidden(id: NodeId): boolean;
  /** Hide or show node `id` and its subtree — see `SceneNode.hidden`. One
   *  undo step; hiding drops the subtree from the selection. Never blocked by
   *  a lock, and setting what the node already has records nothing. */
  setHidden(id: NodeId, hidden: boolean): void;
  /** Lock or unlock node `id` and its subtree — see `SceneNode.locked`. One
   *  undo step; locking drops the subtree from the selection. Never blocked
   *  by a lock, and setting what the node already has records nothing. */
  setLocked(id: NodeId, locked: boolean): void;
  /** Run `fn` with the lock guard lifted, for a programmatic edit that has to
   *  reach a locked node. Undo and redo never need it. */
  unlocked<T>(fn: () => T): T;

  // Custom op seam
  /** Teach the scene an op kind of its own: how to apply a payload and how to
   *  revert it. `kit:` and `revert:` kinds are reserved and throw. Registering the same
   *  handler again is no change; a different handler for a kind already taught
   *  throws unless `options.replace` is set, as for hot reload, and history
   *  already recorded under the kind then replays through the new one. */
  registerOp<P>(kind: string, handler: RegisteredOp<P>, options?: { replace?: boolean }): void;
  /** Every op kind the scene knows, the kit's own `kit:` kinds included, by kind. A kind
   *  registered again with `replace` replaces the handler before, so nothing is shadowed. */
  readonly registeredOps: Reflection<RegisteredOp<unknown>>;
  /** Apply a payload of a kind {@link Scene.registerOp} taught, recorded as
   *  any other edit is: one undoable step, or part of the open `batch`. */
  recordOp<P>(op: { kind: string; payload: P }): void;

  /** Install (or clear with `null`) the active-journal accessor after scene
   *  construction, for a journal source built with `scene.history` as a
   *  dependency. Overrides any `getActiveJournal` set in `UseSceneOptions`. */
  setActiveJournalAccessor(
    fn: (() => import('@weasel-js/history').Journal | null) | null,
  ): void;

  /** Install what the scene does when nodes join a container, replacing any
   *  handler installed before; `null` removes it. Returns a function that
   *  removes this handler, and does nothing once another has replaced it.
   *  See {@link SceneArrivalHandler}. */
  setArrivalHandler(handler: SceneArrivalHandler<TPose> | null): () => void;

  /** Apply a batch of ops against `adapter` as one undo entry.
   *
   *  The entry holds the scene writes the ops made, as a direct call records
   *  them, and beside them any op that wrote no scene state, bound to
   *  `adapter`. Undo restores those writes; it does not call an op's
   *  `invert()` or the adapter again. **What an op states is not recorded**:
   *  one applied over a document that already holds its result, as after an
   *  `untracked` preview, records a write from that pose to itself, and undo
   *  goes nowhere. Put the document back first.
   *
   *  The entry lands in the open `batch` when there is one, else on the
   *  active journal, else on the scene's own history, where it can coalesce
   *  under `coalesceWindowMs` with one whose ops' keys match.
   *
   *  Returns false when the arrival handler refused the batch: it is reverted
   *  and unrecorded. Inside `batch` it is true; that batch may still refuse. */
  applyBatch(ops: import('core/ops/types').Op[], label: string, adapter: unknown): boolean;

  // Ephemeral presentation state

  /** Per-node pose / alpha / path / data overrides the render and hit-test paths read
   *  through: editing-session state, like {@link Scene.getSelection}, and not document content:
   *  writes are never recorded, never serialized, and do not bump
   *  {@link Scene.getVersion}. See {@link PoseOverrides}. */
  readonly overrides: PoseOverrides<TPose, TData>;

  // History
  /** The scene's undo/redo engine, in the shape `@weasel-js/history` defines.
   *  Mutating members route through
   *  the scene's own wrappers, so an undo driven through this bumps
   *  {@link Scene.getVersion} and notifies subscribers exactly as
   *  {@link Scene.undo} does; `getVersion` / `subscribe` on it report the
   *  engine's history version, not the scene's. */
  readonly history: SceneHistory;
  /** Step back one history entry. Returns false when there is none; throws inside a `batch`. */
  undo(): boolean;
  /** Step forward one history entry. Returns false when there is none; throws inside a `batch`. */
  redo(): boolean;
  /** Whether {@link Scene.undo} has an entry to step back. */
  canUndo(): boolean;
  /** Whether {@link Scene.redo} has an entry to step forward. */
  canRedo(): boolean;
  /** Run `fn`, recording every edit it makes as one undo entry labeled
   *  `label`, and return what it returns. A batch inside another joins it.
   *  When `fn` throws, its edits are reverted and nothing is recorded.
   *  Inside it, a step that moves or changes a stack or a journal's lifecycle throws:
   *  `undo`, `redo`, `jumpToHistoryIndex`, `restoreHistory`, on `history` `goto`, `clear`, `prune`,
   *  `dropRedo`, `switchBranch`, `dropBranch`, `restore`, `beginJournal` and `resumeJournal`, and on its journals
   *  `undo`, `redo`, `dropRedo`, `beginJournal`, `resumeJournal`, `suspend`, `commit` and `cancel`. */
  batch<T>(label: string, fn: () => T, options?: import('./undoRecording/recorder').SceneBatchOptions): T;
  /** The layout node `id` declares, or `null` when it declares none. */
  layoutOf(id: NodeId): LayoutStrategy<TPose> | null;
  /** Run `fn` with every mutation applied but none recorded — for writes
   *  that are not edits, such as a simulation stepping poses each frame.
   *  Undo and redo move between recorded states and never restore an
   *  untracked write; the next recorded change starts from whatever the
   *  untracked writes left, so undoing it lands there. A `batch` inside
   *  records nothing; inside a `batch`, these writes stay out of its entry,
   *  and so does the arrangement they cause in a laid-out container, settled
   *  before `untracked` returns. A container the batch had already changed
   *  before is left to the batch's own settle, which records its arrangement.
   *  Notifies once, reverts `fn`'s writes if it throws, and throws on
   *  `applyBatch`, `history.apply` / `applyOps` and `recordEntry` (the facade's and a journal's), which exist
   *  to record. */
  untracked<T>(fn: () => T): T;
  /** Tie what a caller keeps beside the scene to the edit it is made in. `commit` runs once the outermost edit open
   *  now has landed (a `batch`, an `untracked`, an `applyBatch`, an undo or redo), after its entry is recorded and
   *  before the scene's subscribers hear of it; outside any edit it runs at once. `revert` runs instead when that
   *  edit, or one nested in it that `whenLanded` was called in, throws and is taken back: after the scene is as it was
   *  before, newest first, and for a nested edit whose throw is caught, before the enclosing one goes on.
   *  An edit that has landed never reverts: a later undo, or a journal's cancel, calls neither.
   *  An edit `commit` makes is one of its own. A hook run later that throws is logged, and the rest still run. */
  whenLanded(hooks: import('./undoRecording/landings').SceneLandingHooks): void;
  /** Read-only snapshot of every history entry currently reachable from
   *  the present state. Oldest applied first, then redoable entries in
   *  the order they'd be re-applied. Each entry id is stable. */
  historyEntries(): readonly { id: string; label: string }[];
  /** Index of the "current state". Equals the count of applied entries;
   *  `0` means "nothing applied" (initial). */
  historyIndex(): number;
  /** Jump to the given history index, clamped to [0, total]. Returns true if any
   *  movement occurred; false, moving nothing, while a journal is open over the stack. Throws inside a `batch`. */
  jumpToHistoryIndex(index: number): boolean;

  // Serialization
  /** Snapshot the current scene state to a JSON-serializable shape.
   *  History (undo/redo stacks) is NOT captured. Function fields like
   *  `NodeBase.clipFromPose` are translated to string keys via the
   *  scene's registry; throws if any function field has no matching key. */
  toJSON(): SerializedScene<TData, TLayer, TPose>;
  /** Replace this scene's entire node + layer state in place from a snapshot
   *  produced by `toJSON()`. Unlike `loadScene`, the existing Scene
   *  instance is preserved — holders such as `<SceneCanvas>` keep their
   *  reference. History (undo/redo) is cleared, matching `loadScene`, once the
   *  loaded document is built: a history listener reads that document, and a
   *  write it makes is an ordinary edit on it.
   *  Bumps `getVersion()` and notifies subscribers exactly once. Selected
   *  ids the snapshot does not hold leave the selection, and every pose
   *  override is cleared.
   *
   *  Throws inside any other edit — `batch`, `untracked`, `applyBatch`, an
   *  undo — which would revert to a state this replaces. Throws on a malformed snapshot (`SnapshotShapeError`), an
   *  unsupported version, unknown registry or layer ids, or a tree the scene would refuse, and leaves the scene as it was.
   *  `opts` reads it as `specsFromSerialized` does, under the scene's composition. */
  loadState(
    json: SavedScene<TData, TLayer, TPose>,
    opts?: Omit<SpecsFromSerializedOptions<TData, TLayer, TPose>, 'composition'>,
  ): void;

}
