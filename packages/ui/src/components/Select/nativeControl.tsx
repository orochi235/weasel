import { useContext, useEffect, useLayoutEffect, type RefObject } from 'react';
import { FormContext, SelectStateContext, useSlottedContext } from 'react-aria-components';
import s from './Select.module.css';

/** The form control React Aria keeps for the select `trigger` is in: a hidden `<select>`, or past 300 rows an
 *  `<input>`. React Aria hands out no ref to it. */
export function nativeControlOf(trigger: HTMLElement | null): HTMLSelectElement | HTMLInputElement | null {
  return trigger?.closest(`.${s.select}`)?.querySelector<HTMLSelectElement | HTMLInputElement>(
    ':scope > [data-react-aria-prevent-focus] select, :scope > input',
  ) ?? null;
}

/**
 * When the browser may block a form's submit for its select, kept apart from whether the select is required, which
 * React Aria's one `isRequired` sets both of. It may not while the select is shut, since the user cannot answer it, nor
 * over a chosen row keyed `''`, which the control reads as its own empty placeholder. React Aria's
 * `validationBehavior='aria'` would also drop the caller's `validate` and `invalid` from the check.
 *
 * Rendered after the trigger in the select's React Aria component, whose own effects read the control's validity after
 * this has set it.
 */
export function NativeCheck({ triggerRef, required, behavior, shut, drawnKey }: {
  triggerRef: RefObject<HTMLElement | null>;
  required: boolean | undefined;
  /** The select's own `validationBehavior`, which its form's gives way to. */
  behavior: 'native' | 'aria' | undefined;
  /** Held or disabled. */
  shut: boolean;
  /** The key the select draws: none while mixed. */
  drawnKey: unknown;
}): null {
  const state = useContext(SelectStateContext);
  const formBehavior = useSlottedContext(FormContext)?.validationBehavior;
  const native = (behavior ?? formBehavior) !== 'aria';
  const answered = drawnKey === '' && state?.collection.getItem('')?.type === 'item';
  // React Aria draws the select once with no state, to read its rows.
  const live = state !== null;
  // Every commit: React Aria's state is new on each, and React rewrites `required` only as its own prop changes.
  useLayoutEffect(() => {
    const control = live ? nativeControlOf(triggerRef.current) : null;
    if (control) control.required = required === true && native && !shut && !answered;
  });
  // After React Aria's layout effect, which sets the message an `invalid` or a `validate` blocks the form with.
  useEffect(() => {
    if (live && shut) nativeControlOf(triggerRef.current)?.setCustomValidity('');
  });
  return null;
}
