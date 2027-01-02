import { withRowControl } from '@weasel-js/ui/components/Prefs';
import {
  BareRow,
  PropertyControl,
  type PropertyControlProps,
  PropertyField,
  type PropertyRowLayout,
  PropertySpan,
  RowScope,
  type RowScopeProps,
} from '@weasel-js/ui/components/Properties';
import type { ReactNode } from 'react';
import { type ControlPack, spansGrid } from './controlPack';

export const spanned = (row: ReactNode): ReactNode =>
  row === null || row === undefined || row === false ? null : (
    <PropertySpan className="lk-control-custom">{row}</PropertySpan>
  );

/** A built-in leaf's row: its field under its label, or for a `block` leaf its control alone across the row, named
 *  by the leaf. */
export function FieldRow({
  field,
  block,
  pack,
  row,
  state,
}: {
  field: PropertyControlProps;
  block: boolean;
  pack: ControlPack;
  row: {
    label: string;
    description: string | undefined;
    layout: PropertyRowLayout | undefined;
    readout: ReactNode;
  };
  state: Omit<RowScopeProps, 'children'>;
}) {
  if (block)
    return spanned(
      <RowScope {...state}>
        <BareRow error={state.error}>
          <PropertyControl {...field} name={row.label} />
        </BareRow>
      </RowScope>,
    );
  switch (field.kind) {
    case 'string':
    case 'number':
    case 'enum':
      return (
        <RowScope {...state}>
          <PropertyField {...field} {...row} span={spansGrid(field, pack)} />
        </RowScope>
      );
    default:
      return (
        <RowScope {...state}>
          <PropertyField {...withRowControl(field, 'lab')} {...row} />
        </RowScope>
      );
  }
}
