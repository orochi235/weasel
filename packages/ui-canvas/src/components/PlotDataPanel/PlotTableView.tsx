import type { PlotData, PlotScope, PlotTable, PlotValue } from '@weasel-js/plot';
import type { ReactElement } from 'react';
import { Button, CLOSE_BUTTON_PROPS } from '@weasel-js/ui/components/Button';
import { DataGrid, type DataGridColumn } from '@weasel-js/ui/components/DataGrid';
import { PropertyControl } from '@weasel-js/ui/components/Properties';
import s from './PlotDataPanel.module.css';
import { valueControl } from './valueControl';
import { insertedAt, movedTo, removedAt, useRowIds } from './rowIds';

/** Props for {@link PlotTableView}. */
export interface PlotTableViewProps {
  data: PlotData;
  table: PlotTable;
  scope: PlotScope;
  /** Proposes `next` as the chart's data, an edit named `label`. */
  edit: (next: (data: PlotData) => PlotData, label: string) => void;
}

interface Row { id: string; index: number }

/** One table of a plot schema as a grid of controls: a row per item, which can be added, removed, dragged into
 *  another order, and opened onto the tables it holds. */
export function PlotTableView({ data, table, scope, edit }: PlotTableViewProps): ReactElement {
  const count = table.count(data, scope);
  const { ids, track } = useRowIds(data, count);
  const rows: Row[] = ids.map((id, index) => ({ id, index }));
  const rowName = (r: number) => table.rowLabel?.(data, scope, r) || `${table.item} ${r + 1}`;
  const columns: DataGridColumn<Row>[] = table.columns(data, scope).map((column) => ({
    id: column.key,
    header: column.label,
    sortable: false,
    numeric: column.type.kind === 'number',
    render: ({ index }) => {
      if (column.applies?.(data, scope, index) === false) return null;
      const spec = { ...column, value: column.get(data, scope, index) };
      const set = (value: PlotValue) => {
        const change = (d: PlotData) => column.set(d, scope, index, value);
        // A set that takes the row into another table is this table's removal of it, so the rows after keep their ids.
        edit(column.takesRowOut ? track(change, removedAt(index)) : change, `Edit ${column.label.toLowerCase()}`);
      };
      return <PropertyControl {...valueControl(spec, `${column.label} of ${rowName(index)}`, set)} className={s.cell} />;
    },
  }));
  const { insert, remove } = table;
  if (insert || remove) {
    columns.push({
      id: '__row', header: '', sortable: false,
      render: ({ index }) => (
        <span className={s.rowActions}>
          {insert && (
            <Button
              size="sm" variant="ghost" aria-label={`Insert ${table.item} after ${rowName(index)}`}
              onClick={() => edit(track((d) => insert(d, scope, index + 1), insertedAt(index + 1)), `Add ${table.item}`)}
            >
              +
            </Button>
          )}
          {remove && (
            <Button {...CLOSE_BUTTON_PROPS} aria-label={`Remove ${rowName(index)}`} onClick={() => edit(track((d) => remove(d, scope, index), removedAt(index)), `Remove ${table.item}`)} />
          )}
        </span>
      ),
    });
  }
  const move = table.move;
  const children = table.children;
  return (
    <div className={s.table}>
      {scope.length > 0 && <div className={s.heading}>{table.label}</div>}
      <DataGrid<Row>
        rows={rows}
        columns={columns}
        rowLabel={(r) => rowName(r.index)}
        empty={`No ${table.label.toLowerCase()}`}
        onReorder={move && ((moved, target) => {
          const from = rows.findIndex((r) => r.id === moved[0]);
          const to = target > from ? target - 1 : target;
          if (from >= 0 && to !== from) edit(track((d) => move(d, scope, from, to), movedTo(from, to)), `Reorder ${table.label.toLowerCase()}`);
        })}
        renderDetail={children && (({ index }) => (
          <div className={s.nested}>
            {children.map((child) => (
              <PlotTableView key={child.key} data={data} table={child} scope={[...scope, index]} edit={edit} />
            ))}
          </div>
        ))}
      />
      {insert && (
        <Button size="sm" variant="ghost" className={s.add} onClick={() => edit(track((d) => insert(d, scope, table.count(d, scope)), insertedAt(count)), `Add ${table.item}`)}>
          {`Add ${table.item}`}
        </Button>
      )}
    </div>
  );
}
