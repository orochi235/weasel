import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, type RefObject } from 'react';
import { modifiersOf, type ToggleModifiers } from '../toggleModifiers';
import { useLatest } from '@weasel-js/react';

/**
 * Where a box's form reset is taken over by the set it is in: the selection a reset gives it, or `undefined` to keep
 * the one it draws. A box under one reports no reset of its own; the set reports one change for all of its boxes.
 */
export const ToggleResetOwnerContext = createContext<{ target: boolean | undefined } | null>(null);

/** What {@link useToggleFormReset} reads, as the box last rendered. */
export interface ToggleFormResetOptions {
  /** The selection the box draws. */
  checked: boolean;
  indeterminate: boolean;
  /** The selection a reset returns it to: `defaultSelected`, else its selection at mount. */
  initial: boolean;
  /** The box refuses a change (it is held), so a reset keeps what it draws. */
  refuses: boolean;
  /** Takes the reset's selection: called once a reset went ahead, when that differs from what the box draws. */
  onReset: (selected: boolean) => void;
  onChange: (selected: boolean, modifiers: ToggleModifiers) => void;
}

/** What {@link useToggleFormReset} gives the box. */
export interface ToggleFormReset {
  /** A reset of the box's form is being dispatched now: a change reported now comes from it. */
  dispatching(): boolean;
  /** A change after dispatch supersedes the pending reset. */
  cancel(): void;
}

/**
 * A checkbox-like input's form reset. The input's `defaultChecked` is kept at what a reset should give it (the reset's
 * selection, or what it draws while held), so the browser's own reset writes it as `form.reset()` returns, and form
 * data read then is right. The box takes the change only once the event has finished, after every listener (React's
 * delegated `onReset` included) has had its say, and not at all if one canceled it. An owner that declines the change
 * gets the box drawn as it says again.
 */
export function useToggleFormReset(input: RefObject<HTMLInputElement | null>, options: ToggleFormResetOptions): ToggleFormReset {
  const owner = useContext(ToggleResetOwnerContext);
  const latest = useLatest({ ...options, owner });
  const target = owner ? owner.target : options.refuses ? undefined : options.initial;
  const resetTo = target ?? options.checked;
  useLayoutEffect(() => {
    const el = input.current;
    if (el) holdDefault(el, resetTo, options.checked);
  });
  return useFormResetJob(input, (el, form) => el.form === form, (el) => {
    const now = latest.current;
    el.checked = now.checked;
    el.indeterminate = now.indeterminate;
    if (!now.owner && !now.refuses && now.initial !== now.checked) now.onReset(now.initial);
  }, (el, cancel) => {
    // A native reset can leave React’s tracked value equal to the next click’s value.
    let click: MouseEvent | undefined;
    const remember = (e: MouseEvent) => { click = e; };
    const change = () => {
      const now = latest.current;
      const selected = el.checked;
      cancel();
      el.checked = now.checked;
      el.indeterminate = now.indeterminate;
      if (!now.refuses) now.onChange(selected, modifiersOf(click));
    };
    el.addEventListener('click', remember, true);
    el.addEventListener('change', change);
    return () => {
      el.removeEventListener('click', remember, true);
      el.removeEventListener('change', change);
    };
  });
}

/** Owns the deferred reset report for a control or a group of controls. */
export function useFormResetJob<E extends HTMLElement>(
  root: RefObject<E | null>,
  matches: (el: E, target: EventTarget | null) => boolean,
  report: (el: E) => void,
  whilePending?: (el: E, cancel: () => void) => () => void,
): ToggleFormReset {
  const event = useRef<Event | null>(null);
  const pending = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const stopWatching = useRef<(() => void) | undefined>(undefined);
  const latest = useLatest({ matches, report, whilePending });
  const cancel = useCallback(() => {
    clearTimeout(pending.current);
    pending.current = undefined;
    stopWatching.current?.();
    stopWatching.current = undefined;
  }, []);
  useEffect(() => {
    const doc = root.current?.ownerDocument;
    if (!doc) return;
    const onReset = (e: Event) => {
      const el = root.current;
      if (!el || !latest.current.matches(el, e.target)) return;
      event.current = e;
      cancel();
      stopWatching.current = latest.current.whilePending?.(el, cancel);
      pending.current = afterDispatch(() => {
        cancel();
        event.current = null;
        if (!e.defaultPrevented && root.current === el && el.isConnected) latest.current.report(el);
      });
    };
    doc.addEventListener('reset', onReset, true);
    return () => {
      doc.removeEventListener('reset', onReset, true);
      event.current = null;
      cancel();
    };
  }, [root, latest, cancel]);
  return { dispatching: () => event.current !== null && event.current.eventPhase !== Event.NONE, cancel };
}

/**
 * Runs `then` once the event being dispatched has finished, whoever dispatched it. A microtask would not do: between
 * the listeners of an event the browser dispatches, microtasks run.
 */
export function afterDispatch(then: () => void): ReturnType<typeof setTimeout> {
  return setTimeout(then, 0);
}

/** Set what a reset gives `el`; a reset leaves the input no longer dirty, so a change to `defaultChecked` would move
 *  it, and it is held to what is drawn. */
function holdDefault(el: HTMLInputElement, resetTo: boolean, checked: boolean): void {
  el.defaultChecked = resetTo;
  el.checked = checked;
}
