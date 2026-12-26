import { useId, type ReactNode } from 'react';
import { FitLabel, labelForms } from '../FitLabel/FitLabel';
import { type DistributiveOmit, PropertyControl, type PropertyControlProps } from '../Properties/PropertyField';
import { PropertyReadout } from '../Properties/PropertyReadout';
import { enumControlAt } from '../Prefs/surfaceControls';
import { BarPopover } from './BarPopover';
import { useRun } from '../Run';
import { shows } from '../Field/fieldSemantics';
import s from './Bar.module.css';
import t from './barTurn.module.css';
import { useTurnToFit } from './useTurnToFit';

/** What {@link BarField} adds to the field it draws. */
export interface BarFieldCellProps {
  /** Shorter forms of `name`, longest first, for the label a value box sits
   *  behind when the bar is short of room. */
  short?: readonly string[];
  /** A glyph set before a value box in place of its name. */
  icon?: ReactNode;
}

/** Props for {@link BarField}: one field, as `PropertyField` takes it. */
export type BarFieldProps<T extends string = string> = DistributiveOmit<PropertyControlProps<T>, 'id'> &
  BarFieldCellProps;


/**
 * One field as a bar holds it: its control at bar size, behind its name where
 * the control does not say what it is. `PropertyField` is the same field as a
 * labeled row.
 *
 * A kind's `control` picks among the forms a line has room for. A radio group
 * draws as segments (`PARAMS_ENUM_PLACES`), a paint as its swatch, and
 * a text area opens from a button, since none of those fit on one.
 */
export function BarField<T extends string = string>(typed: BarFieldProps<T>) {
  const { icon, ...p } = typed as unknown as PropertyControlProps & BarFieldCellProps;
  const o = useRun().orientation;
  const turn = useTurnToFit(o === 'vertical', s.bar);
  const switchId = useId();
  const field = (className: string) => ({
    className: turn.turned ? `${className} ${t.turned}` : className,
    'data-orientation': o,
    'data-turned': turn.turned ? '' : undefined,
    // The field itself is disabled, which a part of its control (a stepper at its limit) being so does not say.
    'data-disabled': p.disabled ? '' : undefined,
    ref: turn.ref,
  });
  if (p.readOnly) {
    // A value alone does not say what it is a value of, so a readout is always named.
    return (
      <span {...field(s.field)}>
        <BarLabel name={p.name} short={p.short} icon={icon} />
        <PropertyReadout {...p} />
      </span>
    );
  }
  switch (p.kind) {
    case 'number':
      return (
        <span {...field(p.control === 'slider' ? s.field : `${s.field} ${s.number}`)}>
          <BarLabel name={p.name} short={p.short} icon={icon} />
          <PropertyControl {...p} />
        </span>
      );
    case 'string':
      if (p.control === 'textarea') {
        return (
          <BarPopover label={p.name ?? ''} icon={icon} disabled={p.disabled} disabledReason={p.disabledReason}>
            <PropertyControl {...p} />
          </BarPopover>
        );
      }
      return (
        <span {...field(`${s.field} ${s.text}`)}>
          <BarLabel name={p.name} short={p.short} icon={icon} />
          <PropertyControl {...p} />
        </span>
      );
    case 'quantity':
      // Its number box is a number field's, sized as one.
      return (
        <span {...field(`${s.field} ${s.number}`)}>
          <BarLabel name={p.name} short={p.short} icon={icon} />
          <PropertyControl {...p} />
        </span>
      );
    case 'boolean':
      if (p.control === 'switch') {
        // The switch draws its own <label>, which may not hold another, so its words name its box by id, as the
        // checkbox's <label> around it does.
        return (
          <span {...field(s.field)}>
            <PropertyControl {...p} id={switchId} />
            <label htmlFor={switchId} className={s.after} aria-hidden="true">{p.name}</label>
          </span>
        );
      }
      if (p.control === 'checkbox') {
        return (
          <label {...field(s.field)}>
            <PropertyControl {...p} />
            <span className={s.after} aria-hidden="true">{p.name}</span>
          </label>
        );
      }
      return (
        <span {...field(s.field)}>
          <PropertyControl {...p} control="toggle" />
        </span>
      );
    case 'enum':
      return (
        <span {...field(s.field)}>
          <PropertyControl {...p} control={enumControlAt(p.control, 'bar')} />
        </span>
      );
    case 'paint':
      return (
        <span {...field(`${s.field} ${s.paint}`)}>
          <PropertyControl {...p} control="swatch" />
        </span>
      );
    default:
      return (
        <span {...field(s.field)}>
          <PropertyControl {...p} />
        </span>
      );
  }
}

/** True for a kind whose control is a bare box of characters, which a bar names in words. */
export function barLabels(kind: string): boolean {
  return kind === 'number' || kind === 'quantity' || kind === 'string';
}

/**
 * The name a bar sets before a value box. Two boxes of characters side by
 * side are indistinguishable; everything else shows what it is. The control
 * keeps `name` as its accessible name, so this is hidden from a screen reader.
 */
export function BarLabel({
  name,
  short,
  icon,
}: {
  name: ReactNode;
  short?: readonly string[];
  icon?: ReactNode;
}) {
  return (
    <span className={s.label} data-bar-label="" aria-hidden="true">
      {shows(icon) ? icon : <FitLabel forms={labelForms(name, short)} />}
    </span>
  );
}
