import { type FocusEventHandler, forwardRef, type ReactNode, type Ref, type RefObject, useEffect, useImperativeHandle, useState } from 'react';
import { useLatest } from '@weasel-js/react';
import { useObjectRef } from 'react-aria';
import { decimal, entryScale, parseAs, parseNumber, qty, type Display, type Endless, type UnitTable } from '@weasel-js/quantity';
import f from '../Field/Field.module.css';
import { fieldRootClass, NativeFieldFoot, type FieldSlotProps } from '../Field/fieldSlots';
import { shows, useFieldControl, useFieldIds, useFieldSemantics, type FieldControlAttrs } from '../Field/fieldSemantics';
import { describedBy } from '../Disabled/HoldReason';
import { MIXED_HINT } from '../Field/mixedHint';
import s from './NumberField.module.css';
import type { HoldProps } from '../Disabled';
import { useNativeHold, type NativeHold } from '../Disabled/nativeHold';
import type { ControlSizeProps } from '../ControlSize';
import { useFieldSizeClass } from '../Field/fieldSize';
import { Steppers } from './Steppers';
import { useRequiredValue } from './useRequiredValue';
import { useLabelledByResolves, useNativeLabel } from '../../useNativeLabel';
import { steppedField } from './stepperLabels';
import { useUnitTyping } from './useUnitTyping';
import { useSettleOnSubmit } from './useSettleOnSubmit';
import { useFieldLocale } from '../../useFieldLocale';
import { WHEEL_LINE_PX, wheelPixels } from '@weasel-js/ui-input';

/** Props for {@link UnitField}. */
export interface UnitFieldProps extends HoldProps, ControlSizeProps, Omit<FieldSlotProps, 'errorMessage'> {
  /** The value in the unit the field shows. NaN shows an empty field. */
  value: number;
  /** The committed value, read and clamped, in the unit the field shows: on
   *  blur or Enter, and on every step. */
  onChange: (value: number) => void;
  /** The live value: every keystroke that reads as a number, and every step.
   *  Typing that ends without a commit sends the value it began from, so a caller
   *  holding the live value gets it back. Once a pause has committed typing
   *  (`settleWhenIdle`), the value the caller kept then is where it began. */
  onInput?: (value: number) => void;
  /**
   * An amount typed as `+=` or `-=` and a number — `+=5`, `-=2mm` — committed
   * as an offset rather than a value: for a field standing for several values
   * at once, each moved by its own amount. Without it the offset applies to
   * `value` and commits through `onChange`.
   */
  onOffset?: (delta: number) => void;
  /** Typing that read as a number ended with nothing to keep: in Escape, in text the
   *  field cannot read, in the value it began from, or in an offset or a clear, whose
   *  own callback follows. Comes after the `onInput` that gives the starting value
   *  back, and alone when the field began at NaN, which is no value to send. */
  onCancel?: () => void;
  /** The field was emptied and left, by blur or Enter: the value is to be unset. Without it an emptied field
   *  puts its value back, as it does for any text it cannot read. Not called on Escape, nor for a field that
   *  showed no value to begin with. */
  onClear?: () => void;
  minValue?: number;
  maxValue?: number;
  /** The ends that stand for infinity: typed, or stepped to one step past the bound, the field holds it. */
  endless?: Endless;
  /** What an arrow key, a stepper or a wheel notch adds or takes away; Page Up
   *  and Page Down move ten. Defaults to 1. */
  step?: number;
  /** Units a person may type, each mapped to the factor that turns a number
   *  in it into the unit the field shows: `{ mm: 0.1, cm: 1 }`. */
  accepts?: Readonly<UnitTable>;
  /** How the value shows, is spoken, and reads back when typed: `fraction()`
   *  shows `1/12` and reads `1/12` typed. When `accepts` is given, the field
   *  tries those units first and falls back to reading the display syntax. Default: the number with every decimal it has. */
  display?: Display;
  /** BCP 47 locale the field shows and reads its number in: `2,5` and `1.500` in `de-DE`. Defaults to React Aria's
   *  locale — an `<I18nProvider>` above, else the browser's — and falls back as `fieldLocale` does where a locale's
   *  numbers would not read back as shown. */
  locale?: string;
  placeholder?: string;
  /** The field stands for several values that differ: it shows empty, reading
   *  `Mixed` in place of `placeholder`, whatever `value` is. */
  mixed?: boolean;
  /** Up and down buttons beside the value, which repeat while held. */
  steppers?: boolean;
  /** Commit typed text once typing rests, as well as on blur or Enter: text that reads as a value inside the
   *  bounds, while the field keeps the text as typed. What a pause commits stays: Escape after it puts back that
   *  value, not the one before typing. Defaults to the `typing.settleWhenIdle` kit setting. */
  settleWhenIdle?: boolean;
  /** Which end of the field the steppers sit at. Defaults to `'start'`. */
  stepperSide?: StepperSide;
  /** Render with no box until focused, as {@link NumberField}'s `ghost` does. */
  ghost?: boolean;
  /** As {@link NumberField}'s `width`. */
  width?: 'fill' | 'fit';
  className?: string;
  /** Shown under the field while `invalid`, and its accessible description then. */
  errorMessage?: ReactNode;
  /** The value is wrong: the field is drawn and announced as invalid, and shows `errorMessage`. */
  invalid?: boolean;
  required?: boolean;
  /** Submits the value, as a plain number in the unit the field shows, with a form under this name: empty for no
   *  value, and `Infinity` or `-Infinity` for an endless end, as JavaScript's `Number()` reads them. */
  name?: string;
  autoFocus?: boolean;
  onFocus?: FocusEventHandler<HTMLInputElement>;
  /** Called after the field has committed what was typed. */
  onBlur?: FocusEventHandler<HTMLInputElement>;
  /** Receives what settles the text being typed as blur would: for a host that removes the field with no blur,
   *  such as a menu closing, while its own state still takes the commit. */
  settleRef?: Ref<(() => void) | null>;
  /** Id for the input, for a `<label htmlFor>` outside it. */
  id?: string;
  'aria-label'?: string;
  'aria-labelledby'?: string;
  'aria-describedby'?: string;
}

/** Which end of a `UnitField` its steppers sit at. */
export type StepperSide = 'start' | 'end';

/** What a typed number shows given no display: every place it has. */
export const FULL_PRECISION = decimal({ maxPlaces: 20, grouping: false });

/** How typed text reads in `locale`: `accepts` reads units, and the display still reads its own words, like infinity's. */
export function reader(accepts: Readonly<UnitTable> | undefined, display: Display, locale: string): (typed: string) => number {
  return (typed) => {
    const n = accepts ? parseNumber(typed, accepts, locale) : Number.NaN;
    return Number.isNaN(n) ? parseAs(typed, display, { locale }) : n;
  };
}

/** `units` for reading a difference, which has no zero point to count from: two degrees Celsius are two kelvins. */
const differences = (units: Readonly<UnitTable>): UnitTable =>
  Object.fromEntries(Object.entries(units).map(([name, entry]) => [name, entryScale(entry).factor]));

/** {@link reader}, for an amount to move a value by. */
export function offsetReader(accepts: Readonly<UnitTable> | undefined, display: Display, locale: string): (typed: string) => number {
  const { accepts: shown } = display as { accepts?: Readonly<UnitTable> };
  return (typed) => reader(accepts && differences(accepts), shown ? { ...display, accepts: differences(shown) } : display, locale)(typed);
}

/**
 * A number typed as text, so it can carry a unit: `12mm` in a field showing
 * centimeters commits `1.2`. Commits on blur or Enter, and once typing rests
 * unless `settleWhenIdle` is off; reverts to the value last committed on Escape
 * or on text it cannot read, and clamps to its bounds. Steps like a spin button —
 * arrows, Page Up and Down, Home and End to a bound, the wheel while focused,
 * and optional steppers. React Aria's `NumberField` refuses letters as they
 * are typed, which is why this is not that.
 *
 * It takes the same `label`, `description` and `errorMessage` slots as
 * `NumberField`; with no label or `aria-label` of its own, it takes the name,
 * description and error of a `Field` around it. `ref` reaches the `<input>`, to move focus to it.
 */
export const UnitField = forwardRef(function UnitField(props: UnitFieldProps, ref: Ref<HTMLInputElement>) {
  const { disabled, disabledReason, readOnly, readOnlyReason, label, orientation, description, errorMessage, invalid: ownInvalid, required, name, width = 'fill', className, size, ...body } = props;
  const sized = useFieldSizeClass(size, className);
  const inherited = useFieldSemantics()?.invalid;
  const invalid = ownInvalid || inherited;
  const own = useFieldIds({ id: props.id, label: shows(label), description: shows(description), error: !!invalid && shows(errorMessage) });
  const field = useFieldControl({
    id: own.labelId === undefined ? props.id : own.id,
    'aria-label': props['aria-label'],
    // A caller's aria-label names the field over its visible label; only an aria-labelledby outranks it.
    'aria-labelledby': props['aria-labelledby'] ?? (props['aria-label'] ? undefined : own.labelId),
    'aria-describedby': describedBy(own.describedBy, props['aria-describedby']),
    labeled: shows(label),
  });
  const hold = useNativeHold({ disabled, disabledReason, readOnly, readOnlyReason, 'aria-describedby': field['aria-describedby'] });
  return hold.wrap(
    <div className={fieldRootClass({ orientation, width, fit: s.fit, className: sized })} {...(invalid ? { 'data-invalid': '' } : {})}>
      {own.labelId !== undefined && <label id={own.labelId} htmlFor={field.id} className={f.label}>{label}</label>}
      <UnitFieldBody {...body} inputRef={ref} field={{ ...field, 'aria-invalid': invalid || undefined }} required={required} name={name} hold={hold} />
      <NativeFieldFoot ids={own} description={description} error={errorMessage} />
    </div>,
  );
});

function UnitFieldBody({
  value: valueProp,
  onChange,
  onInput,
  onCancel,
  onOffset,
  onClear,
  minValue,
  maxValue,
  endless,
  step = 1,
  accepts,
  display = FULL_PRECISION,
  locale: localeProp,
  placeholder,
  mixed = false,
  steppers,
  hold: { attrs: held, refuses: disabled, access, callbacks },
  settleWhenIdle,
  stepperSide = 'start',
  ghost,
  autoFocus,
  onFocus,
  onBlur,
  inputRef,
  settleRef,
  field,
  required,
  name,
}: Omit<UnitFieldProps, keyof HoldProps | 'id' | 'aria-label' | 'aria-labelledby' | 'aria-describedby'> & { hold: NativeHold; field: FieldControlAttrs; required?: boolean; inputRef: Ref<HTMLInputElement> }) {
  const value = mixed ? Number.NaN : valueProp;
  const input = useObjectRef(inputRef);
  const locale = { locale: useFieldLocale(localeProp) };
  const shown = Number.isNaN(value) ? null : qty(value, display, locale);
  const typing = useUnitTyping({
    value,
    read: reader(accepts, display, locale.locale),
    readOffset: offsetReader(accepts, display, locale.locale),
    bounds: { step, min: minValue, max: maxValue, endless },
    disabled,
    mixed,
    settleWhenIdle,
    callbacks: callbacks({ onChange, onInput, onCancel, onOffset, onClear }),
  });

  // A mixed field stands for values, so it is not missing one: neither validated nor announced as required.
  const needed = !!required && !mixed;
  // The form sees what blur would commit: the hidden input and the required check read the text as it would settle,
  // and a submit settles it first.
  useRequiredValue(input, needed && !!typing.draft && Number.isNaN(typing.pending));
  const spoken = typing.draft === null ? shown?.spoken
    : Number.isNaN(typing.spokenValue) ? undefined : qty(typing.spokenValue, display, locale).spoken;
  useImperativeHandle(settleRef, () => typing.settle);
  useUnitForm(input, valueProp, disabled || mixed, typing, onChange, onClear);

  const { 'aria-label': ariaLabel, 'aria-labelledby': ids } = field;
  const labelledBy = useLabelledByResolves(input, steppers ? ids : undefined) ? ids : undefined;
  const nativeLabel = useNativeLabel(input, !!steppers && !labelledBy && !ariaLabel);

  const latestSpin = useLatest(typing.spin);
  const latestSpent = useLatest(typing.spent);

  useWheelSteps(input, latestSpin, latestSpent);

  return (
    <>
      <div
        className={[f.frame, s.frame, ghost && s.ghost].filter(Boolean).join(' ')}
        data-stepper-side={stepperSide}
        data-held={disabled ? access.state : undefined}
        {...(access.state === 'disabled' ? { 'data-disabled': '' } : {})}
      >
        <input
          ref={input}
          {...field}
          type="text"
          role="spinbutton"
          // Every field reads `+=` and `-=`, which a touch decimal keypad cannot type.
          inputMode="text"
          autoComplete="off"
          autoFocus={autoFocus}
          aria-required={needed || undefined}
          required={(needed && (typing.draft !== '' || Number.isNaN(typing.pending))) || undefined}
          aria-valuenow={Number.isFinite(typing.spokenValue) ? typing.spokenValue : undefined}
          aria-valuetext={spoken}
          aria-valuemin={minValue}
          aria-valuemax={maxValue}
          placeholder={mixed ? MIXED_HINT : placeholder}
          {...held} readOnly={disabled}
          value={typing.draft ?? shown?.text ?? ''}
          onChange={(e) => typing.type(e.target.value)}
          onFocus={(e) => {
            typing.focus();
            onFocus?.(e);
          }}
          onBlur={(e) => {
            typing.blur();
            onBlur?.(e);
          }}
          onKeyDown={typing.key}
          {...typing.composition}
        />
        {steppers && (
          <Steppers
            spin={latestSpin}
            spent={latestSpent}
            disabled={disabled}
            atMax={typing.atMax}
            atMin={typing.atMin}
            naming={{ locale: locale.locale, ...steppedField(labelledBy, ariaLabel, nativeLabel) }}
          />
        )}
      </div>
      {name !== undefined && <input type="hidden" name={name} value={Number.isNaN(typing.pending) ? '' : String(typing.pending)} disabled={access.state === 'disabled'} />}
    </>
  );
}

function useUnitForm(
  input: RefObject<HTMLInputElement | null>,
  value: number,
  held: boolean,
  typing: Pick<ReturnType<typeof useUnitTyping>, 'settle' | 'cancel'>,
  onChange: UnitFieldProps['onChange'],
  onClear: UnitFieldProps['onClear'],
): void {
  const [baseline] = useState(value);
  useSettleOnSubmit(input, typing.settle, () => {
    typing.cancel();
    if (held || Object.is(baseline, value)) return;
    if (Number.isNaN(baseline)) onClear?.();
    else onChange(baseline);
  });
}

/** How far a wheel travels for one step: a mouse notch, three lines in Firefox and 100 px in Chrome, reaches it in one
 *  event, while a trackpad's stream of small deltas has to add up to it. */
const WHEEL_STEP_PX = 3 * WHEEL_LINE_PX;

/** How long the wheel rests before its next event starts a new gesture, read from the events' own timestamps. */
const WHEEL_GESTURE_GAP_MS = 500;

/** The wheel steps only a focused field, so scrolling past one changes nothing. One step per `WHEEL_STEP_PX` of travel,
 *  and at most one per event, whole steps past the first in one event dropped; a ctrl+wheel, a trackpad pinch, is left to zoom the page, and a
 *  wheel more sideways than vertical to scroll it. Not passive, so a step can keep the page from scrolling under it; a wheel that cannot
 *  step scrolls it. */
function useWheelSteps(
  input: RefObject<HTMLInputElement | null>,
  spin: RefObject<(key: string, carry?: boolean) => boolean>,
  spent: RefObject<(key: string, carry?: boolean) => boolean>,
): void {
  useEffect(() => {
    const el = input.current;
    if (!el) return;
    let travel = 0;
    let last = Number.NEGATIVE_INFINITY;
    const onWheel = (e: WheelEvent) => {
      if ((el.getRootNode() as Document | ShadowRoot).activeElement !== el) return;
      // A pause between events ends the gesture, and what it left short of a step with it.
      if (e.timeStamp - last > WHEEL_GESTURE_GAP_MS) travel = 0;
      last = e.timeStamp;
      const view = el.ownerDocument.defaultView;
      const px = wheelPixels(e, { x: view?.innerWidth ?? 0, y: view?.innerHeight ?? 0 });
      // A mouse without a horizontal wheel sends shift+wheel as vertical, which the page scrolls sideways.
      const { x: dx, y: dy } = e.shiftKey && e.deltaX === 0 ? { x: px.y, y: 0 } : px;
      if (dx === 0 && dy === 0) return;
      const key = dy < 0 ? 'ArrowUp' : 'ArrowDown';
      // A swipe more sideways than up or down scrolls whatever is beside the field.
      if (!e.cancelable || el.matches(':disabled') || Math.abs(dx) > Math.abs(dy) || e.ctrlKey || spent.current(key, true)) {
        // Travel the page took does not count toward a step.
        travel = 0;
        return;
      }
      e.preventDefault();
      travel = Math.sign(dy) === Math.sign(travel) ? travel + dy : dy;
      if (Math.abs(travel) < WHEEL_STEP_PX) return;
      // The distance past the step counts toward the next, so the count follows distance however it is sliced.
      travel %= WHEEL_STEP_PX;
      spin.current(key, true);
    };
    const onBlur = () => { travel = 0; };
    el.addEventListener('wheel', onWheel, { passive: false });
    el.addEventListener('blur', onBlur);
    return () => {
      el.removeEventListener('wheel', onWheel);
      el.removeEventListener('blur', onBlur);
    };
  }, [input, spin, spent]);
}
