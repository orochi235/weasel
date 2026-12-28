import {
  type ComponentProps,
  type CSSProperties,
  type ReactNode,
  useRef,
} from 'react';
import { imeKey } from '@weasel-js/ui-input';
import { decimal, decimalPlaces, endlessAt, endlessTrack, qty, spinKey, type Display, type UnitTable } from '@weasel-js/quantity';
import { usableStops } from '@weasel-js/ui-input';
import { dlog } from '../../dlog';
import { nodeText } from '../../nodeText';
import { useFieldLocale } from '../../useFieldLocale';
import { inlineDirection } from '../../useRovingTabIndex';
import { UnitField } from '../NumberField';
import { FULL_PRECISION, offsetReader, reader } from '../NumberField/UnitField';
import { idleValue, offsetIn, settled, type Bounds } from '../NumberField/typedNumber';
import { InlineRange } from '../InlineRange';
import type { PropertyNumberFieldProps } from './fieldTypes';
import { PropertyRow } from './PropertyRow';
import s from './Properties.module.css';
import { useControlAccess } from '../Disabled';
import { useNativeHold } from '../Disabled/nativeHold';
import { useFieldControl, type FieldControlAttrs } from '../Field/fieldSemantics';
import { trackPlace } from './sliderScale';
import { isKnown, useSliderEdits, type SliderProps } from './useSliderEdits';
import { useReadoutText } from './useReadoutText';
import { keyLanding, useTrackStops } from './sliderStops';
import { attachesUnit, UnitSuffix } from './unitSuffix';
import { maxOf } from '@weasel-js/geom';
import { drawn } from '../MotifFrame/root';

export function SliderRow({ row, readout, control }: {
  row: Omit<ComponentProps<typeof PropertyRow>, 'children'>;
  readout: ReactNode;
  control: PropertyNumberFieldProps;
}) {
  const p = useSliderEdits(control);
  const replaced = drawn(readout) ? boxedReadout(readout) : undefined;
  return (
    <PropertyRow {...row} pairReadout readout={replaced ?? <SliderReadout {...p} onCancel={control.onCancel} />}>
      <SliderTrack {...p} keyed={replaced != null} />
    </PropertyRow>
  );
}

export function SliderCell(props: PropertyNumberFieldProps) {
  const p = useSliderEdits(props);
  return (
    <>
      <SliderTrack {...p} />
      <span className={s.cellReadout}>
        <SliderReadout {...p} onCancel={props.onCancel} />
      </span>
    </>
  );
}

export function NumberInput(p: PropertyNumberFieldProps) {
  const known = isKnown(p);
  const input = (
    <UnitField
      id={p.id}
      className={p.className ? `${s.numberField} ${p.className}` : s.numberField}
      value={known ? (p.value as number) : NaN}
      placeholder={p.placeholder ?? (p.unset ? '—' : undefined)}
      mixed={p.mixed}
      minValue={p.min}
      maxValue={p.max}
      endless={p.endless}
      step={p.step}
      accepts={p.accepts}
      display={p.display}
      steppers={p.steppers}
      disabled={p.disabled}
      disabledReason={p.disabledReason}
      settleWhenIdle={p.settleWhenIdle}
      aria-label={p.name}
      onInput={p.onInput}
      onChange={p.onChange}
      onCancel={p.onCancel}
      onOffset={p.onOffset}
      onClear={p.onClear}
    />
  );
  if (p.unit == null || (known && !Number.isFinite(p.value))) return input;
  return (
    <span className={attachesUnit(p.unit) ? `${s.fieldUnitGroup} ${s.unitHost}` : s.fieldUnitGroup}>
      {input}
      <UnitSuffix unit={p.unit} className={s.readoutUnit} />
    </span>
  );
}

/** The readout a number shows when given no display: as many places as its
 *  `step` is written with, so integer steps show none, 0.1 one, 0.25 two. */
export function stepDisplay(step = 1): Display {
  return decimal({ places: step > 0 ? decimalPlaces(step) : 0, grouping: false });
}

/** What a number field shows given no display: a slider's readout by its step, a typed field every place. */
export function defaultDisplay(p: Pick<PropertyNumberFieldProps, 'control' | 'step'>): Display {
  return p.control === 'slider' ? stepDisplay(p.step) : FULL_PRECISION;
}

/** How far a slider's track runs from the one end it has, or from 0 with neither. */
const OPEN_SPAN = 100;

/** A slider's track and the values it holds: `min` and `max` are the track's ends, one stop beyond the
 *  range at an endless end, and `OPEN_SPAN` from the other where an end is
 *  missing. `settle` turns a track position into a value, ±Infinity at that
 *  stop, and `toTrack` puts a value back on the track. `values` are the bounds
 *  a typed value is held to, in value units as a typed field's are: `valueRange`,
 *  else the declared `min` and `max`, an absent end holding none back. `keys`
 *  are the same, but that a missing endless end is the track's, so the arrow
 *  keys still reach its stop and step back off it. */
function sliderBounds(p: PropertyNumberFieldProps): {
  min: number;
  max: number;
  step: number;
  settle: (v: number) => number;
  toTrack: (v: number) => number;
  values: Bounds;
  keys: Bounds;
} {
  const step = p.step ?? 1;
  const lo = p.min ?? (p.max === undefined ? 0 : p.max - OPEN_SPAN);
  const hi = p.max ?? lo + OPEN_SPAN;
  const track = endlessTrack(lo, hi, step, p.endless);
  const openMin = p.min === undefined && track.min === lo;
  const openMax = p.max === undefined && track.max === hi;
  const within = (a: number, b: number) => (v: number) => Math.min(b, Math.max(a, track.toTrack(v)));
  const toTrack = within(track.min, track.max);
  const range = p.valueRange;
  const values: Bounds = { step, min: range ? range.min : p.min, max: range ? range.max : p.max, endless: p.endless };
  const keys: Bounds = {
    ...values,
    min: values.min ?? (endlessAt(p.endless, -1) ? lo : undefined),
    max: values.max ?? (endlessAt(p.endless, 1) ? hi : undefined),
  };
  if (range !== undefined) {
    // The track only places the thumb: a typed value past it is kept, held to `valueRange` instead.
    const floor = range.min ?? -Infinity;
    const ceiling = range.max ?? Infinity;
    const hold = (v: number) => (Number.isFinite(v) ? Math.min(ceiling, Math.max(floor, v)) : v);
    return {
      min: track.min,
      max: track.max,
      step,
      settle: (v) => hold(v < track.min || v > track.max ? v : track.fromTrack(v)),
      toTrack,
      values,
      keys,
    };
  }
  const settle = (v: number) => ((openMax && v > hi) || (openMin && v < lo) ? v : track.fromTrack(v));
  return {
    min: track.min,
    max: track.max,
    step,
    settle,
    toTrack,
    values,
    keys,
  };
}

/** `keyed`: the track is the keyboard's way in, where the row's readout is not an editable one. */
function SliderTrack({ keyed: tabbable = false, ...p }: SliderProps & { keyed?: boolean }) {
  const { min, max, step, settle, toTrack } = sliderBounds(p);
  const live = (next: number) => p.onInput?.(next);
  const held = useControlAccess({ disabled: p.mixed || p.disabled, disabledReason: p.disabledReason }).state !== 'enabled';
  const commit = held ? undefined : p.onChange;
  const place = trackPlace(p.scale, min, max, step, p.stops);
  const stops = useTrackStops(p.stops, min, max, place.fraction);
  const known = isKnown(p);
  const named = useFieldControl({ id: p.id, 'aria-label': p.name });
  // The thumb clamps to the track; the readout beside it does not, so a value
  // past `max` is still reported as what it is.
  const value = known ? toTrack(p.value as number) : min;
  // The value a drag last drew, so its commit lands where the stops pulled it rather than where the pointer let go.
  const drawn = useRef<number | null>(null);
  const onValueInput = (raw: number) => {
    const v = settle(stops.settle(p.track.current!, value, place.fromInput(raw)));
    dlog('property-panel', 'slider', { name: p.name, value: v });
    drawn.current = v;
    live(v);
  };
  return (
    // No fill: the property rows' plain track is the one the kit converges on.
    <InlineRange
      ref={p.track}
      fill={false}
      marks={stops.marks}
      {...named}
      className={p.className}
      // The readout is the keyboard's way in, and steps as the track would; a
      // tab stop here too would be two stops for one value. With no value it
      // shows a dash that takes no focus, so the track is the way in.
      tabIndex={tabbable || (!known && !p.mixed) ? undefined : -1}
      min={place.min}
      max={place.max}
      step={place.step}
      value={place.toInput(value)}
      unset={!known}
      // A mixed value is no one value to move, so the track is held.
      disabled={p.mixed || p.disabled}
      disabledReason={p.disabledReason}
      onPointerDown={stops.onPointerDown}
      onKeyDown={(e) => {
        const next = place.keyStep(e.key, value, inlineDirection(e.currentTarget));
        if (next === null) return;
        e.preventDefault();
        if (!held && !p.pressed()) p.onStep(settle(next));
      }}
      onValueInput={onValueInput}
      onValueChange={(raw) => {
        const v = drawn.current ?? settle(place.fromInput(raw));
        drawn.current = null;
        commit?.(v);
      }}
      onValueCancel={() => {
        drawn.current = null;
        p.onCancel?.();
      }}
    />
  );
}

function SliderReadout(p: SliderProps) {
  const { min, max, step, settle, values, keys } = sliderBounds(p);
  // The track takes the row's id; the readout only its name.
  const { id: _track, ...named } = useFieldControl({ 'aria-label': p.name });
  if (!isKnown(p)) return <>{boxedReadout(p.placeholder ?? '—')}</>;
  return (
    <EditableReadout
      named={named}
      value={p.value}
      values={values}
      keys={keys}
      samples={[min, min + step, max - step, max].map(settle)}
      stops={usableStops(p.stops, min, max).map((s) => s.value)}
      display={p.display ?? stepDisplay(step)}
      format={p.format}
      parse={p.parse}
      unit={p.unit}
      accepts={p.accepts}
      settleWhenIdle={p.settleWhenIdle}
      disabled={p.disabled}
      disabledReason={p.disabledReason}
      onChange={p.onStep}
      pressed={p.pressed}
      onCancel={p.onCancel}
      onClear={p.onClear}
      onOffset={p.onOffset}
    />
  );
}

/**
 * A replacement readout in the box `EditableReadout` would have occupied.
 *
 * A row that can go auto swaps its editable readout for a word, and the label
 * is a flex line: an input is taller than bare text — a text input's inner
 * editor will not shrink to a line-height below the font's own content area —
 * so the swap moved the label's baseline, and the whole row with it. Only the
 * slider owns an `EditableReadout`, so only it needs this; giving every text
 * readout the box moves the rows that never had an input.
 */
function boxedReadout(readout: ReactNode): ReactNode {
  if (typeof readout !== 'string' && typeof readout !== 'number') return readout;
  return (
    <span className={s.readoutGroup}>
      <span className={s.readoutText}>{readout}</span>
    </span>
  );
}

interface EditableReadoutProps {
  named: FieldControlAttrs;
  value: number;
  /** What a typed value is held to, in value units: a finite number stays finite, and only text reading as infinity
   *  (`display`'s word for it) stands for an endless end. */
  values: Bounds;
  /** What the arrow, Page, Home and End keys move a value within. */
  keys: Bounds;
  /** Values the box must fit the widest of: the track's ends and the stops beside them. */
  samples: readonly number[];
  /** Where a key step crossing one stops: the stops the track draws. */
  stops?: readonly number[];
  display: Display;
  format?: (value: number) => ReactNode;
  /** Reads what `format` shows back into a value. */
  parse?: (text: string) => number;
  unit?: ReactNode;
  /** Units a person may type, as a typed field's `accepts`. */
  accepts?: Readonly<UnitTable>;
  /** Commit once typing rests, as a typed field does. Defaults to the `typing.settleWhenIdle` kit setting. */
  settleWhenIdle?: boolean;
  disabled?: boolean;
  disabledReason?: string;
  onChange: (next: number) => void;
  /** Whether a key step is refused: a drag holds the track. */
  pressed: () => boolean;
  /** A typed edit ended with nothing to keep: in Escape, in text that reads as no number, in the value it began from, or
   *  as the readout was held. */
  onCancel?: () => void;
  /** The readout was emptied and left by blur or Enter: the value is to be unset. Without it an emptied readout
   *  puts its value back. */
  onClear?: () => void;
  /** A `+=` or `-=` entry, as the amount. Without it the amount moves the value, which commits through `onChange`. */
  onOffset?: (delta: number) => void;
}

/**
 * Readout that swaps to a number input on click, commits on Enter/blur,
 * cancels on Escape, and steps like the track beside it. Clicks are stopped so
 * a wrapping <label> doesn't forward focus to the slider thumb.
 */
function EditableReadout({ named, value, values, keys, samples, stops = [], display, format, parse, unit, accepts, settleWhenIdle, disabled, disabledReason, pressed, ...reports }: EditableReadoutProps) {
  const hold = useNativeHold({ disabled, disabledReason, 'aria-describedby': named['aria-describedby'] });
  const { onChange, onCancel, onClear, onOffset } = hold.callbacks(reports);
  const locale = { locale: useFieldLocale() };
  const text = (n: number) => (format ? nodeText(format(n)) : qty(n, display, locale).text);
  // The box writes a typed minus as `−`, which `parse` takes as the `-` it was typed as.
  const read = parse ? (typed: string) => parse(typed.replace(/−/g, '-')) : reader(accepts, display, locale.locale);
  const readOffset = offsetReader(accepts, display, locale.locale);
  // The box writes a typed minus as `−`, so `−=` is read as the `-=` it was typed as.
  const offset = (typed: string) => (parse ? null : offsetIn(typed.replace(/^(\s*)−=/, '$1-='), readOffset));
  // An offset with no `onOffset` to take it moves the value; else the text is a value, held to its bounds.
  const readValue = (typed: string) => {
    const by = offset(typed);
    const n = by === null ? read(typed) : value + by;
    return Number.isNaN(n) ? n : settled(n, values);
  };
  const shown = text(value);
  const typing = useReadoutText({
    value, shown, read: readValue, offset, idle: (typed) => idleValue(typed, read, values), settleWhenIdle,
    refuses: hold.refuses, onChange, onCancel, onClear, onOffset,
  });
  const { draft } = typing;
  // The widest value the box can show, which the stylesheet widens it to fit: each end of the track, the stop inside
  // it where the end is infinity's, and the value or the text typed, which may lie past the track.
  const widest = Math.max(maxOf([...samples, value], (at) => text(at).length), draft?.length ?? 0);
  const fit = { '--wzl-property-readout-fit': `${widest}ch` };

  return hold.wrap(
    <span className={attachesUnit(unit) ? `${s.readoutGroup} ${s.unitHost}` : s.readoutGroup}>
      <input
        type="text"
        role="spinbutton"
        {...named}
        // The value itself, and none for an infinity, which `aria-valuetext` says in words.
        aria-valuenow={Number.isFinite(value) ? value : undefined}
        aria-valuetext={format ? shown : qty(value, display, locale).spoken}
        aria-valuemin={Number.isFinite(values.min) ? values.min : undefined}
        aria-valuemax={Number.isFinite(values.max) ? values.max : undefined}
        inputMode={accepts || parse ? 'text' : 'decimal'}
        className={s.readoutInput}
        style={fit as CSSProperties}
        value={draft ?? shown}
        {...hold.attrs}
        readOnly={hold.refuses}
        onFocus={(e) => e.currentTarget.select()}
        onChange={(e) => {
          // Swapped in place, so React finds the DOM already holding the draft and leaves the caret where it was.
          const box = e.currentTarget;
          const typed = box.value.replace(/-/g, '−');
          if (typed !== box.value) {
            const { selectionStart, selectionEnd } = box;
            box.value = typed;
            box.setSelectionRange(selectionStart, selectionEnd);
          }
          typing.type(typed);
        }}
        onBlur={typing.leave}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          e.currentTarget.focus();
        }}
        onMouseDown={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (imeKey(e.nativeEvent)) return;
          if (e.key === 'Enter') {
            e.currentTarget.blur();
          } else if (e.key === 'Escape') {
            typing.cancel();
            e.currentTarget.blur();
          } else {
            if (hold.refuses) return;
            const typed = draft === null ? Number.NaN : readValue(draft);
            const from = Number.isNaN(typed) ? value : typed;
            const spun = spinKey(e.key, from, keys);
            if (spun === null) return;
            const next = keyLanding(e.key, from, spun, stops);
            e.preventDefault();
            if (!pressed()) typing.step(next);
          }
        }}
      />
      {/* A word for infinity stands alone: `never`, not `never ms`. */}
      {Number.isFinite(value) && <UnitSuffix unit={unit} className={s.readoutUnit} />}
    </span>,
  );
}
