import { forwardRef, useContext, useMemo, useState, type Ref } from 'react';
import {
  NumberField as RACNumberField,
  NumberFieldStateContext,
  Label,
  Input as RACInput,
  Group,
  Button as RACButton,
  useLocale,
  type NumberFieldProps as RACNumberFieldProps,
} from 'react-aria-components';
import { MIXED_HINT } from '../Field/mixedHint';
import { FieldFoot, fieldRootClass, type FieldSlotProps, type FieldStateProps } from '../Field/fieldSlots';
import type { StepperSide } from './UnitField';
import type { HoldProps } from '../Disabled';
import { useRacHold } from '../Disabled/racHold';
import type { ControlSizeProps } from '../ControlSize';
import { useFieldSizeClass } from '../Field/fieldSize';
import { useRacField } from '../Field/racField';
import { shows } from '../Field/fieldSemantics';
import { stepperLabelsFor, type StepperLabel } from './stepperLabels';
import f from '../Field/Field.module.css';
import s from './NumberField.module.css';

/** Props for {@link NumberField}, on top of React Aria's `NumberField` props. */
export type NumberFieldProps = Omit<RACNumberFieldProps, 'children' | 'className' | 'isDisabled' | 'isReadOnly' | 'isInvalid' | 'isRequired'> & FieldSlotProps & FieldStateProps & HoldProps & ControlSizeProps & {
  /** Hide the up/down stepper buttons. Defaults to false. */
  hideSteppers?: boolean;
  /** Which end of the field the steppers sit at. Defaults to `'start'`. */
  stepperSide?: StepperSide;
  /** Render with no box until focused — the readout treatment the property
   *  rows use, for a value that sits inside other chrome rather than in a form. */
  ghost?: boolean;
  /** Native input placeholder. */
  placeholder?: string;
  /** The field stands for several values that differ: it shows empty, reading
   *  `Mixed` in place of `placeholder`. */
  mixed?: boolean;
  /**
   * `'fill'` (the default) takes the width of whatever row the field sits in.
   * `'fit'` sizes it to `--wzl-number-field-width` (`9ch` by default) plus its
   * own chrome, rather than to the input's 20-character intrinsic width.
   */
  width?: 'fill' | 'fit';
  className?: string;
};

/**
 * Numeric input with stepper buttons, wrapping React Aria's NumberField and
 * supplying the same label / description / errorMessage slots as `Input`.
 * Arrow keys and scroll step the value; parsing and formatting are React
 * Aria's.
 *
 * Inside a `Field`, and with no `label` or `aria-label` of its own, it takes the
 * field's label, description and error.
 *
 * `ref` forwards to the underlying `<input>`.
 */
export const NumberField = forwardRef(function NumberField(
  props: NumberFieldProps,
  ref: Ref<HTMLInputElement>,
) {
  const hold = useRacHold(props);
  const {
    label,
    orientation,
    description,
    errorMessage,
    hideSteppers,
    stepperSide = 'start',
    ghost,
    placeholder,
    mixed,
    width = 'fill',
    className,
    size,
    invalid,
    required,
    defaultValue,
    onChange,
    name,
    ...rest
  } = hold.rest;
  // Mixed shows NaN through `value`, which would make an uncontrolled field controlled until it clears, so an
  // uncontrolled field holds its own value and React Aria always sees a controlled one.
  const controlled = rest.value !== undefined;
  const [own, setOwn] = useState(defaultValue ?? Number.NaN);
  const { locale } = useLocale();
  const labels = useMemo(() => stepperLabelsFor(locale), [locale]);
  const stepperName = (label: StepperLabel): string => label({ fieldLabel: rest['aria-label'] ?? '' }).trim();
  const sized = useFieldSizeClass(size, className);
  const field = useRacField({ id: rest.id, 'aria-label': rest['aria-label'], 'aria-labelledby': rest['aria-labelledby'], 'aria-describedby': hold.rac['aria-describedby'], invalid, required, labeled: shows(label) });
  return hold.wrap(
    <RACNumberField
      {...rest}
      {...hold.rac}
      {...field}
      value={mixed ? Number.NaN : controlled ? rest.value : own}
      onChange={(v) => {
        if (!controlled) setOwn(v);
        onChange?.(v);
      }}
      className={fieldRootClass({ orientation, width, fit: s.fit, className: sized })}
    >
      {shows(label) && <Label className={f.label}>{label}</Label>}
      <Group
        className={[f.frame, s.frame, ghost && s.ghost].filter(Boolean).join(' ')}
        data-stepper-side={stepperSide}
      >
        <RACInput ref={ref} {...hold.focus} placeholder={mixed ? MIXED_HINT : placeholder} />
        {!hideSteppers && (
          <div className={s.steppers}>
            <RACButton slot="increment" aria-label={rest.incrementAriaLabel || stepperName(labels.increase)} className={s.stepper} data-wzl-subordinate="">▲</RACButton>
            <RACButton slot="decrement" aria-label={rest.decrementAriaLabel || stepperName(labels.decrease)} className={s.stepper} data-wzl-subordinate="">▼</RACButton>
          </div>
        )}
      </Group>
      <FieldFoot description={description} errorMessage={errorMessage} />
      {name && <FormValue name={name} form={rest.form} disabled={hold.rac.isDisabled} />}
    </RACNumberField>,
  );
});

/** The number a form submits. React Aria draws its own beside the field, where the hold reason's tooltip would take it
 *  for the control. */
function FormValue({ name, form, disabled }: { name: string; form: string | undefined; disabled: boolean | undefined }) {
  const value = useContext(NumberFieldStateContext)?.numberValue ?? Number.NaN;
  return <input type="hidden" name={name} form={form} value={Number.isNaN(value) ? '' : value} disabled={disabled} />;
}
