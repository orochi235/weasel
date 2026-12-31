import { unitSymbol } from '@weasel-js/quantity';
import { Select } from '../../Select';
import type { PropertyQuantityFieldProps } from './fieldTypes';
import { useNameText } from './nameOf';
import { NumberInput } from '../number/NumberControls';
import s from '../Properties.module.css';

/** A quantity's number field, and its unit beside it: a picker where there is more than one to pick from. */
export function QuantityControl({ kind: _kind, unit, units, onUnitChange, ...number }: PropertyQuantityFieldProps) {
  const name = useNameText(number.name);
  if (units.length < 2) return <NumberInput {...number} kind="number" unit={unit} />;
  return (
    <span className={s.fieldUnitGroup}>
      <NumberInput {...number} kind="number" />
      <Select<string>
        className={s.unitPicker}
        width="fit"
        aria-label={name === undefined ? 'Unit' : `${name} unit`}
        placeholder="—"
        selectedKey={unit ?? null}
        disabled={number.disabled}
        disabledReason={number.disabledReason}
        options={units.map((value) => ({ value, label: unitSymbol(value).text }))}
        onSelectionChange={(next) => next !== null && onUnitChange(next)}
      />
    </span>
  );
}
