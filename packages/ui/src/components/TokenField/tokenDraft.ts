import { useRef, useState, type ClipboardEvent } from 'react';

/** What {@link useTokenDraft} reads. */
export interface TokenDraftArgs<T> {
  value: readonly T[];
  /** Adds `made` after the tokens of `value`. */
  append: (made: T[]) => void;
  create: (text: string) => T | undefined;
  maxItems: number;
  /** The most characters a token takes. Default: any number. */
  maxLength?: number;
  focusChip: (at: number) => void;
  /** Disabled or read-only: text makes no token. */
  held: boolean;
}

/** The text typed into a {@link TokenField}, and the adds that turn it into tokens. */
export function useTokenDraft<T>({ value, append, create, maxItems, maxLength = Infinity, focusChip, held }: TokenDraftArgs<T>) {
  const [draft, setDraft] = useState('');
  const composing = useRef(false);
  const full = value.length >= maxItems;

  /** Adds a token for each text that makes one while there is room, and returns the rest. `focused` while the text
   *  field keeps focus: filling the list disables the field, so focus moves to the last chip. */
  const add = (texts: readonly string[], focused: boolean): string[] => {
    const made: T[] = [];
    const left: string[] = [];
    for (const raw of texts) {
      const text = raw.trim();
      if (text === '') continue;
      const token = value.length + made.length < maxItems && text.length <= maxLength ? create(text) : undefined;
      if (token === undefined) left.push(text);
      else made.push(token);
    }
    if (made.length === 0) return left;
    append(made);
    if (focused && value.length + made.length >= maxItems) focusChip(value.length + made.length - 1);
    return left;
  };
  const commit = (focused: boolean): void => {
    if (draft.trim() !== '' && !full && !held) setDraft(add(draft.split(','), focused).join(', '));
  };
  // Pasted or composed text can hold commas, which end tokens as a typed one does. An input method's text is
  // split only once it is committed: a comma in its preedit may still be replaced or canceled.
  const type = (text: string, preedit = false): void => {
    if (held) return;
    if (preedit || composing.current || !text.includes(',')) { setDraft(text); return; }
    const parts = text.split(',');
    const tail = parts.pop()!;
    const left = add(parts, true);
    setDraft(left.length === 0 ? tail : [...left, tail.trimStart()].join(', '));
  };

  // The field's own `maxLength` would cut pasted text as one token, where each comma in it ends one.
  const paste = (e: ClipboardEvent<HTMLInputElement>): void => {
    const pasted = e.clipboardData.getData('text');
    if (held || maxLength === Infinity || !pasted.includes(',')) return;
    e.preventDefault();
    const { value: text, selectionStart, selectionEnd } = e.currentTarget;
    type(text.slice(0, selectionStart ?? text.length) + pasted.replace(/[\r\n]+/g, ' ') + text.slice(selectionEnd ?? text.length));
  };

  const composition = {
    onCompositionStart: (): void => { composing.current = true; },
    onCompositionEnd: (e: { currentTarget: { value: string } }): void => {
      composing.current = false;
      type(e.currentTarget.value);
    },
  };

  return { draft, full, commit, type, paste, composition };
}
