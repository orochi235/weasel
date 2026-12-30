import { useFieldLocale } from '../../useFieldLocale';
/**
 * Lightweight sortable data grid for inspector tables. Intentionally narrow.
 * Not: virtual scrolling, column resizing, multi-column sort, filtering,
 * inline editing.
 */
import { useCallback, useId, useMemo, useState } from 'react';
import type { ReactNode, RefCallback } from 'react';
import { useReorderDragList } from '../../useReorderDragList';
import { rowElements } from '../../reorderRows';
import type { HoldProps } from '../Disabled';
import { useControlHold } from '../Disabled/controlHold';
import { idTokenFor } from '../../idTokenFor';
import { dropSide } from '@weasel-js/ui-input';
import { gapInRows, groupedRows, nextSort, sortedRows, sortIn, type SortState } from './rowSort';
import { DataGridHead } from './DataGridHead';
import { DataGridGhost } from './DataGridGhost';
import { DataGridRow } from './DataGridRow';
import s from './DataGrid.module.css';

/**
 * One column of a {@link DataGrid}. `id` doubles as the default property name
 * read off each row when no `accessor` is given.
 */
export interface DataGridColumn<Row> {
  id: string;
  header: ReactNode;
  /** Pull a sortable value from the row. Defaults to the row's property named `id`, its own or one its class defines. */
  accessor?: (row: Row) => string | number | null | undefined;
  /** Render the cell. Defaults to `String(accessor(row) ?? '')`. */
  render?: (row: Row) => ReactNode;
  /** Default true. Set false to suppress the sort affordance on this column; a sort on it, `defaultSort`'s or the
   *  user's, then sorts nothing. */
  sortable?: boolean;
  /** A class on every cell of this column, its header included, so a width or an alignment holds for the whole
   *  column; a rule meant for body cells alone selects `td`. */
  className?: string;
  /** A column of figures: equal-width digits, aligned to the end so the column
   *  reads down. Header included, so its label sits over the numbers. */
  numeric?: boolean;
}

/**
 * Props for {@link DataGrid}. Disabled, by `disabled` or a scope, nothing sorts, expands, activates, or moves, and with
 * no reason anywhere the rows leave the tab order. Read-only, rows still sort, expand, and activate, since those only
 * look; nothing moves. Either way the controls in its cells are held with it.
 */
export interface DataGridProps<Row extends { id: string }> extends HoldProps {
  rows: readonly Row[];
  columns: readonly DataGridColumn<Row>[];
  /** Initial sort. Omit for unsorted (rows render in input order). */
  defaultSort?: { columnId: string; direction: 'asc' | 'desc' };
  /** Enable drag handles in a leading column. Receives the reorder spec
   *  (the existing `useReorderDragList` semantics — see weasel-ui), its indices into `rows`. While a column
   *  sorts the rows, the handles refuse moves and say to clear the sort. Under `groupOf` a row moves only within its
   *  own group, where `groupOf` would draw it anyway; a drop at a group's end lands one past that group's last row in
   *  `rows`. Where groups interleave in `rows`, moving a group's first row can change which group is drawn first,
   *  since groups come in the order their first rows do. */
  onReorder?: (ids: string[], targetIndex: number) => void;
  /** What a row is called, for its drag handle's accessible name ("Drag to
   *  reorder <label>"). Without it a handle is named for the row's position. */
  rowLabel?: (row: Row) => string;
  /** Empty-state row text. Default `'—'`. */
  empty?: ReactNode;
  className?: string;
  /** Extra class on a row's `<tr>`, for row-level state such as a verdict. */
  rowClassName?: (row: Row) => string | undefined;
  /**
   * Activate a row. Makes each row focusable: a click anywhere in it, or
   * Enter/Space while it has focus, calls this. Clicks and keys landing on a
   * control inside a cell (a native control, an element with a widget role such
   * as `switch` or `checkbox`, or one with a `tabindex`) are left to that control, and so is one whose default a
   * cell's own handler prevented: `preventDefault()` claims the press, for this and for `pressExpands` alike.
   */
  onRowClick?: (row: Row) => void;
  /**
   * Content for a full-width detail row under `row`, shown while the row is
   * expanded. Setting it adds a leading disclosure column. Return `null`,
   * `undefined`, a boolean, an empty string, or an array or fragment with no content for no detail row.
   */
  renderDetail?: (row: Row) => ReactNode;
  /** Which rows offer the disclosure. Default: every row `renderDetail` draws something for, which then renders
   *  each row's detail to find out; pass this to skip that. */
  rowExpandable?: (row: Row) => boolean;
  /** Whether pressing an expandable row, by a click or Enter/Space, toggles its detail as its disclosure does, leaving
   *  the other rows as they are: two controls over one state agree. A row that is not expandable takes no focus and
   *  leaves its keys to the page, unless `onRowClick` is given too; that is then called after the toggle. Default false. */
  pressExpands?: boolean;
  /** Expanded row ids, controlled. Pair with `onExpandedChange`. */
  expandedIds?: ReadonlySet<string>;
  /** Initially expanded row ids when uncontrolled. */
  defaultExpandedIds?: Iterable<string>;
  /** Called with the next expanded set when a disclosure, or a press under `pressExpands`, toggles a row. */
  onExpandedChange?: (ids: ReadonlySet<string>) => void;
  /** Group the rows: each group, in the order its first row comes in `rows`, under a full-width heading row, and a
   *  sort orders the rows within each group. */
  groupOf?: (row: Row) => string;
  /** A group's heading. Default: its key. */
  groupHeader?: (group: string, rows: readonly Row[]) => ReactNode;
}

const SORTED_REFUSAL = 'Clear the sort to reorder rows';

/** The table's rows as the reorder hook reads them: each `<tbody>` a run of rows, the `<thead>`, headings and detail
 *  rows left out. */
const ROW_ELEMENTS = { groupSelector: 'tbody', rowSelector: 'tr:not([data-detail-of], [data-group])' } as const;

/**
 * Sortable table for inspector-style data. Rows are keyed by `id`. Clicking a
 * sortable header cycles ascending, descending, unsorted; nullish and NaN values sort
 * last regardless of direction. Passing `onReorder` adds a leading drag-handle
 * column, live only while the rows are unsorted, since a sorted row would draw back in its sorted place.
 */
export function DataGrid<Row extends { id: string }>(props: DataGridProps<Row>) {
  const {
    rows, columns, defaultSort, rowLabel, empty = '—', className,
    rowClassName, renderDetail, rowExpandable, expandedIds, defaultExpandedIds, groupOf, groupHeader,
    pressExpands = false,
  } = props;
  const hold = useControlHold(props, { readonlyRole: false });
  const { onReorder, onExpandedChange, ...calls } = hold.callbacks(props, { looks: ['onRowClick', 'onExpandedChange'] });
  // Without it a disabled row leaves its keys to the page.
  const onRowClick = hold.disabled ? undefined : calls.onRowClick;
  const [sort, setSort] = useSort(defaultSort ?? null, columns);
  const [expanded, setExpanded] = useExpanded(expandedIds, defaultExpandedIds, onExpandedChange, rows);
  const detailIdBase = useId();

  const locale = useFieldLocale();
  const { groups, shownRows, reorderItems } = useGridRows(rows, columns, sort, locale, groupOf);

  const cycleSort = (columnId: string) => {
    if (hold.disabled) return;
    setSort(nextSort(sort, columnId));
  };

  // Why a move is refused beyond the hold: a sorted row would draw back in its sorted place.
  const sortRefusal = sort ? SORTED_REFUSAL : undefined;
  // One answer for the handles and the press under way: a hold or a sort arriving mid-drag cancels it for the rest of
  // the press, ghost, drop line and edge scroll included, and lifting it before release does not revive it.
  const reorderRefused = hold.refuses || sortRefusal !== undefined;
  // `label` is unused: the hook only reads id, locked, and group.
  const drag = useReorderDragList({
    // Each group a wall to the others, so a drag, a nudge and an edge scroll all stay where `groupOf` draws the row.
    items: reorderItems,
    selectedIds: [],
    // The hook's gap counts shown rows; the callback's counts `rows`.
    onReorder: (ids, target) => {
      const g = groupHolding(groups, ids[0]);
      if (g) onReorder?.(ids, gapInRows(rows, g, target - g.start));
    },
    reorderRefused,
    ...ROW_ELEMENTS,
  });
  const dragEnabled = !!onReorder;
  // The drop line belongs to the dragged rows' group: a gap at its end is drawn under its last row, not over the next
  // group's first.
  const dropGroup = groupHolding(groups, drag.state.draggedIds?.[0]);
  const dropAt = (g: (typeof groups)[number], j: number) =>
    g === dropGroup && drag.state.targetIndex !== null ? dropSide(drag.state.targetIndex - g.start, j, g.rows.length) : undefined;
  const [table, setTableRef] = useGridDragTable(drag.containerProps.ref);
  const detailEnabled = !!renderDetail;
  const colCount = columns.length + (dragEnabled ? 1 : 0) + (detailEnabled ? 1 : 0);

  const cls = [s.grid, className].filter(Boolean).join(' ');

  return hold.wrap(hold.scope(
    <div className={cls} data-held={hold.held}>
      <table className={s.table} ref={dragEnabled ? setTableRef : undefined}>
        <DataGridHead
          columns={columns} sort={sort} onSort={cycleSort} dragEnabled={dragEnabled} detailEnabled={detailEnabled} hold={hold}
        />
        {shownRows.length === 0 ? (
          <tbody>
            <tr>
              <td colSpan={colCount} className={s.empty}>
                {empty}
              </td>
            </tr>
          </tbody>
        ) : groups.map((g) => (
          // Each group is a row group of its own, keyed by its key, so its rows keep their identity when groups trade
          // places, its heading labels its rows alone, and no row id meets a heading's key.
          <tbody key={g.key ?? ''}>
            {g.key !== null && (
              <tr className={s.groupRow} data-group={g.key}>
                <th colSpan={colCount} scope="rowgroup">{groupHeader ? groupHeader(g.key, g.rows) : g.key}</th>
              </tr>
            )}
            {g.rows.map((row, j) => {
              const i = g.start + j;
              return (
                <DataGridRow
                  key={row.id}
                  row={row}
                  index={i}
                  drop={dropAt(g, j)}
                  columns={columns}
                  colCount={colCount}
                  hold={hold}
                  drag={dragEnabled ? drag : undefined}
                  dragRefused={reorderRefused ? (hold.refuses ? hold.access.reason : sortRefusal) ?? '' : undefined}
                  rowLabel={rowLabel}
                  rowClassName={rowClassName}
                  clickable={!!props.onRowClick}
                  pressExpands={pressExpands}
                  onRowClick={onRowClick}
                  detail={renderDetail && {
                    expandable: rowExpandable?.(row),
                    expanded: expanded.has(row.id),
                    id: `${detailIdBase}-detail-${idTokenFor(row.id)}`,
                    render: renderDetail,
                    onOpenChange: (open) => setExpanded(row.id, open),
                  }}
                />
              );
            })}
          </tbody>
        ))}
      </table>
      {dragEnabled && drag.state.ghost && table && (
        <DataGridGhost
          ghost={drag.state.ghost}
          from={table}
          rows={() => draggedRowsIn(table, shownRows, drag.state.ghost?.ids ?? [])}
          columns={columns}
          colCount={colCount}
        />
      )}
    </div>,
  ));
}

/** The live `<tr>`s of the rows `ids` names, in the order `shown` draws them. */
function draggedRowsIn(table: HTMLTableElement, shown: readonly { id: string }[], ids: readonly string[]): HTMLTableRowElement[] {
  const els = rowElements(table, ROW_ELEMENTS) as HTMLTableRowElement[];
  return shown.flatMap((row, i) => (ids.includes(row.id) && els[i] ? [els[i]] : []));
}

/** The group holding the row `id`. */
function groupHolding<G extends { rows: readonly { id: string }[] }>(groups: readonly G[], id: string | undefined): G | undefined {
  return id === undefined ? undefined : groups.find((g) => g.rows.some((r) => r.id === id));
}

/** The sort in force, and a setter. A sort that was in force and stops being one, its column gone or no longer
 *  sorting, is dropped, so it does not come back with the column; one never yet in force, such as a `defaultSort`
 *  naming a column that has not arrived, waits for it. Tracked by whether the sort was in force, not by `columns`'
 *  identity, which callers often pass inline. */
function useSort<Row>(initial: SortState, columns: readonly DataGridColumn<Row>[]): [SortState, (next: SortState) => void] {
  const [held, setHeld] = useState<SortState>(initial);
  const [wasLive, setWasLive] = useState(false);
  const sort = sortIn(held, columns);
  if ((sort !== null) !== wasLive) {
    setWasLive(sort !== null);
    if (sort === null && held !== null) setHeld(null);
  }
  return [sort, setHeld];
}

function useGridDragTable(dragRef: RefCallback<HTMLElement>) {
  const [table, setTable] = useState<HTMLTableElement | null>(null);
  const ref = useCallback((el: HTMLTableElement | null) => {
    dragRef(el);
    setTable(el);
  }, [dragRef]);
  return [table, ref] as const;
}

function useGridRows<Row extends { id: string }>(
  rows: readonly Row[], columns: readonly DataGridColumn<Row>[], sort: SortState,
  locale: ReturnType<typeof useFieldLocale>, groupOf: DataGridProps<Row>['groupOf'],
) {
  return useMemo(() => {
    const grouped = groupedRows(sortedRows(rows, columns, sort, locale), rows, groupOf);
    const groups: (typeof grouped[number] & { start: number })[] = [];
    for (const group of grouped) {
      const prev = groups.at(-1);
      groups.push({ ...group, start: prev ? prev.start + prev.rows.length : 0 });
    }
    return {
      groups,
      shownRows: groups.flatMap((group) => group.rows),
      reorderItems: groups.flatMap((group) => group.rows.map((row) => ({ id: row.id, label: '', group: group.key ?? undefined }))),
    };
  }, [rows, columns, sort, locale, groupOf]);
}

/** The expanded rows, held here unless `given` is, and a setter that reports changes to the set. A row
 *  that leaves `rows` leaves the set it holds, so an id that comes back starts closed. */
function useExpanded(
  given: ReadonlySet<string> | undefined,
  initial: Iterable<string> | undefined,
  onChange: ((ids: ReadonlySet<string>) => void) | undefined,
  rows: readonly { id: string }[],
): [ReadonlySet<string>, (id: string, open: boolean) => void] {
  const [own, setOwn] = useState<ReadonlySet<string>>(() => new Set(initial));
  const [rowsSeen, setRowsSeen] = useState(rows);
  let held = own;
  if (rows !== rowsSeen) {
    setRowsSeen(rows);
    held = withoutDeparted(own, rowsSeen, rows);
    if (held !== own) setOwn(held);
  }
  const expanded = given ?? held;
  const setExpanded = (id: string, open: boolean) => {
    if (expanded.has(id) === open) return;
    const next = new Set(expanded);
    if (open) next.add(id);
    else next.delete(id);
    if (!given) setOwn(next);
    onChange?.(next);
  };
  return [expanded, setExpanded];
}

/** `ids` without those that were rows in `before` and are not in `after`; an id no row has held yet, such as an
 *  initial one whose row has not arrived, stays. */
function withoutDeparted(ids: ReadonlySet<string>, before: readonly { id: string }[], after: readonly { id: string }[]): ReadonlySet<string> {
  const now = new Set(after.map((r) => r.id));
  const was = new Set(before.map((r) => r.id));
  const kept = [...ids].filter((id) => now.has(id) || !was.has(id));
  return kept.length === ids.size ? ids : new Set(kept);
}
