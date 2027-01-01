import { useRef, useState } from 'react';
import { useDebouncedText } from '../../useDebouncedText';
import { useTextDraft, type TextDraftTarget } from '../../useTextDraft';
import type { EntryId, EntryList, WriteEntries } from '../../entryIds';
import type { PendingFocus } from './listEntries';

/**
 * The draft of the text entry being typed in, held like every other typed field's until blur, Enter or a rest.
 * `typed` is the list with the draft in it: an edit to the list as a whole starts from it and goes through
 * `write`, which drops the draft so the edit lands as one change. A draft belongs to the entry it began on: moving
 * to another entry commits it there first. A list changed by its owner under an open draft carries the draft along
 * with its entry, and drops it when the entry is gone, was rewritten, or cannot be told from others like it.
 * `held`, the list takes no typing, and a draft from before neither shows nor commits.
 */
export function useEntryDraft<T>(entries: EntryList<T, PendingFocus>, write: WriteEntries<T, PendingFocus>, { onInput, inputWaitMs, onCancel, held, settleWhenIdle }: Pick<TextDraftTarget, 'onCancel' | 'held' | 'settleWhenIdle'> & {
  onInput?: (next: readonly T[]) => void;
  inputWaitMs?: number;
}) {
  const { value, ids } = entries;
  const [id, setId] = useState<EntryId | null>(null);
  const at = id === null ? -1 : ids.indexOf(id);
  const put = (text: string): T[] => value.map((v, j) => (j === at ? (text as T) : v));
  const text = at < 0 ? '' : (value[at] as string);
  const typingAt = useRef<number | null>(null);
  const preview = (next: string): void => {
    const index = typingAt.current ?? at;
    if (index >= 0) onInput?.(value.map((entry, i) => i === index ? next as T : entry));
  };
  const timed = useDebouncedText(text, preview, inputWaitMs ?? 0);
  const waits = onInput !== undefined && (inputWaitMs ?? 0) > 0;
  const edit = useTextDraft({
    value: text,
    onInput: onInput && (waits ? timed.type : preview),
    onCancel: () => { timed.flush(); onCancel?.(); },
    onChange: (next) => { timed.flush(); write(put(next), ids); },
    settleWhenIdle,
    held,
  });
  const [seen, setSeen] = useState(entries);
  if (seen.value !== value) {
    setSeen(entries);
    if (edit.draft !== null && id !== null) {
      const was = seen.value[seen.ids.indexOf(id)];
      const same = value[at] === was ? !entries.byPlace.has(id) : value[at] === edit.began() || (onInput !== undefined && value[at] === edit.draft);
      if (at < 0 || !same) edit.drop();
    }
  }
  const settle = (): void => { timed.flush(); edit.settle(); };
  const typed = edit.draft === null || at < 0 ? value : put(edit.draft);
  return {
    typed,
    shown: (i: number): string => (i === at ? edit.shown : (value[i] as string)),
    focus: (i: number): void => {
      if (i === at) return;
      settle();
      setId(ids[i]!);
    },
    type: (i: number, text: string): void => {
      if (i === at) {
        edit.type(text);
        return;
      }
      settle();
      setId(ids[i]!);
      typingAt.current = i;
      edit.type(text, value[i] as string);
      typingAt.current = null;
    },
    settle,
    keyDown: edit.keyDown,
    write: ((next, nextIds, focus) => {
      edit.drop();
      write(next, nextIds, focus);
    }) satisfies WriteEntries<T, PendingFocus>,
  };
}
