import type { MouseEvent, ReactNode } from 'react';
import type { HoldProps } from '../Disabled';

/** One layer: a row of the list, which can hold child layers. */
export interface LayerListItem {
  id: string;
  /** The layer's name. Also what its controls are labeled by, and what type-ahead matches. */
  label: string;
  /** Shown in the row in place of `label`, which still names the row to assistive tech: what is here is hidden from it. */
  title?: ReactNode;
  /** Fixed-size content before the label: a color swatch, a kind icon. */
  leading?: ReactNode;
  /** Cannot be dragged, hidden, locked, renamed or removed, is a wall no drop
   *  crosses, and selects alone rather than joining a multi-selection: a page's background. */
  fixed?: boolean;
  /** The layer's content is locked: shown pressed by the lock toggle when the
   *  list has `onLockChange`. A locked layer can still be hidden and unlocked,
   *  but not dragged, renamed, removed or dropped into, and neither can the layers inside it. Default false. */
  locked?: boolean;
  /** Shown or not, when the list has `onVisibilityChange`. Default true. */
  visible?: boolean;
  children?: LayerListItem[];
  /** Ids of other rows whose visibility this row's content depends on, beyond the rows it is nested in: a node
   *  listed under its own layer while its parent, which hides it when hidden, sits in another row. Shown alone,
   *  the row shows these with it, as it shows the rows it is nested in, along with the rows each of these is nested
   *  in and depends on. */
  dependsOn?: readonly string[];
  /** Not printed: an annotation — a measurement, a note — rather than
   *  content. Drawn dimmed, with a marker. */
  nonPrinting?: boolean;
  /** Whether the row offers a visibility checkbox, when the list has
   *  `onVisibilityChange`. Default true. */
  hideable?: boolean;
  /** Whether the row can be renamed, when the list has `onRename`. Default true. */
  renamable?: boolean;
  /** Whether the row offers a remove button, when the list has `onRemove`.
   *  Default true. */
  removable?: boolean;
  /** Folds the children away until the user opens them. `collapsedIds` overrides it. */
  defaultCollapsed?: boolean;
}

/**
 * A move: `ids`, in list order, now sit as one block under `parentId` (`null` at the top level), starting at `index`
 * of its children counted without them. A drag or a keyboard move can take layers to another parent.
 */
export interface LayerMove {
  ids: string[];
  parentId: string | null;
  index: number;
}

/** Props for `<LayerList>`. Disabled, by `disabled` or a scope, nothing in it responds but focus; read-only, rows
 *  still select and fold, and nothing is moved, renamed, shown or hidden, locked, removed, or added. */
export interface LayerListProps extends HoldProps {
  items: LayerListItem[];
  /** Omit for a list the user cannot reorder. */
  onReorder?: (move: LayerMove) => void;
  /** Refuse a move, by drag or by keyboard. A move across a fixed row, into a
   *  locked one, or into its own rows is refused regardless. */
  canMove?: (move: LayerMove) => boolean;
  /** Giving both makes rows selectable (one alone does not; an empty `selectedIds` counts): a click selects one, Cmd/Ctrl-click adds
   *  or removes one, shift-click selects every row from the last click to this
   *  one, and dragging a selected row drags the whole selection. */
  selectedIds?: readonly string[];
  onSelectionChange?: (ids: string[]) => void;
  /** Adds a visibility checkbox to every layer that is not fixed. Receives each layer whose visibility changes:
   *  one for a click, several for an Alt-click, which shows that layer alone (see `soloLayer`). */
  onVisibilityChange?: (changes: Readonly<Record<string, boolean>>) => void;
  /** Adds a lock toggle to every layer that is not fixed. Receives each layer whose lock changes: one for a
   *  click, several for an Alt-click, which locks that layer alone. */
  onLockChange?: (changes: Readonly<Record<string, boolean>>) => void;
  /** Lets a row be renamed: a double-click on its label, or F2 on the focused
   *  row, opens a field; Enter or leaving it reports the new name, Escape drops it.
   *  Makes the list a treegrid, as a toggle does, so the field sits in a gridcell. */
  onRename?: (id: string, label: string) => void;
  /** Adds a remove button to every layer that is neither fixed nor locked, nor inside a locked layer. */
  onRemove?: (id: string) => void;
  /** A right-click on a row. Select the row here if it should be; the
   *  handler decides whether the browser menu is blocked. Not called while the list is disabled; called while
   *  read-only, where rows still select. */
  onRowContextMenu?: (id: string, e: MouseEvent) => void;
  /** Ids whose children are folded away. Giving it makes folding
   *  controlled; `onCollapsedChange` fires either way. */
  collapsedIds?: readonly string[];
  onCollapsedChange?: (ids: string[]) => void;
  /** Heading above the list. */
  title?: string;
  /** Names the list for assistive tech when it has no `title`. */
  'aria-label'?: string;
  /** Kinds the user can add, as buttons beside the title. Shown only with `onAdd`. */
  addKinds?: string[];
  onAdd?: (kind: string) => void;
  /** Shown in place of the list when `items` is empty. */
  empty?: ReactNode;
  /** Appended to the root's class list — the module's own names are hashed. */
  className?: string;
}
