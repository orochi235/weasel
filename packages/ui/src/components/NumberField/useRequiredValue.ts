import { type RefObject, useLayoutEffect } from 'react';

/** The browser's own words, in its own language, for a required field left empty; `*` from one that has none. */
function missingMessage(doc: Document): string {
  const empty = doc.createElement('input');
  empty.required = true;
  return empty.validationMessage || '*';
}

/**
 * Holds `input` invalid while `missing`: a required field shows typed text that has committed no value, which the
 * native `required` passes though the form would submit an empty value.
 */
export function useRequiredValue(input: RefObject<HTMLInputElement | null>, missing: boolean): void {
  useLayoutEffect(() => {
    const el = input.current;
    if (!missing || el === null) return undefined;
    el.setCustomValidity(missingMessage(el.ownerDocument));
    return () => el.setCustomValidity('');
  }, [input, missing]);
}
