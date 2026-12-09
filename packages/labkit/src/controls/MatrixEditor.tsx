import { isBuiltinPref, type PrefGroup, type PrefSection } from '@weasel-js/prefs';
import { enumControlAt, prefFieldProps } from '@weasel-js/ui/components/Prefs';
import { PropertyField } from '@weasel-js/ui/components/Properties';
import type { ResolvedConfig } from '../config/types';
import type { ControlMatrixColumn } from './ControlMatrix';
import { ControlRow } from './ControlRow';
import { useFieldChoices, useFieldChoicesOf } from './fieldChoices';
import { leafValueAt, siblingsAt } from './fields';
import { drawsOwnCell, type MatrixTarget } from './matrixTarget';

/** The open popover: which cell, and the element it hangs off. */
export interface OpenCell {
  path: string;
  /** What the cell shows, read afresh while it is open. */
  cell: MatrixTarget;
  column: ControlMatrixColumn;
  first: boolean;
  label: string;
}

/**
 * The control a cell opens. An enum draws the control it asks for, except that
 * one which would open a popup of its own lists its options as radios instead
 * (`PARAMS_ENUM_PLACES`).
 * Choosing one is the whole edit, so it closes the popover. A setting with an
 * editor of its own, a `.render` or `.dialog`, draws that one instead.
 */
export function MatrixEditor({
  open,
  schema,
  over,
  config,
  setConfig,
  close,
  disabled,
}: {
  open: OpenCell;
  schema: ResolvedConfig;
  over?: PrefGroup | PrefSection;
  config: Record<string, unknown>;
  setConfig: (path: string, value: unknown) => void;
  close: () => void;
  /** The cell's conditions do not hold. */
  disabled: boolean;
}) {
  const { path } = open;
  const panel = useFieldChoices();
  const overs = useFieldChoicesOf(over ?? schema.group);
  // An alias cell's leaf names a setting of the schema it lives in, not of the matrix's.
  const choices = open.cell.own ? panel : overs;
  // The field is the leaf the cell draws, at its path: an alias's target, where the cell is an alias.
  const { leaf: shown, at } = open.cell;
  const field = isBuiltinPref(shown)
    ? prefFieldProps(
        shown,
        {
          value: leafValueAt(config, at, shown),
          siblings: siblingsAt(config, at),
          setValue: (next) => setConfig(at, next),
          fields: choices,
          disabled,
        },
        'lab',
      )
    : null;
  if (field?.kind === 'enum' && !drawsOwnCell(schema, path, open.cell)) {
    return (
      <PropertyField
        {...field}
        label={shown.name}
        description={shown.description}
        control={enumControlAt(field.control, 'popover')}
        onChange={(next: Parameters<typeof field.onChange>[0]) => {
          field.onChange(next);
          close();
        }}
      />
    );
  }
  return (
    <ControlRow
      path={path}
      leaf={open.cell.node}
      resolved={schema}
      over={over}
      config={config}
      shown={config}
      setConfig={setConfig}
      pack="one-up"
      disabled={disabled}
    />
  );
}
