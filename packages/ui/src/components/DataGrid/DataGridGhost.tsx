import { useMemo } from 'react';
import type { ReorderGhost } from '../../useReorderDragList';
import { DragGhost } from '../DragGhost';
import type { DataGridColumn } from './DataGrid';
import { cellOf } from './DataGridRow';
import s from './DataGrid.module.css';

interface DataGridGhostProps<Row> {
  ghost: ReorderGhost;
  /** The grid's body, which the ghost's columns are measured against. */
  from: HTMLTableSectionElement;
  rows: readonly Row[];
  columns: readonly DataGridColumn<Row>[];
}

/** The dragged rows drawn again under the pointer, their columns as wide as the grid's, leading columns left blank. */
export function DataGridGhost<Row extends { id: string }>({ ghost, from, rows, columns }: DataGridGhostProps<Row>) {
  const widths = useMemo(
    () => Array.from(from.closest('table')?.tHead?.rows[0]?.cells ?? [], (c) => c.offsetWidth),
    [from],
  );
  const leading = Math.max(0, widths.length - columns.length);
  return (
    <DragGhost at={ghost} from={from}>
      <table className={`${s.table} ${s.ghostTable}`}>
        <colgroup>
          {/* Each width is measured off the live grid, known only at runtime. */}
          {widths.map((w, i) => <col key={i} style={{ width: w }} />)}
        </colgroup>
        <tbody>
          {rows.filter((row) => ghost.ids.includes(row.id)).map((row) => (
            <tr key={row.id}>
              {Array.from({ length: leading }, (_, i) => <td key={i} />)}
              {columns.map((col) => (
                <td key={col.id} className={[col.className, col.numeric && s.numeric].filter(Boolean).join(' ') || undefined}>
                  {cellOf(col, row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </DragGhost>
  );
}
