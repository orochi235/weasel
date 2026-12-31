import { useRef, type RefObject } from 'react';
import { useControlEdits } from '../../../useControlEdits';
import { pressedRangeIn } from '../../InlineRange/pressedRanges';
import type { PropertyNumberFieldProps } from '../controls/fieldTypes';

/** A value the field can show: a number, ±Infinity included, neither mixed nor a fallback for an unset field. */
export function isKnown(p: PropertyNumberFieldProps): p is PropertyNumberFieldProps & { value: number } {
  return !p.mixed && !p.unset && typeof p.value === 'number' && !Number.isNaN(p.value);
}

/** A number field's props as its slider and readout take them. */
export type SliderProps = PropertyNumberFieldProps & {
  /** A key step or a typed number, which is refused while a drag is under way. */
  onStep: (next: number) => void;
  /** Whether a pointer is down on the track, which refuses a key step before its drag has sent anything. */
  pressed: () => boolean;
  track: RefObject<HTMLInputElement | null>;
};

/** A slider's props with its drag and its steps as edits of one value, and a commit-only caller's drag drawn locally, so
 *  the controlled track follows the pointer. */
export function useSliderEdits(p: PropertyNumberFieldProps): SliderProps {
  const { onInput, onChange, onCancel } = p;
  const { shown, edits } = useControlEdits<number | null | undefined>(p.value, {
    onInput: onInput && ((next) => onInput(next as number)),
    onChange: (next) => onChange(next as number),
    onCancel,
  });
  const track = useRef<HTMLInputElement>(null);
  // An unset field draws a fallback, which landing on is still a change.
  const opts = { mixed: !isKnown(p) };
  const drag = edits.nested<number | null | undefined>(edits, () => edits.begin(undefined, opts));
  return {
    ...p, value: shown, track, pressed: () => pressedRangeIn(track.current) !== null,
    // A commit-only caller's drag draws its own value over the fallback.
    unset: p.unset && !(edits.active && !onInput),
    onInput: drag.onInput, onChange: drag.onChange, onCancel: drag.onCancel,
    onStep: (next) => edits.begin(undefined, opts)?.commit(next),
  };
}
