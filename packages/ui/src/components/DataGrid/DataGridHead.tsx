import { Caret } from '../Caret';
import type { ControlHold } from '../Disabled/controlHold';
import type { DataGridColumn } from './DataGrid';
import type { SortState } from './rowSort';
import s from './DataGrid.module.css';

interface DataGridHeadProps<Row> {
  columns: readonly DataGridColumn<Row>[];
  sort: SortState;
  onSort: (columnId: string) => void;
  dragEnabled: boolean;
  detailEnabled: boolean;
  hold: ControlHold;
}

/** A data grid's header row: a sort button over each sortable column. The sorted column's caret hangs in the gutter beside its label,
 *  out of flow, so sorting moves no label and widens no column. */
export function DataGridHead<Row>({ columns, sort, onSort, dragEnabled, detailEnabled, hold }: DataGridHeadProps<Row>) {
  return (
    <thead>
      <tr>
        {dragEnabled && <th className={s.handleCol}><span className={s.colName}>Reorder</span></th>}
        {detailEnabled && <th className={s.detailCol}><span className={s.colName}>Details</span></th>}
        {columns.map((col) => {
          const sortable = col.sortable !== false;
          const active = sort?.columnId === col.id;
          const label = (
            <span className={s.headLabel}>
              {col.header}
              {active && <span className={s.sortMark} data-sort-mark={sort.direction}><Caret /></span>}
            </span>
          );
          return (
            <th
              key={col.id}
              className={[col.className, col.numeric && s.numeric, active && s.sortActive].filter(Boolean).join(' ') || undefined}
              aria-sort={active ? (sort.direction === 'asc' ? 'ascending' : 'descending') : sortable ? 'none' : undefined}
            >
              {sortable ? (
                <button type="button" className={s.sortButton} {...hold.button(false)} onClick={() => onSort(col.id)}>
                  {label}
                </button>
              ) : label}
            </th>
          );
        })}
      </tr>
    </thead>
  );
}
