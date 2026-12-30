import { type CSSProperties, forwardRef, type InputHTMLAttributes, type KeyboardEvent, type MouseEvent, type Ref, type SyntheticEvent, useMemo, useRef } from 'react';
import { mergeRefs } from 'react-aria';
import s from './InlineRange.module.css';
import { thumbValue } from './thumbValue';
import { useRangeFlow } from './rangeFlow';
import { useRangeEdit, VALUE_KEYS, type RangeEditProps } from './useRangeEdit';
import type { HoldProps } from '../Disabled';
import { droppedHeldHandlers } from '../Disabled/heldHandlers';
import { useNativeHold } from '../Disabled/nativeHold';
import { useFieldControl } from '../Field/fieldSemantics';

/** Props for {@link InlineRange} — a range input's, with `value` required and so no `defaultValue`. */
export type InlineRangeProps = Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'type' | 'value' | 'defaultValue' | 'min' | 'max' | 'disabled' | 'readOnly' | 'children' | 'dangerouslySetInnerHTML'
> & HoldProps & RangeEditProps & {
  value: number;
  min?: number;
  max?: number;
  /** `value` is only where to draw the thumb, for a field that holds none: an edit that lands on it is still a change,
   *  a click that leaves the thumb where it is, or a value key that cannot move it (Home at `min`), included, and a
   *  canceled one calls `onValueCancel` alone, with no value to put back. */
  unset?: boolean;
  /** Paint the track up to the thumb in the accent. Default true; `false` leaves the plain track. */
  fill?: boolean;
  /** Where to draw a 1px mark on the track, each a 0..1 fraction of it, under the thumb's center at that fraction. */
  marks?: readonly number[];
};

const MARK = 'linear-gradient(var(--wzl-range-mark, var(--wzl-border-strong)), var(--wzl-range-mark, var(--wzl-border-strong)))';

/** Each mark centered where the thumb's center sits at it: `t/2 + f·(L − t)` of the content box's length along the
 *  range, from the side the range starts on, and centered across it. The sides and the mark's size follow the range's
 *  flow, which `useRangeFlow` writes; their fallbacks are a left-to-right horizontal range's. */
function marksStyle(marks: readonly number[]): Record<string, string> {
  // A background position's percentage runs over (L − 1px), the mark's own thickness taken off.
  const place = (f: number) =>
    `var(--wzl-range-start, left) calc(${f * 100}% + ${0.5 - f} * (var(--wzl-slider-thumb-size) - 1px)) var(--wzl-range-cross, top) 50%`;
  return {
    '--wzl-range-stop-marks': marks.map(() => MARK).join(', '),
    '--wzl-range-stop-at': marks.map(place).join(', '),
    // Per layer, since a shorter list repeats over the fill layer `.filled.marks` adds after them: 1px along the
    // range by 75% across it.
    '--wzl-range-stop-size': marks.map(() => 'var(--wzl-range-mark-size, 1px 75%)').join(', '),
    // On an unfilled range's track, which paints over the box: the track's full thickness.
    '--wzl-range-track-stop-size': marks.map(() => 'var(--wzl-range-track-mark-size, 1px 100%)').join(', '),
    '--wzl-range-stop-origin': marks.map(() => 'content-box').join(', '),
  };
}

/** The fill's edge, under the thumb's center as {@link marksStyle} places a mark: `t/2 + f·(W − t)` of the content box. */
const fillAt = (f: number) => `calc(${f * 100}% + ${0.5 - f} * var(--wzl-slider-thumb-size))`;

const NOOP = () => {};

/** A held range's own handlers, laid over dropping every one of the caller's but its focus and hover handlers, from
 *  press through release: the native thumb kept from moving under a key or a press. */
const HELD = {
  // A handler still, or React warns of a controlled value with none; `useRangeEdit` refuses the edit itself.
  onChange: NOOP,
  onKeyDown: (e: KeyboardEvent<HTMLInputElement>) => {
    if (VALUE_KEYS.has(e.key)) e.preventDefault();
  },
  // The default would move the thumb, and takes focus with it, which a held range keeps: it focuses itself, as
  // `Slider`'s thumbs do after their own preventDefault.
  onMouseDown: (e: MouseEvent<HTMLInputElement>) => {
    e.preventDefault();
    const el = e.currentTarget;
    if (e.button === 0 && el.ownerDocument.activeElement !== el) el.focus();
  },
};

/**
 * Compact range input for a property row: one track, no label, no output.
 * It sits inline beside a swatch or a readout, and owns the native range skin
 * every such surface wears. With no `aria-label` of its own it takes the name, description and error of a `Field`
 * around it, so `<Field label output>` draws its label and readout.
 *
 * Straight only; for a control along a curve, or with several thumbs, use `Slider`. Held disabled for a reason, or
 * read-only, it stays focusable and drops every input, since its `value` is controlled.
 *
 * It takes the native element's handlers, and reports an edit through `onValueInput`, `onValueChange` and
 * `onValueCancel` as the kit's edit protocol defines them: a drag or a key step is one edit, and Escape cancels a
 * drag ({@link RangeEditProps}).
 */
export const InlineRange = forwardRef(function InlineRange(
  props: InlineRangeProps,
  ref: Ref<HTMLInputElement>,
) {
  const {
    value: given, min = 0, max = 100, unset = false, fill = true, marks, className, style, disabled, disabledReason, readOnly, readOnlyReason,
    onValueInput, onValueChange, onValueCancel, ...own
  } = props;
  const field = useFieldControl({ id: own.id, 'aria-label': own['aria-label'], 'aria-labelledby': own['aria-labelledby'], 'aria-describedby': own['aria-describedby'] });
  const hold = useNativeHold({ disabled, disabledReason, readOnly, readOnlyReason, 'aria-describedby': field['aria-describedby'] });
  const thumb = (v: number) => thumbValue(v, min, max, own.step);
  const edit = useRangeEdit(given, hold.callbacks({ onValueInput, onValueChange, onValueCancel }), hold.refuses, thumb, unset);
  const el = useRef<HTMLInputElement>(null);
  const merged = useMemo(() => mergeRefs(edit.ref, el, ref), [edit.ref, ref]);
  useRangeFlow(el);
  const value = edit.shown;
  // A canceled drag the browser drags on, and the `change` after its release, reach none of the caller's handlers.
  const heard = <E extends SyntheticEvent>(h: ((e: E) => void) | undefined) => h && ((e: E) => {
    if (!edit.mutes(e.nativeEvent)) h(e);
  });
  const named = {
    ...own, ...field,
    onInput: heard(own.onInput), onInputCapture: heard(own.onInputCapture),
    onChange: heard(own.onChange) ?? NOOP, onChangeCapture: heard(own.onChangeCapture),
    onPointerUp: heard(own.onPointerUp), onPointerUpCapture: heard(own.onPointerUpCapture),
    onPointerCancel: heard(own.onPointerCancel), onPointerCancelCapture: heard(own.onPointerCancelCapture),
    onMouseUp: heard(own.onMouseUp), onMouseUpCapture: heard(own.onMouseUpCapture),
    onTouchEnd: heard(own.onTouchEnd), onTouchEndCapture: heard(own.onTouchEndCapture),
    onTouchCancel: heard(own.onTouchCancel), onTouchCancelCapture: heard(own.onTouchCancelCapture),
    onClick: heard(own.onClick), onClickCapture: heard(own.onClickCapture),
  };
  const rest = hold.refuses ? { ...named, ...droppedHeldHandlers(own, { keys: false }), ...HELD } : named;
  const span = max - min;
  const filled = span > 0 ? ((thumb(value) - min) / span) * 100 : 0;
  const marked = marks !== undefined && marks.length > 0;
  const { transition, ...styled } = style ?? {};
  const vars = {
    ...(transition === undefined ? {} : { '--wzl-range-transition': transition === 'none' ? 'opacity 0s' : transition }),
    ...(fill ? { '--slider-fill': `${filled}%`, '--slider-fill-at': fillAt(filled / 100) } : {}),
    ...(marked ? marksStyle(marks) : {}),
  };
  return hold.wrap(
    <input
      {...rest}
      {...hold.attrs}
      aria-valuetext={own['aria-valuetext'] ?? (unset && !edit.drafting ? 'Not set' : undefined)}
      ref={merged}
      type="range"
      value={value}
      min={min}
      max={max}
      className={[s.range, s.flow, fill && s.filled, marked && s.marks, className].filter(Boolean).join(' ')}
      style={{ ...vars, ...styled } as CSSProperties}
    />,
  );
});
