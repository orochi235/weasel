import type { PlotData, PlotScope, PlotTable, PlotValue } from '@weasel-js/plot';
import type { ReactElement } from 'react';
import { Button, CLOSE_BUTTON_PROPS } from '@weasel-js/ui/components/Button';
import { DataGrid, type DataGridColumn } from '@weasel-js/ui/components/DataGrid';
import { BareRow, PropertyControl } from '@weasel-js/ui/components/Properties';
import s from './PlotDataPanel.module.css';
import { valueControl } from './valueControl';
import { inTable, type PlotEditAt, type PlotEditError } from './editAt';
import { insertedAt, movedTo, removedAt, useRowIds } from './rowIds';

/** Props for {@link PlotTableView}. */
export interface PlotTableViewProps {
  data: PlotData;
  table: PlotTable;
  scope: PlotScope;
  /** The keys of the tables this one sits under, outermost first. Default `[]`, for a top-level table. */
  path?: readonly string[];
  /** Proposes `next` as the chart's data, an edit named `label`, made at `at`. */
  edit: (next: (data: PlotData) => PlotData, label: string, at: PlotEditAt) => void;
  /** An edit's error, shown where it was made: on its cell, or under this table for an insert, removal or move on
   *  its rows. Passed on to the tables nested in this one; an error made elsewhere shows nothing here. */
  error?: PlotEditError | null;
}

interface Row { id: string; index: number }

/** One table of a plot schema as a grid of controls: a row per item, which can be added, removed, dragged into
 *  another order, and opened onto the tables it holds. */
export function PlotTableView({ data, table, scope, path = [], edit, error = null }: PlotTableViewProps): ReactElement {
  const tables = [...path, table.key];
  const here = error !== null && inTable(error.at, tables, scope) ? error : null;
  const rowsAt = (action: 'insert' | 'remove' | 'move'): PlotEditAt => ({ kind: 'rows', tables, scope, action });
  const count = table.count(data, scope);
  const { ids, track } = useRowIds(data, table, scope);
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
        const remove = track(change, removedAt(index));
        const apply = (d: PlotData) => {
          const rule = column.takesRowOut;
          const takesRowOut = typeof rule === 'function' ? rule(d, scope, index, value) : rule;
          return takesRowOut ? remove(d) : change(d);
        };
        edit(apply, `Edit ${column.label.toLowerCase()}`, {
          kind: 'cell', tables, scope, row: index, column: column.key,
        });
      };
      const at = here?.at;
      const wrong = at?.kind === 'cell' && at.row === index && at.column === column.key ? here?.message : undefined;
      return (
        <BareRow error={wrong}>
          <PropertyControl {...valueControl(spec, `${column.label} of ${rowName(index)}`, set)} className={s.cell} />
        </BareRow>
      );
    },
  }));
  const { insert, remove } = table;
  const insertReason = table.insertDisabledReason?.(data, scope);
  if (insert || remove) {
    columns.push({
      id: '__row', header: '', sortable: false,
      render: ({ index }) => (
        <span className={s.rowActions}>
          {insert && (
            <Button
              size="sm" variant="ghost" disabled={insertReason !== undefined} disabledReason={insertReason} aria-label={`Insert ${table.item} after ${rowName(index)}`}
              onClick={() => edit(track((d) => insert(d, scope, index + 1), insertedAt(index + 1)), `Add ${table.item}`, rowsAt('insert'))}
            >
              +
            </Button>
          )}
          {remove && (
            <Button {...CLOSE_BUTTON_PROPS} aria-label={`Remove ${rowName(index)}`} onClick={() => edit(track((d) => remove(d, scope, index), removedAt(index)), `Remove ${table.item}`, rowsAt('remove'))} />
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
          if (from >= 0 && to !== from) edit(track((d) => move(d, scope, from, to), movedTo(from, to)), `Reorder ${table.label.toLowerCase()}`, rowsAt('move'));
        })}
        renderDetail={children && (({ index }) => (
          <div className={s.nested}>
            {children.map((child) => (
              <PlotTableView key={child.key} data={data} table={child} scope={[...scope, index]} path={tables} edit={edit} error={error} />
            ))}
          </div>
        ))}
      />
      {here?.at.kind === 'rows' && <BareRow error={here.message}>{null}</BareRow>}
      {insert && (
        <Button size="sm" variant="ghost" className={s.add} disabled={insertReason !== undefined} disabledReason={insertReason} onClick={() => edit(track((d) => insert(d, scope, table.count(d, scope)), insertedAt(count)), `Add ${table.item}`, rowsAt('insert'))}>
          {`Add ${table.item}`}
        </Button>
      )}
    </div>
  );
}
