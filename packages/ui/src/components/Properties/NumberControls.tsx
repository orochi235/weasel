import {
  type ComponentProps,
  type CSSProperties,
  type ReactNode,
  useRef,
  useState,
} from 'react';
import { imeKey } from '@weasel-js/ui-input';
import { decimal, decimalPlaces, endlessTrack, qty, spinKey, type Display, type UnitTable } from '@weasel-js/quantity';
import { dlog } from '../../dlog';
import { nodeText } from '../../nodeText';
import { useFieldLocale } from '../../useFieldLocale';
import { useEditDraft } from '../../useEditDraft';
import { inlineDirection } from '../../useRovingTabIndex';
import { UnitField } from '../NumberField';
import { FULL_PRECISION, reader } from '../NumberField/UnitField';
import { InlineRange } from '../InlineRange';
import type { PropertyNumberFieldProps } from './fieldTypes';
import { PropertyRow } from './PropertyRow';
import s from './Properties.module.css';
import { useControlAccess } from '../Disabled';
import { useNativeHold } from '../Disabled/nativeHold';
import { useFieldControl, type FieldControlAttrs } from '../Field/fieldSemantics';
import { trackPlace } from './sliderScale';
import { keyLanding, useTrackStops } from './sliderStops';
import { attachesUnit, UnitSuffix } from './unitSuffix';
import { maxOf } from '@weasel-js/geom';
import { drawn } from '../MotifFrame/root';

/** A slider's props with a commit-only caller's drag drawn locally, so the controlled track follows the pointer. */
function useSliderDraft(p: PropertyNumberFieldProps): PropertyNumberFieldProps {
  const edit = useEditDraft<number | null | undefined>(p.value, {
    onInput: p.onInput && ((next) => p.onInput!(next as number)),
    onChange: (next) => p.onChange(next as number),
    onCancel: p.onCancel,
  });
  return { ...p, value: edit.shown, onInput: edit.onInput, onChange: edit.onChange, onCancel: edit.onCancel };
}

export function SliderRow({ row, readout, control }: {
  row: Omit<ComponentProps<typeof PropertyRow>, 'children'>;
  readout: ReactNode;
  control: PropertyNumberFieldProps;
}) {
  const p = useSliderDraft(control);
  const replaced = drawn(readout) ? boxedReadout(readout) : undefined;
  return (
    <PropertyRow {...row} pairReadout readout={replaced ?? <SliderReadout {...p} />}>
      <SliderTrack {...p} keyed={replaced != null} />
    </PropertyRow>
  );
}

export function SliderCell(props: PropertyNumberFieldProps) {
  const p = useSliderDraft(props);
  return (
    <>
      <SliderTrack {...p} />
      <span className={s.cellReadout}>
        <SliderReadout {...p} />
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

/** A value the field can show: a number, ±Infinity included, neither mixed nor a fallback for an unset field. */
function isKnown(p: PropertyNumberFieldProps): p is PropertyNumberFieldProps & { value: number } {
  return !p.mixed && !p.unset && typeof p.value === 'number' && !Number.isNaN(p.value);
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

/** A slider's track: `min` and `max` are the track's ends, one stop beyond the
 *  range at an endless end, and `OPEN_SPAN` from the other where an end is
 *  missing. `settle` turns a track position or a typed number into a value,
 *  ±Infinity at that stop, and `toTrack` puts a value back on the track.
 *  `reach` is how far a typed or stepped value goes: an open end, one missing
 *  with no stop for infinity, holds none back, and `held` keeps a value in it. */
function sliderBounds(p: PropertyNumberFieldProps): {
  min: number;
  max: number;
  step: number;
  settle: (v: number) => number;
  toTrack: (v: number) => number;
  held: (v: number) => number;
  reach: { min?: number; max?: number };
} {
  const step = p.step ?? 1;
  const lo = p.min ?? (p.max === undefined ? 0 : p.max - OPEN_SPAN);
  const hi = p.max ?? lo + OPEN_SPAN;
  const track = endlessTrack(lo, hi, step, p.endless);
  const openMin = p.min === undefined && track.min === lo;
  const openMax = p.max === undefined && track.max === hi;
  const within = (a: number, b: number) => (v: number) => Math.min(b, Math.max(a, track.toTrack(v)));
  const settle = (v: number) => ((openMax && v > hi) || (openMin && v < lo) ? v : track.fromTrack(v));
  return {
    min: track.min,
    max: track.max,
    step,
    settle,
    toTrack: within(track.min, track.max),
    held: within(openMin ? -Infinity : track.min, openMax ? Infinity : track.max),
    reach: { min: openMin ? undefined : track.min, max: openMax ? undefined : track.max },
  };
}

/** `keyed`: the track is the keyboard's way in, where the row's readout is not an editable one. */
function SliderTrack({ keyed: tabbable = false, ...p }: PropertyNumberFieldProps & { keyed?: boolean }) {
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
  const keyed = (next: number) => {
    live(settle(next));
    commit?.(settle(next));
  };
  // The value a drag last drew, so its commit lands where the stops pulled it rather than where the pointer let go.
  const range = useRef<HTMLInputElement>(null);
  const drawn = useRef<number | null>(null);
  const onValueInput = (raw: number) => {
    const v = settle(stops.settle(range.current!, value, place.fromInput(raw)));
    dlog('property-panel', 'slider', { name: p.name, value: v });
    drawn.current = v;
    live(v);
  };
  return (
    // No fill: the property rows' plain track is the one the kit converges on.
    <InlineRange
      ref={range}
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
      // A mixed value is no one value to move, so the track is held.
      disabled={p.mixed || p.disabled}
      disabledReason={p.disabledReason}
      onPointerDown={stops.onPointerDown}
      onKeyDown={(e) => {
        const next = place.keyStep(e.key, value, inlineDirection(e.currentTarget));
        if (next === null) return;
        e.preventDefault();
        keyed(next);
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

function SliderReadout(p: PropertyNumberFieldProps) {
  const { min, max, step, settle, held, reach } = sliderBounds(p);
  // The track takes the row's id; the readout only its name.
  const { id: _track, ...named } = useFieldControl({ 'aria-label': p.name });
  if (!isKnown(p)) return <>{boxedReadout(p.placeholder ?? '—')}</>;
  return (
    <EditableReadout
      named={named}
      value={p.value}
      min={min}
      max={max}
      step={step}
      reach={reach}
      settle={settle}
      toTrack={held}
      stops={p.stops}
      display={p.display ?? stepDisplay(step)}
      format={p.format}
      unit={p.unit}
      accepts={p.accepts}
      disabled={p.disabled}
      disabledReason={p.disabledReason}
      onChange={(next) => {
        p.onInput?.(next);
        p.onChange(next);
      }}
      onCancel={p.onCancel}
      onClear={p.onClear}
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
  min: number;
  max: number;
  step: number;
  /** The bounds a typed or stepped value is held within; one absent holds none back. */
  reach: { min?: number; max?: number };
  /** The value a track position or a typed number stands for: ±Infinity at an
   *  endless end's stop. */
  settle: (v: number) => number;
  /** Where a value sits on the track. */
  toTrack: (v: number) => number;
  /** Where a key step crossing one stops, as the track's keys do. */
  stops?: readonly number[];
  display: Display;
  format?: (value: number) => ReactNode;
  unit?: ReactNode;
  /** Units a person may type, as a typed field's `accepts`. */
  accepts?: Readonly<UnitTable>;
  disabled?: boolean;
  disabledReason?: string;
  onChange: (next: number) => void;
  /** A typed edit was abandoned, by Escape or by text that reads as no number. */
  onCancel?: () => void;
  /** The readout was emptied and left by blur or Enter: the value is to be unset. Without it an emptied readout
   *  puts its value back. */
  onClear?: () => void;
}

/**
 * Readout that swaps to a number input on click, commits on Enter/blur,
 * cancels on Escape, and steps like the track beside it. Clicks are stopped so
 * a wrapping <label> doesn't forward focus to the slider thumb.
 */
function EditableReadout({ named, value, min, max, step, reach, settle, toTrack, stops = [], display, format, unit, accepts, disabled, disabledReason, onChange, onCancel, onClear }: EditableReadoutProps) {
  // Draft is non-null only while the input is focused; the live value mirrors
  // into the input otherwise.
  const [draft, setDraft] = useState<string | null>(null);
  const hold = useNativeHold({ disabled, disabledReason, 'aria-describedby': named['aria-describedby'] });
  const locale = { locale: useFieldLocale() };
  const text = (n: number) => (format ? nodeText(format(n)) : qty(n, display, locale).text);
  const read = reader(accepts, display, locale.locale);
  const displayValue = draft !== null ? draft : text(value);
  // The widest value the range can show, which the stylesheet widens the box to
  // fit: each end of the track, and the stop inside it where the end is infinity's.
  const widest = maxOf([min, min + step, max - step, max], (at) => text(settle(at)).length);
  const fit = { '--wzl-property-readout-fit': `${widest}ch` };

  // Escape and Enter both leave by blurring, and that blur runs the handler of
  // the last render: a draft cleared in the same keydown is still set there.
  const canceled = useRef(false);
  const commit = () => {
    // A draft still reading as the value shown writes nothing: the readout rounds, and that text is not an edit.
    if (draft !== null && !canceled.current && !hold.refuses && draft !== text(value)) {
      const n = read(draft);
      if (onClear && draft.trim() === '') onClear();
      else if (Number.isNaN(n)) onCancel?.();
      else onChange(settle(n));
    }
    setDraft(null);
  };

  return hold.wrap(
    <span className={attachesUnit(unit) ? `${s.readoutGroup} ${s.unitHost}` : s.readoutGroup}>
      <input
        type="text"
        role="spinbutton"
        {...named}
        aria-valuenow={toTrack(value)}
        aria-valuetext={format ? text(value) : qty(value, display, locale).spoken}
        aria-valuemin={reach.min}
        aria-valuemax={reach.max}
        inputMode={accepts ? 'text' : 'decimal'}
        className={s.readoutInput}
        style={fit as CSSProperties}
        value={displayValue}
        {...hold.attrs}
        readOnly={hold.refuses}
        onFocus={(e) => {
          canceled.current = false;
          setDraft(text(value));
          e.currentTarget.select();
        }}
        onChange={(e) => {
          // Swapped in place, so React finds the DOM already holding the draft and leaves the caret where it was.
          const box = e.currentTarget;
          const typed = box.value.replace(/-/g, '−');
          if (typed !== box.value) {
            const { selectionStart, selectionEnd } = box;
            box.value = typed;
            box.setSelectionRange(selectionStart, selectionEnd);
          }
          setDraft(typed);
        }}
        onBlur={commit}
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
            canceled.current = true;
            if (draft !== null && draft !== text(value)) onCancel?.();
            e.currentTarget.blur();
          } else {
            if (hold.refuses) return;
            const typed = draft === null ? value : read(draft);
            const from = toTrack(Number.isNaN(typed) ? value : typed);
            const spun = spinKey(e.key, from, { step, ...reach });
            if (spun === null) return;
            const next = keyLanding(e.key, from, spun, stops);
            e.preventDefault();
            onChange(settle(next));
            // A step is committed already; the box shows the value it comes back as.
            setDraft(null);
          }
        }}
      />
      {/* A word for infinity stands alone: `never`, not `never ms`. */}
      {Number.isFinite(value) && <UnitSuffix unit={unit} className={s.readoutUnit} />}
    </span>,
  );
}
