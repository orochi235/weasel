import type { ReactNode } from 'react';
import { prefVariantDefault, prefVariantOf, prefVariantsOf, type PrefEnum, type PrefObject, type PrefUnion } from '@weasel-js/prefs';
import { PropertyControl } from '../../Properties/PropertyField';
import { prefFieldProps } from '../leafDrawing/prefField';
import s from './UnionPicker.module.css';

/** Props for {@link UnionPicker}. */
export interface UnionPickerProps {
  pref: PrefUnion;
  value: unknown;
  /** Nodes whose variants differ: nothing is chosen and no fields are drawn. */
  mixed?: boolean;
  /** The select of variants takes no input. `children` disables the fields it draws. */
  disabled?: boolean;
  /** The union is shown, not edited: its variant is not switched. `children` draws the fields read-only. */
  readOnly?: boolean;
  /** A variant chosen: the whole value, which is that variant's default under its tag. */
  onChange: (next: Record<string, unknown>) => void;
  /** Draws the chosen variant's fields. The value they edit keeps its tag. */
  children: (variant: PrefObject, key: string) => ReactNode;
}

/** What a union holding `value` reads as: `value`, or where it is held and its tag names no variant, the union's default. */
export function unionReads(pref: PrefUnion, value: unknown): unknown {
  return value === undefined || prefVariantOf(pref, value) !== undefined ? value : pref.default;
}

/** A `union` leaf: a select of its variants, over the fields of the one its value is. A value whose tag names no
 *  variant is drawn as the union's default. */
export function UnionPicker({ pref, value, mixed = false, disabled, readOnly, onChange, children }: UnionPickerProps) {
  const current = mixed ? undefined : prefVariantOf(pref, unionReads(pref, value));
  const choice: PrefEnum = {
    kind: 'enum',
    name: pref.name,
    description: '',
    default: undefined,
    control: 'select',
    readout: readOnly,
    options: Object.entries(prefVariantsOf(pref)).map(([key, variant]) => ({ value: key, label: variant.name || key })),
  };
  const field = prefFieldProps(choice, {
    value: current?.[0],
    mixed,
    unset: !mixed && current === undefined,
    disabled,
    setValue: (key) => {
      if (typeof key === 'string') onChange(prefVariantDefault(pref, key));
    },
  });
  return (
    <div className={s.union}>
      {field && <PropertyControl {...field} name={pref.name} />}
      {current && children(current[1], current[0])}
    </div>
  );
}
