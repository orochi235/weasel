import type { ControlEdits, HostCallbacks } from '@weasel-js/ui-input';
import { useControlEdits } from '../../useControlEdits';
import type { PlainSliderProps, Thumb } from './types';
import { useSliderHold, type SliderHold } from './useSliderHold';

/** A slider's hold, the edits of its thumb list under it, and its props with the list to draw in place of the caller's. */
export function useSliderEdits<T extends Thumb, P extends PlainSliderProps<T>>(given: P): {
  props: P;
  hold: SliderHold;
  /** Held, or with no edit callback to report to: no drag, key step, or press starts. */
  refuses: boolean;
  edits: ControlEdits<readonly T[]>;
} {
  const hold = useSliderHold(given);
  const held = hold.callbacks(given);
  const { onInput, onChange, onCancel, onRollback } = held;
  const refuses = hold.refuses || (!given.onInput && !given.onChange);
  // Every list the edits send is one they built, so the caller is handed an array of its own.
  const { shown: thumbs, edits } = useControlEdits<readonly T[]>(
    given.thumbs, { onInput, onChange, onCancel, onRollback } as HostCallbacks<readonly T[]>, { refuses },
  );
  return { props: { ...held, thumbs }, hold, refuses, edits };
}
