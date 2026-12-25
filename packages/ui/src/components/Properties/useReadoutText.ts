import { useLayoutEffect, useRef, useState } from 'react';

/** The text typed into a slider's readout, from the first keystroke to the one callback that ends it. */
export interface ReadoutText {
  /** What has been typed into the box, or null where it shows the value: focusing is no edit, so a focused box with
   *  nothing typed still follows the value. */
  draft: string | null;
  type: (text: string) => void;
  /** Ends the typing as left: sent where it reads as another value, else canceled. Nothing where nothing was typed. */
  leave: () => void;
  /** Ends the typing with nothing to keep. */
  cancel: () => void;
  /** Ends the typing in a step from it to `next`. */
  step: (next: number) => void;
}

/**
 * A readout's typing as one edit of the table in `docs/conventions.md` ("Edit callbacks"), drawn in the box alone until
 * it is left. `shown` is `value` as the box shows it, and `read` answers the value typed text stands for, NaN for none.
 * Typing still held at unmount is left as a blur leaves it, as a `UnitField`'s is.
 */
export function useReadoutText({ value, shown, read, refuses, onChange, onCancel, onClear }: {
  value: number;
  shown: string;
  read: (typed: string) => number;
  refuses: boolean;
  onChange: (next: number) => void;
  onCancel?: () => void;
  onClear?: () => void;
}): ReadoutText {
  const [draft, setDraft] = useState<string | null>(null);
  // What has been typed and not yet ended, read by a blur in the same event as the key that ended it.
  const typed = useRef<string | null>(null);
  if (refuses && draft !== null) setDraft(null);

  const take = (): string | null => {
    const text = typed.current;
    typed.current = null;
    setDraft(null);
    return text;
  };
  const cancel = () => {
    if (take() !== null) onCancel?.();
  };
  const leave = () => {
    const text = take();
    if (text === null) return;
    const next = read(text);
    if (onClear && text.trim() === '') onClear();
    // Text that still reads as shown is no edit: the readout rounds.
    else if (text === shown || Number.isNaN(next) || next === value) onCancel?.();
    else onChange(next);
  };
  const step = (next: number) => {
    if (take() !== null && next === value) onCancel?.();
    else onChange(next);
  };

  const ending = useRef(leave);
  // Each render while the box is being edited, and none while it only follows a drag.
  const editing = draft === null ? null : leave;
  useLayoutEffect(() => {
    ending.current = leave;
    if (refuses && typed.current !== null) cancel();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editing, refuses]);
  // React sends no blur for an input it removes.
  useLayoutEffect(() => () => ending.current(), []);

  return {
    draft, leave, cancel, step,
    type: (text) => {
      typed.current = text;
      setDraft(text);
    },
  };
}
