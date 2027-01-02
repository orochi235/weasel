import { forwardRef, useContext, useId, useMemo, useRef, useState, type Ref, type RefObject } from 'react';
import { useObjectRef } from 'react-aria';
import {
  NumberField as RACNumberField,
  NumberFieldStateContext,
  Label,
  Input as RACInput,
  Group,
  Button as RACButton,
  ButtonContext,
  useSlottedContext,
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
import { steppedField, stepperLabelsFor, stepperName, type StepperLabel } from './stepperLabels';
import { useLabelledByResolves, useNativeLabel } from '../../useNativeLabel';
import { useSettleOnSubmit } from './useSettleOnSubmit';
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
  // What a form reset returns to: the field's own default, or the caller's value at mount, never mixed's NaN. React
  // Aria resets to `defaultValue` where it has one, else to the first value it saw.
  const [baseline] = useState(defaultValue ?? rest.value);
  const { locale } = useLocale();
  const labels = useMemo(() => stepperLabelsFor(locale), [locale]);
  const sized = useFieldSizeClass(size, className);
  // A mixed field stands for values, so it is not missing one: neither validated nor announced as required.
  const field = useRacField({ id: rest.id, 'aria-label': rest['aria-label'], 'aria-labelledby': rest['aria-labelledby'], 'aria-describedby': hold.rac['aria-describedby'], invalid, required: required && !mixed, labeled: shows(label) });
  const input = useObjectRef(ref);
  // A `<label htmlFor>` or one wrapped around the field names the input natively, and nothing tells React Aria's
  // buttons, so the steppers read it themselves where nothing else names the field.
  const ids = field['aria-labelledby'];
  const resolved = useLabelledByResolves(input, hideSteppers ? undefined : ids) ? ids : undefined;
  const native = useNativeLabel(input, !hideSteppers && !shows(label) && !rest['aria-label'] && !resolved);
  const { labelledBy, fieldLabel } = steppedField(resolved, rest['aria-label'], native);
  return hold.wrap(
    <RACNumberField
      {...rest}
      {...hold.rac}
      {...field}
      value={mixed ? Number.NaN : controlled ? rest.value : own}
      defaultValue={baseline}
      name={name}
      form={name ? '' : rest.form}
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
        {/* The form the value submits with also validates and resets the input React Aria reads. */}
        <RACInput ref={input} {...hold.focus} form={rest.form} placeholder={mixed ? MIXED_HINT : placeholder} />
        {!hideSteppers && (
          <div className={s.steppers}>
            <Stepper slot="increment" label={labels.increase} own={rest.incrementAriaLabel} labelledBy={labelledBy} fieldLabel={fieldLabel} glyph="▲" />
            <Stepper slot="decrement" label={labels.decrease} own={rest.decrementAriaLabel} labelledBy={labelledBy} fieldLabel={fieldLabel} glyph="▼" />
          </div>
        )}
      </Group>
      <FieldFoot description={description} errorMessage={errorMessage} />
      <CommitOnSubmit input={input} />
      {/* From the kit's access, not React Aria's: a reason turns disabled into React Aria's read-only, which submits. */}
      {name && <FormValue name={name} form={rest.form} disabled={hold.access.state === 'disabled'} />}
    </RACNumberField>,
  );
});

/** One of React Aria's stepper buttons, called `own` if given, else worded by `label` around the field's name:
 *  the elements `labelledBy`, else `fieldLabel`, else the visible label React Aria has the button refer to. */
function Stepper({ slot, label, own, labelledBy, fieldLabel, glyph }: {
  slot: 'increment' | 'decrement';
  label: StepperLabel;
  own: string | undefined;
  labelledBy: string | undefined;
  fieldLabel: string | undefined;
  glyph: string;
}) {
  const context = useSlottedContext(ButtonContext, slot);
  const ownId = useId();
  const id = context?.id ?? ownId;
  const visible = context?.['aria-labelledby']?.split(' ').filter((ref) => ref !== id).join(' ');
  const button = useRef<HTMLButtonElement>(null);
  const visibleResolves = useLabelledByResolves(button, own || labelledBy || fieldLabel ? undefined : visible);
  const refs = labelledBy || (!fieldLabel && visibleResolves ? visible : undefined);
  if (own) return <RACButton ref={button} slot={slot} className={s.stepper} data-wzl-subordinate="" aria-label={own}>{glyph}</RACButton>;
  const { id: named, ...name } = stepperName(label, id, refs ? { labelledBy: refs } : { fieldLabel: fieldLabel ?? '' });
  // React Aria's context sets the button's id, and with none of its own it mints one the name cannot refer to, so a
  // name by reference refers to a word of its own beside the glyph.
  const word = refs !== undefined && context?.id == null;
  return (
    <RACButton ref={button} slot={slot} className={s.stepper} data-wzl-subordinate="" {...(word ? {} : { id: named })} {...name}>
      {glyph}
      {word && <span id={named} hidden>{label({ fieldLabel: '' }).trim()}</span>}
    </RACButton>
  );
}

/** The number a form submits. React Aria draws its own beside the field, where the hold reason's tooltip would take it
 *  for the control. */
function FormValue({ name, form, disabled }: { name: string; form: string | undefined; disabled: boolean }) {
  const value = useContext(NumberFieldStateContext)?.numberValue ?? Number.NaN;
  return <input type="hidden" name={name} form={form} value={Number.isNaN(value) ? '' : value} disabled={disabled} />;
}

/** Commits the text being typed when the field's form submits, so the form and its handlers see the value blur would
 *  commit. */
function CommitOnSubmit({ input }: { input: RefObject<HTMLInputElement | null> }) {
  const state = useContext(NumberFieldStateContext);
  useSettleOnSubmit(input, () => state?.commit());
  return null;
}
