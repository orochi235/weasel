import type { PrefGroup, PrefSection } from '@weasel-js/prefs';
import type { PrefFieldChoice } from '@weasel-js/ui/components/Prefs';
import { PropertyHelp } from '@weasel-js/ui/components/Properties';
import type { ReactElement } from 'react';
import { schemaEditorAt } from '../config/drawsOwn';
import { configValueAt } from '../config/path';
import type { ResolvedConfig } from '../config/types';
import { isRowEnabled } from '../config/visible';
import type { ControlMatrixColumn, ControlMatrixRow } from './ControlMatrix';
import { FieldChoicesContext } from './fieldChoices';
import { siblingsAt } from './fields';
import { columnNameOf } from './MatrixHeads';
import { MatrixSlot } from './MatrixSlot';
import { drawsOwnCell, type MatrixTarget } from './matrixTarget';

/** A row as drawn: its cells, one per column, and what its label says. */
export interface RowSpec {
  row: ControlMatrixRow;
  cells: (MatrixTarget | undefined)[];
  label: string;
  about: string | undefined;
}

/** The rows a matrix draws: a setting no column shows has no row; one no column has keeps its row of dashes. */
export function rowSpecsOf(
  rows: readonly ControlMatrixRow[],
  columns: readonly ControlMatrixColumn[],
  cellAt: (path: string) => MatrixTarget | undefined,
  visible: (path: string) => boolean,
): RowSpec[] {
  return rows
    .map((row) => {
      const cells = columns.map((column) => cellAt(`${column.key}.${row.key}`));
      const named = cells.find((cell) => cell !== undefined)?.leaf;
      return {
        row,
        cells,
        label: row.label ?? named?.name ?? row.key,
        about: named?.description,
      };
    })
    .filter(
      ({ row, cells }) =>
        cells.every((cell) => cell === undefined) ||
        cells.some((cell, i) => cell !== undefined && visible(`${columns[i]?.key}.${row.key}`)),
    );
}

/** What every row of one matrix reads: the schema and values, and how inheritance is drawn. */
export interface MatrixRowScope {
  locale: string;
  columns: readonly ControlMatrixColumn[];
  schema: ResolvedConfig;
  over: PrefGroup | PrefSection | undefined;
  config: Record<string, unknown>;
  auto: ReadonlySet<string>;
  inherit: boolean;
  setConfig: (path: string, value: unknown) => void;
  visible: (path: string) => boolean;
  hintFor: (column: ControlMatrixColumn) => string;
  /** The fields a `field` leaf in `cell` may name: the schema's its leaf lives in. */
  fieldsOf: (cell: MatrixTarget) => readonly PrefFieldChoice[];
  /** A cell was pressed: open its editor, hung off `el`. */
  onOpen: (el: HTMLElement, at: OpenAt) => void;
}

/** Which cell is open: its column's key and its row's, the rest read from the props each render. */
export interface OpenAt {
  column: string;
  row: string;
}

/** Whether column `index` is the fallback the others inherit from: the first, while the matrix inherits. The open
 *  cell's editor reads it from here too, so the two cannot disagree. */
export function fallbackAt(inherit: boolean, index: number): boolean {
  return inherit && index === 0;
}

/** One setting across every column: its label, then a slot per column. */
export function MatrixRow({ spec, scope }: { spec: RowSpec; scope: MatrixRowScope }) {
  const { row, cells, label, about } = spec;
  const { columns, schema, over, config, auto, inherit } = scope;
  return (
    <tr>
      <RowLabel label={label} about={about} />
      {columns.map((column, i) => {
        const path = `${column.key}.${row.key}`;
        const cell = cells[i];
        const first = fallbackAt(inherit, i);
        const inherited = inherit && !first && cell?.own === true && auto.has(path);
        return (
          <FieldChoicesContext.Provider key={column.key} value={cell ? scope.fieldsOf(cell) : []}>
            <MatrixSlot
              locale={scope.locale}
              cell={cell}
              shown={scope.visible(path)}
              value={cell && configValueAt(config, cell.at)}
              name={`${columnNameOf(column)} ${label}`}
              absent={`${columnNameOf(column)} has no ${label}`}
              inherited={inherited}
              hint={inherited ? scope.hintFor(column) : undefined}
              canUnpin={inherit && !first && !inherited}
              summary={
                row.summary ??
                (cell && schemaEditorAt(schema.dialogs, cell.at, cell.external)?.summary)
              }
              siblings={cell && siblingsAt(config, cell.at)}
              custom={cell !== undefined && drawsOwnCell(schema, path, cell)}
              disabled={!isRowEnabled(schema, path, config, over)}
              setConfig={scope.setConfig}
              onOpen={(el) => {
                if (cell) scope.onOpen(el, { column: column.key, row: row.key });
              }}
            />
          </FieldChoicesContext.Provider>
        );
      })}
    </tr>
  );
}

/** A row's name, its `about` shown in a tooltip when the name is hovered or the row's first control has focus. */
function RowLabel({ label, about }: { label: string; about: string | undefined }): ReactElement {
  const text = <span className="lk-control-matrix__label-text">{label}</span>;
  return (
    <th scope="row" className="lk-control-matrix__label">
      <span className="lk-control-matrix__label-line">
        {about ? (
          <PropertyHelp label={label} description={about} within="tr">
            {text}
          </PropertyHelp>
        ) : (
          text
        )}
      </span>
    </th>
  );
}
