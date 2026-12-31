import type { KeyboardEvent, MouseEvent, ReactElement, TouchEvent } from 'react';
import type { HoldProps } from '../Disabled';
import { useNativeHold } from '../Disabled/nativeHold';
import { useFieldControl } from '../Field/fieldSemantics';
import { usePropertyRow } from '../Properties/rowParts/rowScope';
import {
  EASING_NAMES, easingBezier, easingDataOf, easingLabel, sampleEasing, type EasingName, type EasingSpec,
} from '@weasel-js/geom';
import s from './EasingPicker.module.css';

/** Samples drawn in the inline curve preview. */
const PREVIEW_SAMPLES = 24;

/** Keys a native select opens on or moves its choice by, besides type-ahead's printable characters. */
const MENU_KEYS = new Set([' ', 'Enter', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End', 'PageUp', 'PageDown', 'F4']);

/** Keeps a held select reachable but shut: a native select opens and takes a choice before any handler can refuse it. */
function refuseMenuPress(e: MouseEvent<HTMLSelectElement>): void {
  if (e.button !== 0) return;
  e.preventDefault();
  e.currentTarget.focus();
}

function refuseMenuKey(e: KeyboardEvent<HTMLSelectElement>): void {
  if (e.metaKey || e.ctrlKey) return;
  if (MENU_KEYS.has(e.key) || e.key.length === 1) e.preventDefault();
}

const HELD_MENU_HANDLERS = {
  onMouseDown: refuseMenuPress,
  onKeyDown: refuseMenuKey,
  onTouchEnd: (e: TouchEvent<HTMLSelectElement>): void => e.preventDefault(),
};

/** Props for {@link EasingPicker}. `undefined` is linear. Disabled or read-only, by its own props or a scope, it
 *  changes nothing. */
export interface EasingPickerProps extends HoldProps {
  value: EasingSpec | undefined;
  onChange: (next: EasingSpec | undefined) => void;
  /** The menu's label, and its accessible name. `false` draws none, naming the menu `Easing`. Inside a
   *  `PropertyRow` it defaults to `false`, and the menu takes the row's label for its name. Default `Easing`. */
  label?: string | false;
}

/** A key's easing: a menu of the named curves, a button converting a named
 *  curve to its cubic-bezier control points, and a plot of the curve. */
export function EasingPicker(props: EasingPickerProps): ReactElement {
  const { value } = props;
  const row = usePropertyRow();
  const shown = props.label ?? (row ? false : 'Easing');
  const field = useFieldControl({
    labeled: shown !== false,
    'aria-label': props.label === false ? 'Easing' : undefined,
  });
  const hold = useNativeHold({ ...props, 'aria-describedby': field['aria-describedby'] });
  const convertHold = useNativeHold(props, { readonlyRole: false, changes: true });
  const { onChange } = hold.callbacks({ onChange: props.onChange });
  const bezier = easingBezier(value);
  const label = easingLabel(value);
  const named = bezier === null && (EASING_NAMES as string[]).includes(label);
  // Neither a name nor control points: a function the picker can show but not convert.
  const custom = !named;
  const selectValue = custom ? 'custom' : label;
  // A curve blits stores as `linear()` points has no single cubic to convert to.
  const data = named ? easingDataOf(label as EasingName) : undefined;
  const convertible = data && 'bezier' in data ? data.bezier : undefined;

  const samples = sampleEasing(value, PREVIEW_SAMPLES);
  const points = samples.map((v, i) => `${(i / (PREVIEW_SAMPLES - 1)) * 100},${100 - v * 100}`).join(' ');
  // The box spans 0 to 1 and whatever a curve such as a Back easing dips under or overshoots past it.
  const top = 100 - Math.max(1, ...samples) * 100;
  const bottom = 100 - Math.min(0, ...samples) * 100;

  const menu = (
    <select
      {...field}
      {...hold.attrs}
      className={s.menu}
      value={selectValue}
      {...(hold.refuses ? HELD_MENU_HANDLERS : undefined)}
      onChange={(e) => onChange(e.target.value === 'linear' ? undefined : e.target.value as EasingSpec)}
    >
      <option value="linear">linear</option>
      {EASING_NAMES.filter((n) => n !== 'linear').map((n) => <option key={n} value={n}>{n}</option>)}
      {custom ? <option value="custom">custom</option> : null}
    </select>
  );

  return (
    <div className={s.easingPicker}>
      {hold.wrap(shown === false ? menu : (
        <label>
          {shown}
          {menu}
        </label>
      ))}

      {custom ? <span className={s.easingLabel}>{label}</span> : convertible && convertHold.wrap(
        <button
          type="button"
          className={s.convert}
          {...convertHold.attrs}
          onClick={() => onChange({ bezier: convertible })}
        >
          Convert to bezier
        </button>,
      )}

      <svg className={s.easingPreview} data-testid="easing-preview" viewBox={`0 ${top} 100 ${bottom - top}`} preserveAspectRatio="none">
        <polyline points={points} vectorEffect="non-scaling-stroke" />
      </svg>
    </div>
  );
}
