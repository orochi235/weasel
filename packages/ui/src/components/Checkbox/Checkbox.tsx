import { useObjectRef } from 'react-aria';
import {
  forwardRef,
  useEffect,
  useState,
  type FocusEventHandler,
  type ReactNode,
  type Ref,
} from 'react';
import { useLatest } from '@weasel-js/react';
import shared from './box.module.css';
import s from './Checkbox.module.css';
import type { HoldProps } from '../Disabled';
import { useNativeHold } from '../Disabled/nativeHold';
import { shows, useFieldControl } from '../Field/fieldSemantics';
import { modifiersOf, type ToggleModifiers } from '../toggleModifiers';

/** Props for {@link Checkbox}. The label is passed as children. */
export type CheckboxProps = HoldProps & {
  children?: ReactNode;
  className?: string;
  /** Controlled selection. */
  isSelected?: boolean;
  /** Initial selection when uncontrolled. */
  defaultSelected?: boolean;
  /** Called with the new state and the keys held as it changed, so a list of switches can solo on Alt. */
  onChange?: (isSelected: boolean, modifiers: ToggleModifiers) => void;
  /** Draws the mixed mark; the input's `indeterminate` is set to match. */
  indeterminate?: boolean;
  /** The box is drawn and announced as invalid. */
  invalid?: boolean;
  required?: boolean;
  name?: string;
  value?: string;
  id?: string;
  autoFocus?: boolean;
  onFocus?: FocusEventHandler<HTMLInputElement>;
  onBlur?: FocusEventHandler<HTMLInputElement>;
  'aria-label'?: string;
  'aria-labelledby'?: string;
  'aria-describedby'?: string;
  /** Receives the `<label>` the box and its text sit in. `ref` reaches the `<input>`. */
  rootRef?: Ref<HTMLLabelElement>;
};

/**
 * Single checkbox: a native `<input type="checkbox">` inside a `<label>`, the
 * box drawn by the shared checkbox skin. Supports indeterminate via
 * `indeterminate`. The label is supplied as children; with none, and no
 * `aria-label`, it takes its name, description and error from a `Field`
 * around it.
 *
 * `ref` forwards to the `<input>`; `rootRef` to the `<label>`.
 *
 * Bound to a setting of how a view looks, it should outlive a reload: declare a boolean pref and spread
 * `usePrefToggle(store, path)` (`@weasel-js/prefs/react`) onto it rather than holding the state yourself.
 */
export const Checkbox = forwardRef(function Checkbox(
  props: CheckboxProps,
  ref: Ref<HTMLInputElement>,
) {
  const {
    children,
    className,
    isSelected,
    defaultSelected = false,
    onChange: report,
    indeterminate = false,
    disabled,
    disabledReason,
    readOnly,
    readOnlyReason,
    invalid,
    required,
    rootRef,
    ...own
  } = props;
  const labeled = shows(children);
  const field = useFieldControl({ ...own, labeled });
  const rest = { ...own, ...field };
  const hold = useNativeHold({ disabled, disabledReason, readOnly, readOnlyReason, 'aria-describedby': rest['aria-describedby'] });
  const { onChange } = hold.callbacks({ onChange: report });
  const [uncontrolled, setUncontrolled] = useState(defaultSelected);
  const checked = isSelected ?? uncontrolled;
  const input = useObjectRef(ref);
  useEffect(() => {
    if (input.current) input.current.indeterminate = indeterminate;
  });
  // A form reset goes back to the first selection, as React Aria's toggle does: `defaultSelected`, else the
  // selection at mount.
  const [initial] = useState(props.defaultSelected ?? isSelected ?? false);
  const latest = useLatest({ checked, indeterminate, controlled: isSelected !== undefined, refuses: hold.refuses, onChange });
  useEffect(() => {
    const form = input.current?.form;
    if (!form) return;
    const onReset = (e: Event) => {
      if (e.defaultPrevented) return;
      const now = latest.current;
      if (!now.refuses && initial !== now.checked) {
        if (!now.controlled) setUncontrolled(initial);
        now.onChange?.(initial, modifiersOf(undefined));
      }
      // The browser writes the input's default only after this event, and React writes `checked` again only when
      // something renders: so put back what the box draws, for an owner that declined or a hold that refused.
      setTimeout(() => {
        const el = input.current;
        if (!el) return;
        el.checked = latest.current.checked;
        el.indeterminate = latest.current.indeterminate;
      }, 0);
    };
    form.addEventListener('reset', onReset);
    return () => form.removeEventListener('reset', onReset);
  });
  return hold.wrap(
    <label
      ref={rootRef}
      className={[s.checkbox, className].filter(Boolean).join(' ')}
      data-disabled={hold.access.state === 'disabled' || undefined}
    >
      <input
        {...rest}
        ref={input}
        type="checkbox"
        className={shared.checkbox}
        checked={checked}
        {...hold.attrs}
        data-disabled={undefined}
        // A box the user may not change must not block a submit, as a natively disabled one does not; it is still
        // announced as required.
        required={required && !hold.refuses}
        aria-required={required || undefined}
        aria-invalid={invalid || field['aria-invalid']}
        onChange={(e) => {
          // A click clears `indeterminate`, and the effect only puts it back if something renders.
          e.target.indeterminate = indeterminate;
          if (isSelected === undefined && !hold.refuses) setUncontrolled(e.target.checked);
          onChange?.(e.target.checked, modifiersOf(e.nativeEvent as MouseEvent));
        }}
      />
      {labeled && <span className={s.label}>{children}</span>}
    </label>,
  );
});
