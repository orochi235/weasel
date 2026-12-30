import { type RefObject, useLayoutEffect, useRef } from 'react';

/** The browser's own words, in its own language, for a required field left empty; `*` from one that has none. */
function missingMessage(doc: Document): string {
  const empty = doc.createElement('input');
  empty.required = true;
  return empty.validationMessage || '*';
}

/** Reads a caller's error even when the input itself is barred from validation. */
function callerMessage(el: HTMLInputElement): string | undefined {
  if (!el.validity.customError) return '';
  if (el.validationMessage) return el.validationMessage;
  const { readOnly, disabled } = el;
  try {
    if (readOnly) el.readOnly = false;
    if (disabled) el.disabled = false;
    return el.validationMessage || undefined;
  } finally {
    if (readOnly) el.readOnly = true;
    if (disabled) el.disabled = true;
  }
}

/**
 * Holds `input` invalid while `missing`: a required field shows typed text that has committed no value, which the
 * native `required` passes though the form would submit an empty value.
 *
 * The caller holding the input through `ref` may set a message of its own, and the input has one slot for both. So
 * this input's `setCustomValidity` is shadowed while the hook holds it: the caller's message, while it has one, wins,
 * the missing-value message shows only while the caller has none, and neither one's clear removes the other's.
 */
export function useRequiredValue(input: RefObject<HTMLInputElement | null>, missing: boolean): void {
  const held = useRef(missing);
  /** Writes the input's one custom-validity slot from both owners' messages; null while no input is held. */
  const write = useRef<(() => void) | null>(null);
  useLayoutEffect(() => {
    const el = input.current;
    if (el === null) return undefined;
    const native = Object.getPrototypeOf(el).setCustomValidity as (message: string) => void;
    const own = Object.getOwnPropertyDescriptor(el, 'setCustomValidity');
    let caller = callerMessage(el);
    const fill = () => {
      // A disabled fieldset can hide an error the caller set before this hook ran.
      caller ??= callerMessage(el);
      if (caller !== undefined) native.call(el, caller || (held.current ? missingMessage(el.ownerDocument) : ''));
    };
    write.current = fill;
    Object.defineProperty(el, 'setCustomValidity', {
      configurable: true,
      writable: true,
      value: (message: string) => {
        caller = String(message);
        fill();
      },
    });
    fill();
    return () => {
      write.current = null;
      if (own) Object.defineProperty(el, 'setCustomValidity', own);
      else delete (el as Partial<Pick<HTMLInputElement, 'setCustomValidity'>>).setCustomValidity;
      if (caller !== undefined) native.call(el, caller);
    };
  }, [input]);
  useLayoutEffect(() => {
    held.current = missing;
    write.current?.();
  }, [missing]);
}
