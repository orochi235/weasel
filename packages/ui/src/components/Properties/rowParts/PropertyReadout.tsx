import type { CSSProperties, ReactNode } from 'react';
import { paintKindOf } from '@weasel-js/paint-kinds';
import { qty } from '@weasel-js/quantity';
import { solidColorOf, INHERIT, withAlpha01 } from '@weasel-js/paint';
import { fontWeightLabel, useSelectedFontFamilyLabel } from '../../FontOptions/fontOptions';
import { useFieldLocale } from '../../../useFieldLocale';
import { defaultDisplay } from '../number/NumberControls';
import type { PropertyControlProps, PropertyNumberFieldProps } from '../controls/fieldTypes';
import family from '../Properties.module.css';
import s from './PropertyReadout.module.css';
import { attachesUnit, UnitSuffix } from '../controls/unitSuffix';
import { useFieldControl } from '../../Field/fieldSemantics';

/** Props for {@link PropertyReadout}: a field's own, with the callbacks that report an edit optional. */
export type PropertyReadoutProps<P = PropertyControlProps> = P extends unknown
  ? Partial<P> & Omit<P, 'onChange' | 'onInput' | 'onCancel' | 'onClear' | 'onOffset' | 'onUnitChange' | 'onAlphaChange' | 'onAlphaInput'>
  : never;

/**
 * A field shown as its value and nothing to edit it with: what a `readOnly`
 * field draws in place of its control. The words are the ones the control
 * would show — an enum's option label, a number in its display with its unit,
 * a color as a swatch beside its hex — so it reads as a value, not a control
 * someone switched off.
 */
export function PropertyReadout<T extends string = string>(props: PropertyReadoutProps<PropertyControlProps<T>>) {
  const p = props as unknown as PropertyReadoutProps;
  const named = useFieldControl({ id: p.id, 'aria-label': p.name });
  const base = p.kind === 'number' || p.kind === 'quantity' ? `${s.readout} ${s.number}` : s.readout;
  return (
    <output {...named} className={p.className ? `${base} ${p.className}` : base} data-readout="">
      {readoutBody(p)}
    </output>
  );
}

function readoutBody(p: PropertyReadoutProps): ReactNode {
  if (p.mixed) return <span className={s.none}>Mixed</span>;
  if (p.unset) return none();
  switch (p.kind) {
    case 'boolean':
      return p.value === undefined ? none() : p.value ? 'On' : 'Off';
    case 'number':
      return <NumberText {...p} />;
    case 'quantity':
      return <NumberText {...p} kind="number" />;
    case 'enum': {
      const option = p.options.find((o) => o.value === p.value);
      if (!option) return none();
      return <>{option.glyph}{option.label}</>;
    }
    case 'color': {
      if (!p.value) return none();
      const color = typeof p.alpha === 'number' ? withAlpha01(p.value, p.alpha) : p.value;
      return <><Swatch color={color} />{color}</>;
    }
    case 'paint': {
      if (p.value === null) return 'None';
      if (p.value === undefined) return none();
      if (p.value === INHERIT) return 'Inherit';
      const solid = solidColorOf(p.value);
      if (solid !== undefined) return <><Swatch color={solid} />{solid}</>;
      return paintKindOf(p.value)?.label ?? p.value.kind;
    }
    case 'string':
      return p.value ? p.value : none();
    case 'font-family':
      return p.value ? <FontFamilyText value={p.value} weight={p.weight} style={p.fontStyle} /> : none();
    case 'font-weight':
      return p.value === undefined ? none() : fontWeightLabel(p.value);
    default: {
      const _exhaustive: never = p;
      return String((_exhaustive as { value?: unknown }).value ?? '');
    }
  }
}

function FontFamilyText({ value, weight, style }: { value: string; weight?: number; style?: 'normal' | 'italic' }) {
  return useSelectedFontFamilyLabel(value, weight, style);
}

function none(): ReactNode {
  return <span className={s.none}>—</span>;
}

/** A number as its editable field would show it, in the same locale. */
function NumberText(p: PropertyReadoutProps<PropertyNumberFieldProps>): ReactNode {
  const locale = useFieldLocale();
  if (typeof p.value !== 'number' || Number.isNaN(p.value)) return none();
  // `format` is a slider readout's text; a typed field never reads it.
  const text = p.format && p.control === 'slider' ? p.format(p.value) : qty(p.value, p.display ?? defaultDisplay(p), { locale }).text;
  if (p.unit == null || !Number.isFinite(p.value)) return text;
  if (attachesUnit(p.unit)) return <span className={`${family.unitHost} ${s.unitRoom}`}>{text}<UnitSuffix unit={p.unit} /></span>;
  return <>{text}<UnitSuffix unit={p.unit} className={s.unit} /></>;
}

/** A chip of `color`, which is data and so reaches the stylesheet as a custom property. Also what a menu color row shows. */
export function Swatch({ color }: { color: string }) {
  return <span className={s.swatch} aria-hidden="true" style={{ '--readout-swatch': color } as CSSProperties} />;
}
