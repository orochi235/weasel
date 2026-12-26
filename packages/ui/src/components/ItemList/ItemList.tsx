import type { EventModifiers } from '@weasel-js/gestures';
import {
  forwardRef,
  useCallback,
  useRef,
  useState,
  type HTMLAttributes,
  type ReactNode,
  type Ref,
} from 'react';
import { relayRef } from '@weasel-js/react';
import { dropSide } from '@weasel-js/ui-input';
import { LIST_ROLES, listMode } from '@weasel-js/ui-logic';
import { REORDER_SKIP, type ReorderGhost } from '../../useReorderDragList';
import { useUntabbedControls } from '../../rowControls';
import { DragGhost } from '../DragGhost';
import type { HoldProps } from '../Disabled';
import { useControlHold, type ControlHold } from '../Disabled/controlHold';
import { describedBy } from '../Disabled/HoldReason';
import { TRAILING_CELL, useRowInput } from './useRowInput';
import { useListCuts, type ItemListCutProps } from './listCuts';
import s from './ItemList.module.css';

/** One row. `id` keys it, for React and for cuts. */
export interface ItemListRow {
  id: string;
  label: ReactNode;
  /** Fixed-size decoration before the label — a color swatch. Not a control:
   *  those go in `trailing`. */
  leading?: ReactNode;
  /** Buttons and toggles after the label — visibility, lock. They keep their
   *  own clicks and keys, and turn the list into a grid. A control that edits
   *  with the arrow keys does not belong here. */
  trailing?: ReactNode;
  /** The row the list considers current. With `selectionMode` set this is also
   *  `aria-selected`. */
  selected?: boolean;
  /** Present but not in effect — history's redo entries. */
  muted?: boolean;
  /** Part of a drag in progress — `useReorderDragList`'s `state.draggedIds`. */
  dragging?: boolean;
  /** Consumer classes for states this component has no opinion about. */
  className?: string;
  /** Handlers and data attributes for this row's element. `data-*` is
   *  spelled out because `HTMLAttributes` does not admit it. A handler here
   *  runs before the list's own, and `preventDefault()` in it keeps the list out. */
  rowProps?: HTMLAttributes<HTMLDivElement> & Record<`data-${string}`, unknown>;
}

/**
 * Props for {@link ItemList}. Disabled, by `disabled` or a scope, rows only take focus: nothing activates, extends,
 * moves, or starts a drag, and with no reason anywhere the list leaves the tab order. Read-only, rows still activate
 * and extend, since a list's activation chooses a row; nothing moves by key, and a row's `rowProps.onPointerDown`,
 * where a drag starts, is not called. Either way the rows' `trailing` controls are held with it.
 */
export interface ItemListProps extends HoldProps, ItemListCutProps {
  rows: readonly ItemListRow[];
  /** Shown in place of the rows when there are none. */
  empty?: ReactNode;
  className?: string;
  /**
   * Whether rows are selectable, and how many at once. The list reports
   * `selected` to assistive tech; choosing what is selected stays with
   * `onAction`.
   */
  selectionMode?: 'single' | 'multiple';
  /**
   * A row was clicked, or Enter/Space was pressed on it, with the modifiers
   * held. Clicks and keys on a row's `trailing` controls do not reach this.
   */
  onAction?(id: string, index: number, mods: EventModifiers): void;
  /**
   * Alt+Up (`-1`) or Alt+Down (`1`) on a row: move it. Focus stays on the
   * row wherever it lands. `useReorderDragList`'s `nudge` fits as-is.
   */
  onNudge?(id: string, index: number, delta: -1 | 1): void;
  /**
   * With `selectionMode="multiple"`: Shift+Up/Down or Shift+Home/End moved focus,
   * and `ids` is every row from `anchor` to the newly focused one, in list
   * order; `anchor` is the row the range is held from, at one end of `ids`. The
   * list has one anchor, whichever input extends the range: the row last focused
   * or activated other than by a range move, so a plain or toggle click and a
   * plain arrow move re-anchor. A press or Enter/Space with Shift held is a range
   * move: it keeps the anchor, and anchors on its own row only if there is none,
   * so a Shift+click and the Shift+Arrow after it range from the same row. What
   * the range does to the selection stays with the consumer, as with `onAction`;
   * one whose Shift+click ranges from a selection's last id puts `anchor` last.
   * Without it, Shift+Arrow only moves focus.
   */
  onSelectRange?(ids: string[], anchor: string): void;
  /**
   * Where a drop would land, as an insertion index: `0` is above the first
   * row, `rows.length` below the last. The list draws the seam itself, from
   * the rows' own boxes, so it follows whatever height the density gives
   * them. `useReorderDragList`'s `state.targetIndex` goes here as-is.
   */
  dropIndex?: number | null;
  /** Rendered inside the container ahead of the rows. */
  overlay?: ReactNode;
  /** Spread onto the container: pointer handlers for a drag, `aria-label`. */
  containerProps?: HTMLAttributes<HTMLDivElement>;
  /** Rows to draw again under the pointer during a drag — `useReorderDragList`'s `state.ghost`. */
  ghost?: ReorderGhost | null;
}

/**
 * The row chrome behind a sidebar list — anything that is a flat column of
 * selectable rows in a panel.
 *
 * It owns the container, the row box, the empty state, the list's semantics,
 * and its keyboard; what a row *means* stays with the consumer, through
 * `className` and `rowProps`.
 *
 * **Semantics.** The role follows what the list can do:
 * - nothing to select, activate, or reorder → `list` / `listitem`, and no row is focusable;
 * - `selectionMode` with no row controls, cuts, or group heads → `listbox` / `option`, `aria-selected`;
 * - any row with `trailing` controls, `selectionMode` with cuts or group heads, or `onAction` or
 *   `onNudge` or `onCutsChange` without `selectionMode` → `grid` / `row`, with the leading content and label in one
 *   `gridcell` and the controls in a second. Editable cuts count because
 *   Mod+Enter on a row cuts above it, so a row needs a keyboard target. An option may not contain interactive content,
 *   so a list whose rows host toggles cannot be a listbox. A cut or a group's head is a `row` of its own there, and a
 *   `listitem` in a `list`.
 *
 * **Keyboard.** One row is in the tab order: the one last focused, else the
 * first selected, else the first. Up/Down and Home/End move between rows,
 * Enter/Space activate, carrying modifiers so Shift+Space is Shift+click, and
 * Alt+Up/Down call `onNudge`. In a multi-select list with `onSelectRange`,
 * Shift+Up/Down and Shift+Home/End move focus and report the rows from the
 * anchor to it. In a grid, Right steps from the row into its controls, Left
 * and Escape step back; the controls leave the tab order.
 */
export const ItemList = forwardRef(function ItemList(
  {
    rows, empty, className, selectionMode, dropIndex, overlay,
    containerProps, ghost, cuts, renderGroup, cutLabel, cutBusy, minGroup, axis = 'y', ...own
  }: ItemListProps,
  ref: Ref<HTMLDivElement>,
) {
  const hasTrailing = rows.some((r) => isDrawn(r.trailing));
  const activatable = own.onAction !== undefined || own.onNudge !== undefined || own.onCutsChange !== undefined;
  const split = own.onCutsChange !== undefined || Boolean(cuts?.length) || renderGroup !== undefined;
  const mode = listMode({ selectionMode, activatable, controls: hasTrailing, split });
  const interactive = mode !== 'list';
  const hold = useControlHold(own, { readonlyRole: mode === 'grid' });
  const { onAction, onNudge, onSelectRange, onCutsChange } = hold.callbacks(own, { looks: ['onAction', 'onSelectRange'] });
  const looks = !hold.disabled;

  const [container, setContainer] = useState<HTMLDivElement | null>(null);
  const root = useRef<HTMLDivElement | null>(null);
  const setRefs = useCallback(
    (el: HTMLDivElement | null) => {
      root.current = el;
      setContainer(el);
      return relayRef(ref, el, () => { root.current = null; setContainer(null); });
    },
    [ref],
  );

  const input = useRowInput({
    rows, mode, looks, moves: !hold.refuses,
    ranges: selectionMode === 'multiple' && onSelectRange !== undefined && looks,
    axis, onAction, onNudge, onSelectRange,
    onCutAbove: onCutsChange && !hold.refuses ? (id) => listCuts.cutAbove?.(id) : undefined,
  });

  const listCuts = useListCuts({
    ids: rows.map((r) => r.id), cuts, onCutsChange, renderGroup, cutLabel, cutBusy, minGroup, axis,
    rootRef: root, movable: !hold.refuses, reachable: hold.access.reachable, held: rowHold(hold),
    grid: mode === 'grid',
    rowEl: (id) => input.nav.els.current.get(id), focusRow: (id) => input.nav.focus(id),
  });

  useUntabbedControls(mode === 'grid', root, TRAILING_CELL);

  const cls = [s.list, className, containerProps?.className].filter(Boolean).join(' ');
  const isEmpty = rows.length === 0;
  const trailingColumn = mode === 'grid' && hasTrailing;
  const roles = LIST_ROLES[mode];
  return hold.wrap(hold.scope(
    <div
      {...containerProps}
      className={cls}
      ref={setRefs}
      role={isEmpty ? 'group' : roles.container}
      aria-disabled={isEmpty || interactive ? hold.focus['aria-disabled'] : undefined}
      aria-describedby={describedBy(containerProps?.['aria-describedby'], hold.focus['aria-describedby'])}
      aria-multiselectable={!isEmpty && selectionMode === 'multiple' && mode !== 'list' ? true : undefined}
      aria-readonly={isEmpty ? undefined : hold.focus['aria-readonly']}
      aria-orientation={!isEmpty && mode === 'listbox' && axis === 'x' ? 'horizontal' : undefined}
      data-held={hold.held}
      data-axis={axis}
    >
      {overlay !== undefined && <div className={s.overlay} {...{ [REORDER_SKIP]: '' }}>{overlay}</div>}
      {isEmpty ? <div className={s.empty}>{empty ?? '—'}</div> : listCuts.dragger}
      {!isEmpty && ghost && container ? (
        <DragGhost at={ghost} from={container}><GhostRows rows={rows} ids={ghost.ids} /></DragGhost>
      ) : null}
      {!isEmpty && [...rows.flatMap((row, i) => {
        const tabIndex = interactive ? (row.id === input.tabStop && hold.access.reachable ? 0 : -1) : undefined;
        return [...listCuts.before(i), (
          <div
            key={`row:${row.id}`}
            {...heldRowProps(row, hold)}
            className={[
              s.row,
              row.selected && s.selected,
              row.muted && s.muted,
              row.className,
              row.rowProps?.className,
            ].filter(Boolean).join(' ')}
            role={roles.row}
            aria-selected={selectionMode && mode !== 'list' ? !!row.selected : undefined}
            ref={(el) => {
              input.rowRef(row.id)(el);
              if (mode === 'listbox') input.targetRef(row.id)(el);
            }}
            tabIndex={mode === 'listbox' ? tabIndex : ownTabIndex(row, hold)}
            onKeyDown={interactive ? input.onKeyDown(row, i) : row.rowProps?.onKeyDown}
            onClick={interactive ? input.onClick(row, i) : row.rowProps?.onClick}
            onFocus={interactive ? input.onFocus(row) : row.rowProps?.onFocus}
            onPointerDownCapture={interactive ? input.onPointerDownCapture(row) : row.rowProps?.onPointerDownCapture}
            data-drop={dropSide(dropIndex, i, rows.length)}
            data-dragging={row.dragging ? 'true' : undefined}
            {...(interactive ? rowHold(hold, row.rowProps) : {})}
          >
            {mode === 'grid'
              ? <GridCells row={row} tabIndex={tabIndex} trailing={trailingColumn} cellRef={input.targetRef(row.id)} />
              : <RowContent row={row} />}
          </div>
        )];
      }), ...listCuts.before(rows.length)]}
    </div>,
  ));
});

/** Whether React draws anything for `node`: not for `null`, `undefined`, or a boolean, as `cond && <Button />` gives. */
export function isDrawn(node: ReactNode): boolean {
  return node != null && typeof node !== 'boolean';
}

/** A row's leading decoration and label. */
function RowContent({ row }: { row: ItemListRow }) {
  return (
    <>
      {row.leading}
      <span className={s.label}>{row.label}</span>
    </>
  );
}

/** A grid row's cells: the label cell, which takes the row's focus, and its controls. */
function GridCells({ row, tabIndex, trailing, cellRef }: {
  row: ItemListRow; tabIndex: number | undefined; trailing: boolean; cellRef(el: HTMLElement | null): void;
}) {
  return (
    <>
      <div role="gridcell" className={s.cell} ref={cellRef} tabIndex={tabIndex}>
        <RowContent row={row} />
      </div>
      {trailing && <div role="gridcell" className={s.trailing}>{row.trailing}</div>}
    </>
  );
}

/** A row's own props, less the press a drag starts from while the list is held. */
function heldRowProps(row: ItemListRow, hold: ControlHold): ItemListRow['rowProps'] {
  if (!hold.refuses || !row.rowProps?.onPointerDown) return row.rowProps;
  const { onPointerDown: _, ...rest } = row.rowProps;
  return rest;
}

/** The tab index a row's own props give it, out of the tab order while the list is held with no reason. */
function ownTabIndex(row: ItemListRow, hold: ControlHold): number | undefined {
  const own = row.rowProps?.tabIndex;
  return own !== undefined && hold.unreachable ? -1 : own;
}

/** What each row carries of the list's hold: `aria-disabled` and the reason, which a row takes and an option too, the
 *  reason beside the description the row's own props give it. A row its own props disable stays disabled. */
function rowHold(hold: ControlHold, own?: ItemListRow['rowProps']) {
  const disabled = own?.['aria-disabled'];
  return {
    'aria-disabled': hold.focus['aria-disabled'] ?? (disabled === true || disabled === 'true' || undefined),
    'aria-describedby': describedBy(own?.['aria-describedby'], hold.focus['aria-describedby']),
  };
}

/** The dragged rows as the ghost draws them: leading and label, no controls. */
function GhostRows({ rows, ids }: { rows: readonly ItemListRow[]; ids: readonly string[] }) {
  return rows
    .filter((row) => ids.includes(row.id))
    .map((row) => (
      <div key={row.id} className={[s.row, row.selected && s.selected].filter(Boolean).join(' ')}>
        {row.leading}
        <span className={s.label}>{row.label}</span>
      </div>
    ));
}
