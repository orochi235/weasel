import { useLayoutEffect, useRef, useState, type FocusEvent } from 'react';
import { isEditableTarget } from '@weasel-js/core';
import type { SchemaRoot } from '@weasel-js/prefs/edit';

const textOf = (field: Element): string => ('value' in field ? String(field.value) : field.textContent ?? '');

/** Which text field of the editor's holds typing the document has not taken. */
export interface FieldDraft {
  /** The editor's `onFocusCapture`. */
  onFocus(e: FocusEvent): void;
  /** Whether `target` is a text field whose text is not what it held when it took focus or the document last changed. */
  in(target: EventTarget): boolean;
}

/** Tracks the focused text field against the document's `root` and `catalog`: one of them changing settles what it holds. */
export function useFieldDraft(root: SchemaRoot, catalog: SchemaRoot | undefined): FieldDraft {
  const settled = useRef<{ field: Element; text: string } | null>(null);
  // Before paint and after the field has drawn what the document says.
  useLayoutEffect(() => {
    if (settled.current) settled.current.text = textOf(settled.current.field);
  }, [root, catalog]);
  const [draft] = useState<FieldDraft>(() => ({
    onFocus({ target }) {
      settled.current = isEditableTarget(target) ? { field: target, text: textOf(target) } : null;
    },
    in: (target) => settled.current !== null && settled.current.field === target && textOf(settled.current.field) !== settled.current.text,
  }));
  return draft;
}
