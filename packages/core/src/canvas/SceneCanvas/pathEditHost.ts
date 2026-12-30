import type { PolygonPath } from '@weasel-js/geom';

/**
 * A host that owns which path is being anchor-edited, for `<SceneCanvas pathEdit>`. Given one,
 * the canvas keeps no id of its own: it reads `editingId()` wherever it needs the open path, and
 * the `enterPathEdit` and `leavePathEdit` actions call `setEditingId`. For a host whose own state
 * already says which path is open, such as a mode machine holding a path-edit mode's target.
 */
export interface PathEditHost {
  /** The node whose anchors are editable now, or null for none. */
  editingId(): string | null;
  /** Request to open `id` for editing, or close with null. Return false to decline a request. */
  setEditingId(id: string | null): void | false;
  /**
   * The selected anchors of the open path, as flat anchor indices, for a host that owns the
   * anchor selection too, so it can seed one and show what is selected. Give both or neither;
   * without them the canvas keeps its own.
   */
  selectedAnchors?(): ReadonlySet<number>;
  /** The canvas changing the anchor selection: a click, a marquee, an edit that
   *  renumbers anchors, or a path opening or closing. */
  setSelectedAnchors?(next: ReadonlySet<number>): void;
  /** Notified when any answer above changes; the canvas repaints on it. A host without it
   *  repaints the canvas some other way, such as its mode registry passed as `modes`. */
  subscribe?(listener: () => void): () => void;
  /** Handed the canvas's reader of the path its path edit edits for an id, the one its anchor indices count,
   *  as it mounts, and null as it unmounts: a panel beside the canvas reads paths through it. */
  setEditablePath?(read: ((id: string) => PolygonPath | null) | null): void;
}

/** A path a canvas opens in anchor edit as it mounts (`defaultPathEdit`), as though it had been
 *  double-clicked: `id` must be selected, as an edit target always is. */
export interface PathEditOpening {
  id: string;
  /** Flat indices of the anchors to select in it. */
  anchors?: readonly number[];
}
