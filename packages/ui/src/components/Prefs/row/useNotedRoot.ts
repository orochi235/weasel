import { useMemo, useRef, type RefObject } from 'react';
import { useControlAccess } from '../../Disabled';
import type { FormFocus } from '../form/FormFocus';
import type { SelectionRoot } from '../schemaReads/selection';
import { useFormNotes, type FormNotes, type PrefPlaceProps } from '../form/useFormNotes';

/** A form's notes, and what its root and its {@link FormFocus} take so that focus outlives the row that had it. For a form
 *  bound to neither a scope nor a layer the root is `selection` as given. */
export function useNotedRoot(props: PrefPlaceProps, selection: SelectionRoot): {
  notes: FormNotes | undefined;
  root: SelectionRoot;
  focus: RefObject<FormFocus | null>;
  leftFrom: RefObject<string | null>;
} {
  const leftFrom = useRef<string | null>(null);
  const focus = useRef<FormFocus>(null);
  const notes = useFormNotes(props, (path) => { leftFrom.current = path; }, useControlAccess().state === 'enabled');
  const isNoted = notes !== undefined;
  const root = useMemo((): SelectionRoot => (isNoted ? { ...selection, tabIndex: -1, onKeyDown: (e) => focus.current?.tabFrom(e), onBlur: () => focus.current?.left() } : selection), [isNoted, selection]);
  return { notes, root, focus, leftFrom };
}
