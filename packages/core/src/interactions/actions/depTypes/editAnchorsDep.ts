import type { PathRepresentation } from 'domains/paths/pathRepresentation';
import type { Point, PointOrigin, Rect } from '@weasel-js/geom';
import type { Op } from '@weasel-js/history';
import type { CommitSelection } from '../defaultCommitAdapter';
import type { PathEditExtension, PathEditMark, PathEditOther, PathEditStore } from 'domains/paths/pathEditExtension';
import type { HandleLocks } from '../edit-anchors/params';
import type { NodeShapes } from 'canvas/shapeTrait/nodeShapeRegistry';

/** An edit as {@link EditAnchorsDep.finishEdit} finishes it: the edited node's world path, and the other nodes it
 *  changes with it, as the extensions answered them: a new world path, data to set, or a removal. */
export interface FinishedEditFrame {
  path: unknown;
  /** The final points' origins in the document path, when tracked. */
  origins?: readonly (PointOrigin | null)[];
  /** The final points' origins in the input to finishing, when an extension changes point order. */
  finishOrigins?: readonly (PointOrigin | null)[];
  others: readonly PathEditOther[];
  /** What the extensions set on the edited node's data beside the path, when they set any. */
  data?: Readonly<Record<string, unknown>> | null;
}

/**
 * Adapter dep for `editAnchorsAction`: narrow read/write access to the
 * editable polygon of a single node, so anchor-edit actions need not know
 * whether it lives directly on the node's pose (`pose.kind === 'polygon'`)
 * or on `node.data.path`.
 *
 * In-flight edit state is surfaced through the dispatcher's
 * `OngoingHandle.previewIds/previewPose/previewData` triple, not this dep.
 */
export interface EditAnchorsDep {
  /** Id of the node currently being edited. Empty string means no node is
   *  currently in edit mode — the chrome and gesture both opt out. */
  editingId: string;
  /** Enter/exit edit mode for a specific node. Pass `null` (or an empty
   *  string) to exit. */
  setEditingId(id: string | null): void;
  /** Returns the COMMITTED editable polygon in world coordinates, or
   *  null if this node has no editable polygon. For a node whose path was
   *  drawn from a form a `PathRepresentation` reads, it is that form's edit
   *  path, which `applyEdit` turns back into the drawn path. Does NOT consult in-
   *  flight previews — callers that need live state read the dispatcher's
   *  in-flight handles. */
  getEditablePath(id: string): unknown;
  /** The drawn geometry, in world coordinates, whose outline is a segment press, where it
   *  differs from `getEditablePath`'s: a path drawn from a form. Absent, `getEditablePath`'s. */
  getOutlinePath?(id: string): unknown;
  /** The representation whose edit path the document uses for this node, if one applies. */
  getActiveRepresentation?(id: string): PathRepresentation | null;
  /** Returns where the polygon is stored — `'pose'` when `node.pose`
   *  IS the polygon, `'data'` when it lives on `node.data.path` with a
   *  rect pose, or `null` when the node has no editable polygon. */
  getStorageKind(id: string): 'pose' | 'data' | null;
  /** Returns the node's `pose`, in world, and its `data`, so storage-aware
   *  actions can capture origin state at gesture-start and synthesize a
   *  matching `previewPose` / `previewData` during `onMove`. Returns null when
   *  the node is gone. */
  getNodeShape(id: string): { pose: unknown; data: unknown; layer?: string } | null;
  /** The pose node `id` stores for the world pose `worldPose`: different
   *  where a container's frame holds it. Absent, the world pose is stored. */
  storedPose?(id: string, worldPose: unknown): unknown;
  /** Node `id`'s stored pose and data as committing them would leave them:
   *  under the scene's quantize rule, what that rule stores. A drag previews
   *  through it so it lands where it showed. Absent, they are stored as given. */
  quantized?(id: string, stored: { pose: unknown; data: unknown }): { pose: unknown; data: unknown };
  /** Commit `worldPath` as the new value for `id`, as one history entry
   *  labeled `label`: a setPose when the pose IS the polygon, a batched
   *  setPose+update when it lives on data.path. Given `origins` (from
   *  `editAnchorSetTracked`), its per-anchor data (skin, vertex colors) is
   *  renumbered in that entry. The edit is finished first (see `finishEdit`); one an extension cannot
   *  finish commits nothing. Given `select`, the entry also carries that
   *  selection change (`createCommitSelectionOps(select, id, label)`); an edit that
   *  commits nothing changes no selection. The entry also carries the anchor
   *  selection: given `anchors`, it changes to them from the one held now,
   *  and undo puts the one held now back; an edit that adds or removes anchors
   *  passes the selection that numbers the anchors it leaves. Answers false
   *  when it committed nothing; a dep that answers nothing is read as having
   *  committed. */
  applyEdit(
    id: string, worldPath: unknown, label: string, origins?: readonly (PointOrigin | null)[], select?: CommitSelection,
    anchors?: Iterable<number>,
  ): boolean | void;
  /** The ops `applyEdit` would commit for the same arguments, unapplied, so
   *  a caller can make the edit part of a larger batch — the pen joining
   *  two paths edits one node and deletes the other in one undo step.
   *  Optional; a caller that needs it declines the composite edit without
   *  it. Returns `[]` when `id` has no editable polygon, or when an
   *  extension cannot finish the edit. */
  editOps?(id: string, worldPath: unknown, label: string, origins?: readonly (PointOrigin | null)[]): Op[];
  /** What committing `worldPath` as an edit of `id` would store, read from the ops `editOps` makes for it: each
   *  node it writes, `id` always among them, as its pose (in the node's own frame) and data, per-anchor data
   *  renumbered by `origins` and the extensions' data laid over it, and each node it deletes as null. Null when an
   *  extension cannot finish the edit or the node cannot store it. A drag's preview shows this, so it matches the
   *  commit. */
  editedShapes?(
    id: string, worldPath: unknown, origins?: readonly (PointOrigin | null)[],
  ): ReadonlyMap<string, { pose: unknown; data: unknown; layer?: string } | null> | null;

  /**
   * Anchors currently selected within the edited path, as **flat anchor
   * indices** — the same numbering `enumerateAnchors` produces and the
   * `anchor:N` affordance kinds carry.
   *
   * Selection is transient UI state, deliberately not part of the scene:
   * it is cleared whenever `editingId` changes, and any edit that
   * renumbers anchors (insert, delete) is responsible for leaving it
   * coherent, through `applyEdit`'s `anchors` so undo restores it too. Empty means "no anchor selected" — the keyboard actions
   * (nudge, delete) no-op rather than acting on all anchors.
   */
  selectedAnchors: ReadonlySet<number>;
  /** Replace the anchor selection. Pass an empty iterable to clear. */
  setSelectedAnchors(next: Iterable<number>): void;
  /** Flat index of the edited path's anchor under `world`, within the
   *  `targets.anchorClickPx` kit setting's reach on screen: what a click there
   *  lands on. -1 off every anchor, or with no path in edit mode. `world` is in
   *  the edited path's own plane (what `inPlane(…, editingLayer)` hands an
   *  action), and the reach is measured at the scale of the view its layer is
   *  drawn with. */
  anchorUnder(world: Point, drawnScale?: Point): number;

  /** In-flight anchor-marquee rect in world coords, or null when no
   *  marquee drag is active. */
  marquee: Rect | null;
  /** Set or clear the in-flight marquee rect. */
  setMarquee(rect: Rect | null): void;

  /** The handle locks held for every handle drag, on top of the modifiers —
   *  what the `handleLock.angle` and `handleLock.length` toggles set. Absent,
   *  the drag holds what its `handleLock` param names. Unlike the anchor
   *  selection, they outlast a change of edited path. A drag reads it at each
   *  move from the dep its press was handed, so a dep answers it live. */
  handleLocks?: HandleLocks;
  /** Replace the held handle locks. Absent, the toggles are unavailable. */
  setHandleLocks?(next: HandleLocks): void;

  /**
   * `worldPath`, an edit of `id`'s committed path, finished by every
   * extension's `finishEdit` in turn — path constraints made to hold, say —
   * with the other nodes it changes. Null when one cannot
   * finish it, and the edit should then not happen. `applyEdit` and `editOps`
   * run it themselves; an ongoing edit calls it each frame so its preview is
   * what they will commit. Optional: absent, edits stand as they are.
   */
  finishEdit?(id: string, worldPath: unknown, origins?: readonly (PointOrigin | null)[]): FinishedEditFrame | null;
  /**
   * Commit `worldPath` for `id` with `data` laid over its data, as one
   * history entry, finished by no extension: what an extension writing its
   * own data with a path it already solved commits through. Optional.
   */
  store?: PathEditStore;
  /** The canvas's path-edit extensions, in order. */
  extensions?: readonly PathEditExtension[];
  /** The painters of the scene the edited node is in, which the dep reads and stores its path through
   *  (`classifyPathStorage`); a preview storing a path passes them too, so what it shows is what commits. */
  shapes?: NodeShapes;
  /**
   * The extension mark selected in place of anchors, or null. Selecting one
   * clears the anchor selection and selecting anchors clears it, so Delete
   * acts on one or the other. Optional.
   */
  selectedMark?: PathEditMark | null;
  /** Select an extension's mark, or pass null to clear. */
  setSelectedMark?(mark: PathEditMark | null): void;
}
