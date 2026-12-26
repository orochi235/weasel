import { createContext, useContext, useEffect, useLayoutEffect, useRef, type RefObject } from 'react';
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
}

/** What {@link useToggleFormReset} gives the box. */
export interface ToggleFormReset {
  /** A reset of the box's form is being dispatched now: a change reported now comes from it. */
  dispatching(): boolean;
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
  const dispatching = useRef<Event | null>(null);
  useEffect(() => {
    const doc = input.current?.ownerDocument;
    if (!doc) return;
    // Heard in the capture phase at the document, so before any listener on the form, React Aria's own included.
    const onReset = (e: Event) => {
      if (e.target !== input.current?.form) return;
      dispatching.current = e;
      afterDispatch(() => {
        if (dispatching.current === e) dispatching.current = null;
        if (e.defaultPrevented) return;
        const now = latest.current;
        if (!now.owner && !now.refuses && now.initial !== now.checked) now.onReset(now.initial);
        // Draw what the box says, for an owner that declined: one that took the change renders it over this.
        const el = input.current;
        if (!el) return;
        el.checked = now.checked;
        el.indeterminate = now.indeterminate;
      });
    };
    doc.addEventListener('reset', onReset, true);
    return () => doc.removeEventListener('reset', onReset, true);
  }, [input, latest]);
  return { dispatching: () => dispatching.current !== null };
}

/**
 * Runs `then` once the event being dispatched has finished, whoever dispatched it. A microtask would not do: between
 * the listeners of an event the browser dispatches, microtasks run.
 */
export function afterDispatch(then: () => void): void {
  setTimeout(then, 0);
}

/** Set what a reset gives `el`; a reset leaves the input no longer dirty, so a change to `defaultChecked` would move
 *  it, and it is held to what is drawn. */
function holdDefault(el: HTMLInputElement, resetTo: boolean, checked: boolean): void {
  el.defaultChecked = resetTo;
  el.checked = checked;
}
