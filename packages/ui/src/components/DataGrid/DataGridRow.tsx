import { type KeyboardEvent, type MouseEvent, type ReactNode } from 'react';
import { CONTROL_SELECTOR } from '@weasel-js/gestures';
import type { ReorderDragHandlers } from '../../useReorderDragList';
import { Disclosure } from '../Disclosure';
import type { ControlHold } from '../Disabled/controlHold';
import { ReorderHandle, type ReorderHandleProps } from '../ReorderHandle/ReorderHandle';
import type { DataGridColumn } from './DataGrid';
import { valueOf } from './rowSort';
import s from './DataGrid.module.css';

// A label clicks its control, and the row's docs promise anything focusable its own clicks.
const INTERACTIVE = `${CONTROL_SELECTOR}, label, [tabindex]`;

/** Did this event start on a control inside the row rather than on the row itself? One from outside the row's DOM
 *  reached it through a portal a cell opened, such as a popover's button, and is that content's own. */
function fromControl(e: MouseEvent | KeyboardEvent): boolean {
  const target = e.target as Element | null;
  if (!target || !e.currentTarget.contains(target)) return true;
  const hit = target.closest?.(INTERACTIVE);
  return !!hit && hit !== e.currentTarget && e.currentTarget.contains(hit);
}

/** What `col` draws in `row`'s cell: its `render`, else the row's value as text. */
export function cellOf<Row>(col: DataGridColumn<Row>, row: Row): ReactNode {
  return col.render ? col.render(row) : String(valueOf(col)(row) ?? '');
}

/** A row's place in the disclosure column, on a grid that has one. */
export interface RowDetail<Row> {
  /** Whether the row offers the disclosure; unset, it does when `render` draws something for it. */
  expandable: boolean | undefined;
  expanded: boolean;
  /** The detail row's id, which the disclosure controls. */
  id: string;
  render: (row: Row) => ReactNode;
  onToggle: () => void;
}

interface DataGridRowProps<Row> {
  row: Row;
  index: number;
  /** Where the drop line of a drag under way meets this row, worked out by the grid, which knows its groups. */
  drop?: 'before' | 'after';
  columns: readonly DataGridColumn<Row>[];
  /** Every column the table draws, the leading ones included, which a full-width row spans. */
  colCount: number;
  hold: ControlHold;
  /** Present when rows reorder by drag. */
  drag?: ReorderDragHandlers;
  /** Set while the drag handle refuses moves, the grid's one answer for its handles and its drag: why, or `''` for a
   *  hold with no reason. */
  dragRefused?: string;
  rowLabel?: (row: Row) => string;
  rowClassName?: (row: Row) => string | undefined;
  /** The grid has an `onRowClick`, so every row takes focus and activates; the callback itself is absent while held. */
  clickable: boolean;
  /** Pressing a row that offers the disclosure toggles it. */
  pressExpands: boolean;
  onRowClick?: (row: Row) => void;
  detail?: RowDetail<Row>;
}

/** One data row of a grid, with its drag handle and disclosure cells where the grid has them, and the detail row under it while expanded. */
export function DataGridRow<Row extends { id: string }>(props: DataGridRowProps<Row>) {
  const { row, index: i, columns, colCount, hold, drag, onRowClick, detail } = props;
  const isDragging = drag?.state.draggedIds?.includes(row.id) ?? false;
  const side = drag ? props.drop : undefined;
  const content = detail && (detail.expandable === undefined || (detail.expandable && detail.expanded)) ? detail.render(row) : null;
  // What React draws as nothing, so `cond && <X/>` opens no empty row.
  const draws = content != null && typeof content !== 'boolean' && content !== '';
  const expandable = detail?.expandable ?? draws;
  // Open is what the row reports, and only a detail row that is there makes it so: an expanded row whose detail draws
  // nothing says "Show details", as a press then still toggles it.
  const hasDetail = expandable && !!detail?.expanded && draws;
  const pressToggles = props.pressExpands && expandable;
  const activates = props.clickable || pressToggles;
  // A row is no treegrid row, so `aria-expanded` is not its to carry: a row a press toggles is described by its
  // disclosure instead, whose name says which way the press goes.
  const toggleId = detail && `${detail.id}-toggle`;
  const focusAttrs = activates ? hold.focus : {};
  const describedBy = [focusAttrs['aria-describedby'], pressToggles ? toggleId : undefined].filter(Boolean).join(' ') || undefined;
  const press = hold.disabled || !activates ? undefined : () => {
    if (pressToggles) detail?.onToggle();
    onRowClick?.(row);
  };
  // A row lands after its own detail row, so a drop past the last row is drawn under that.
  const dropAfter = side === 'after' && s.dropAfter;
  const rowCls = [
    activates && s.clickable,
    isDragging && s.dragging,
    side === 'before' && s.dropBefore,
    !hasDetail && dropAfter,
    props.rowClassName?.(row),
  ].filter(Boolean).join(' ');
  return (
    <>
      <tr
        className={rowCls || undefined}
        data-expanded={hasDetail || undefined}
        tabIndex={activates ? (hold.access.reachable ? 0 : -1) : undefined}
        {...focusAttrs}
        aria-describedby={describedBy}
        onClick={press ? (e) => { if (!e.defaultPrevented && !fromControl(e)) press(); } : undefined}
        onKeyDown={press ? (e) => {
          if (e.defaultPrevented || e.target !== e.currentTarget || (e.key !== 'Enter' && e.key !== ' ')) return;
          e.preventDefault();
          if (!e.repeat) press();
        } : undefined}
      >
        {drag && (
          <HandleCell
            label={props.rowLabel?.(row) ?? `row ${i + 1}`}
            onPointerDown={drag.rowProps(row.id, i).onPointerDown}
            onNudge={(delta) => drag.nudge(row.id, i, delta)}
            disabled={props.dragRefused !== undefined}
            disabledReason={props.dragRefused || undefined}
          />
        )}
        {detail && (
          <td className={s.detailCell}>
            {expandable && (
              <Disclosure
                id={toggleId}
                open={hasDetail}
                disabled={hold.disabled}
                onOpenChange={detail.onToggle}
                label={hasDetail ? 'Hide details' : 'Show details'}
                aria-controls={hasDetail ? detail.id : undefined}
              />
            )}
          </td>
        )}
        {columns.map((col) => (
          <td key={col.id} className={[col.className, col.numeric && s.numeric].filter(Boolean).join(' ') || undefined}>
            {cellOf(col, row)}
          </td>
        ))}
      </tr>
      {hasDetail && (
        <tr id={detail!.id} className={[s.detailRow, isDragging && s.dragging, dropAfter].filter(Boolean).join(' ')} data-detail-of={row.id}>
          <td colSpan={colCount}>{content}</td>
        </tr>
      )}
    </>
  );
}

/** A row's leading cell, holding its drag handle. */
function HandleCell(props: Pick<ReorderHandleProps, 'label' | 'onPointerDown' | 'onNudge' | 'disabled' | 'disabledReason'>) {
  return (
    <td className={s.handleCell}>
      <ReorderHandle className={s.handle} {...props} />
    </td>
  );
}
