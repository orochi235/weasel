import { useLayoutEffect, useRef, useState, type FocusEvent } from 'react';
import { isEditableTarget } from '@weasel-js/routing';

const textOf = (field: Element): string => ('value' in field ? String(field.value) : field.textContent ?? '');

/** Which text field of the editor's holds typing the document has not taken. */
export interface FieldDraft {
  /** The editor's `onFocusCapture`. */
  onFocus(e: FocusEvent): void;
  /** Whether `target` is a text field whose text is not what it held when it took focus or was last settled. */
  in(target: EventTarget): boolean;
}

/** Tracks the focused text field against the two parts of the document its fields draw: either changing settles what it holds. */
export function useFieldDraft(document: unknown, beside: unknown): FieldDraft {
  const settled = useRef<{ field: Element; text: string } | null>(null);
  // Before paint and after the field has drawn what the document says.
  useLayoutEffect(() => {
    if (settled.current) settled.current.text = textOf(settled.current.field);
  }, [document, beside]);
  const [draft] = useState<FieldDraft>(() => ({
    onFocus({ target }) {
      settled.current = isEditableTarget(target) ? { field: target, text: textOf(target) } : null;
    },
    in: (target) => settled.current !== null && settled.current.field === target && textOf(settled.current.field) !== settled.current.text,
  }));
  return draft;
}
