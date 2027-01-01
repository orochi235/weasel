import { useCallback, useEffect, useRef, type RefObject } from 'react';
import { useLatest } from '@weasel-js/react';
import type { OptionKey } from '../../optionKey';
import { afterDispatch } from '../Checkbox/toggleFormReset';
import { nativeControlOf } from './nativeControl';

/** What {@link useSelectReset} reads, as the select last rendered. */
interface SelectResetOptions<T extends OptionKey> {
  /** The key the select holds, drawn or not. */
  storedKey: T | null;
  /** The key it draws and submits: none while mixed. */
  drawnKey: T | null;
  mixed: boolean | undefined;
  /** The key a reset gives back. */
  initialKey: T | null;
  /** The select refuses a change (it is shut), so a reset keeps what it draws. */
  refuses: boolean;
  /** Takes the reset's key: called once a reset went ahead, when that differs from the stored one. */
  onReset(key: T | null): void;
}

/**
 * A select's form reset, as `useToggleFormReset` is a checkbox's: the browser's own reset gives the native control the
 * key it is to submit, so form data read as `form.reset()` returns is right, and the select takes the change only once
 * every listener has had its say and none canceled it. An owner that declines the change keeps the drawn key submitted.
 * `dispatching` says whether a change reported now is React Aria's own answer to the reset.
 */
export function useSelectReset<T extends OptionKey>(trigger: RefObject<HTMLElement | null>, options: SelectResetOptions<T>): {
  dispatching(): boolean;
  cancel(): void;
} {
  const latest = useLatest(options);
  const reset = useRef<Event | null>(null);
  const pending = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const cancel = useCallback(() => {
    clearTimeout(pending.current);
    pending.current = undefined;
    reset.current = null;
  }, []);
  useEffect(() => {
    const root = trigger.current?.getRootNode();
    if (!root) return;
    // Heard in the capture phase at the root, so before React Aria's listener on the form.
    const onReset = (e: Event) => {
      const control = nativeControlOf(trigger.current);
      if (!control || e.target !== control.form) return;
      cancel();
      reset.current = e;
      const { drawnKey, initialKey, mixed, refuses } = latest.current;
      setNativeDefault(control, refuses || mixed ? drawnKey : initialKey);
      setNativeKey(control, drawnKey);
      pending.current = afterDispatch(() => {
        cancel();
        const after = nativeControlOf(trigger.current);
        if (!after || e.defaultPrevented) return;
        const now = latest.current;
        // Before the change is taken: an owner that takes it renders over this.
        setNativeKey(after, now.drawnKey);
        if (!now.refuses && now.initialKey !== now.storedKey) now.onReset(now.initialKey);
      });
    };
    root.addEventListener('reset', onReset, true);
    return () => {
      root.removeEventListener('reset', onReset, true);
      cancel();
    };
  }, [trigger, latest, cancel]);
  // An event's phase is 0 once its dispatch has ended.
  return { dispatching: () => reset.current !== null && reset.current.eventPhase !== 0, cancel };
}

/** The option that stands for `key`, or, for none or a key with no row, the empty placeholder React Aria puts first. */
function optionFor(select: HTMLSelectElement, key: OptionKey | null): HTMLOptionElement | undefined {
  return [...select.options].find((o) => o.value === String(key ?? '')) ?? select.options[0];
}

/** Has the browser's reset leave `control` on `key`. */
function setNativeDefault(control: HTMLSelectElement | HTMLInputElement, key: OptionKey | null): void {
  if (!('options' in control)) {
    control.defaultValue = String(key ?? '');
    return;
  }
  const target = optionFor(control, key);
  for (const option of control.options) option.defaultSelected = option === target;
}

function setNativeKey(control: HTMLSelectElement | HTMLInputElement, key: OptionKey | null): void {
  if (!('options' in control)) {
    control.value = String(key ?? '');
    return;
  }
  const option = optionFor(control, key);
  if (option) option.selected = true;
}
