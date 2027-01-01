import { forwardRef, useEffect, useMemo, useRef, useState, type ReactNode, type Ref } from 'react';
import { mergeRefs, useObjectRef } from 'react-aria';
import {
  Switch as RACSwitch,
  SwitchContext,
  useContextProps,
  type SwitchProps as RACSwitchProps,
} from 'react-aria-components';
import type { HoldProps } from '../Disabled';
import { useRacHeldRef, useRacHold } from '../Disabled/racHold';
import { shows, useFieldControl } from '../Field/fieldSemantics';
import { modifiersOf, type ToggleModifiers } from '../toggleModifiers';
import { useToggleFormReset } from '../Checkbox/toggleFormReset';
import s from './Switch.module.css';

/**
 * Props for {@link Switch}, on top of React Aria's `Switch` props. The label
 * is passed as children.
 */
export type SwitchProps = Omit<RACSwitchProps, 'children' | 'className' | 'isDisabled' | 'isReadOnly' | 'onChange'> & HoldProps & {
  children?: ReactNode;
  /** Called with the new state and the keys held as it changed, so a list of switches can solo on Alt. */
  onChange?: (isSelected: boolean, modifiers: ToggleModifiers) => void;
  className?: string;
  /** Drawn and announced as neither on nor off, as a mixed selection is, which a screen reader hears as a mixed
   *  checkbox since a switch has no such state; a click turns it on. */
  indeterminate?: boolean;
  /** Receives the `<label>` the switch is drawn in. `ref` reaches the `<input>`. */
  rootRef?: Ref<HTMLLabelElement>;
};

/**
 * On/off toggle wrapping React Aria's Switch, skinned against the `--wzl-*`
 * tokens. Use for a setting that takes effect immediately; use `Checkbox`
 * for one that is submitted with a form.
 *
 * With no children and no `aria-label`, it takes its name, description and
 * error from a `Field` around it.
 *
 * `ref` forwards to the `<input>`; `rootRef` to the `<label>`.
 *
 * Bound to a setting of how a view looks, it should outlive a reload: declare a boolean pref and spread
 * `usePrefToggle(store, path)` (`@weasel-js/prefs/react`) onto it rather than holding the state yourself.
 */
export const Switch = forwardRef(function Switch(
  given: SwitchProps,
  ref: Ref<HTMLInputElement>,
) {
  // A SwitchContext is merged here, not in RACSwitch, so a selection it gives reaches the state held below.
  const [props, contextLabel] = useContextProps(given, null, SwitchContext);
  const { rest: { children, className, rootRef, inputRef, onChange, onClickCapture, indeterminate = false, isSelected, defaultSelected = false, ...rest }, access, rac, wrap } = useRacHold(props);
  const label = useObjectRef(useMemo(() => mergeRefs(rootRef, contextLabel), [rootRef, contextLabel]));
  // Held here rather than by React Aria, whose own flip would turn a mixed switch held selected off.
  const [own, setOwn] = useState(defaultSelected);
  const selected = isSelected ?? own;
  const input = useObjectRef(useMemo(() => mergeRefs(ref, inputRef), [ref, inputRef]));
  useRacHeldRef(input, access);
  // React Aria resets the switch from inside the reset event, before a listener can cancel it; this takes the reset
  // once it has gone ahead instead, as Checkbox does, and React Aria's report of it is dropped below.
  const [initial] = useState(props.defaultSelected ?? props.isSelected ?? false);
  const reset = useToggleFormReset(input, {
    checked: selected,
    indeterminate,
    initial,
    refuses: access.state !== 'enabled',
    onReset: (next) => {
      setOwn(next);
      onChange?.(next, modifiersOf(undefined));
    },
    onChange: (on, modifiers) => {
      const next = indeterminate || on;
      setOwn(next);
      onChange?.(next, modifiers);
    },
  });
  // ARIA gives `switch` no mixed state, so a mixed one speaks as a checkbox. React Aria writes no aria-checked, and
  // writes its role only when the role it renders changes, so neither is put back under this.
  useEffect(() => {
    const el = input.current;
    if (!el) return;
    el.indeterminate = indeterminate;
    if (indeterminate) {
      el.setAttribute('role', 'checkbox');
      el.setAttribute('aria-checked', 'mixed');
    } else {
      el.setAttribute('role', 'switch');
      el.removeAttribute('aria-checked');
    }
  }, [indeterminate, input]);
  // React Aria reports the new state alone; the click that changes it passes the label first, carrying its keys.
  const mods = useRef<ToggleModifiers>(modifiersOf(undefined));
  // A switch has no invalid state to show, so the field's error only describes it.
  const { 'aria-invalid': _invalid, ...field } = useFieldControl({ ...rest, 'aria-describedby': rac['aria-describedby'], labeled: shows(children) });
  return wrap(
    <RACSwitch
      {...rest}
      {...rac}
      {...field}
      slot={null}
      isSelected={selected}
      ref={label}
      inputRef={input}
      {...(indeterminate ? { 'data-indeterminate': '' } : {})}
      onClickCapture={(e) => {
        mods.current = modifiersOf(e);
        onClickCapture?.(e);
      }}
      onChange={(on) => {
        if (reset.dispatching()) return;
        reset.cancel();
        // A click clears the native mixed state, which only a change of `indeterminate` would set again.
        if (input.current) input.current.indeterminate = indeterminate;
        const next = indeterminate || on;
        setOwn(next);
        onChange?.(next, mods.current);
        mods.current = modifiersOf(undefined);
      }}
      className={[s.switch, className].filter(Boolean).join(' ')}
    >
      <span className={s.track}>
        <span className={s.thumb} />
      </span>
      {shows(children) && <span className={s.label}>{children}</span>}
    </RACSwitch>,
  );
});
