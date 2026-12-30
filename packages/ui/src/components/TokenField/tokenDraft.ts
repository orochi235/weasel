import { useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { activeNear } from '../../focusNear';
import { useEditTarget } from '../../editTarget';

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
  /** The text field, whose caret a split puts at the start of what remains. */
  input: RefObject<HTMLInputElement | null>;
}

/** How a change to the text field's text came about. */
export interface TextChange {
  /** An input method's preedit, still open to change. */
  preedit?: boolean;
  /** Typed at the keyboard, rather than pasted, dropped or composed: held to `maxLength` as it grows. */
  typed?: boolean;
  /** Where the caret stands in the new text. */
  caret?: number | null;
}

/** The comma-separated segment of `text` holding position `at`. */
function segmentAt(text: string, at: number): string {
  const start = text.lastIndexOf(',', at - 1) + 1;
  const end = text.indexOf(',', at);
  return text.slice(start, end < 0 ? text.length : end);
}

/**
 * The text typed into a {@link TokenField}, and the adds that turn it into tokens. `type` is the one place text
 * becomes tokens as it changes: each comma in it, typed, pasted or composed, ends one. `maxLength` holds each token,
 * not the whole text: typing cannot grow a segment past it, and a longer one that arrives otherwise stays in the
 * field and makes no token.
 */
export function useTokenDraft<T>({ value, append, create, maxItems, maxLength = Infinity, focusChip, held, input }: TokenDraftArgs<T>) {
  const [draft, setDraft] = useState('');
  const composing = useRef(false);
  /** Text a blur during a composition left to commit once the composition ends. */
  const blurred = useRef(false);
  const caret = useRef<number | null>(null);
  const full = value.length >= maxItems;

  useLayoutEffect(() => {
    const at = caret.current;
    caret.current = null;
    const el = input.current;
    if (at !== null && el && activeNear(el) === el) el.setSelectionRange(at, at);
  });

  /** For each text, `null` once it is a token or empty, else the trimmed text kept in the field: a token is made for
   *  each that makes one while there is room. `focused` while the text field keeps focus: filling the list disables
   *  the field, so focus moves to the last chip. */
  const add = (texts: readonly string[], focused: boolean): (string | null)[] => {
    const made: T[] = [];
    const kept = texts.map((raw): string | null => {
      const text = raw.trim();
      if (text === '') return null;
      const token = value.length + made.length < maxItems && text.length <= maxLength ? create(text) : undefined;
      if (token === undefined) return text;
      made.push(token);
      return null;
    });
    if (made.length > 0) {
      append(made);
      if (focused && value.length + made.length >= maxItems) focusChip(value.length + made.length - 1);
    }
    return kept;
  };
  const commit = (text: string, focused: boolean): void => {
    if (text.trim() !== '' && !full && !held) setDraft(add(text.split(','), focused).filter((t) => t !== null).join(', '));
  };
  const show = (text: string, at: number | null): string => {
    caret.current = text === draft ? null : at;
    setDraft(text);
    return text;
  };
  /** Takes the field's new text and returns the draft it leaves. An input method's text is split only once it is
   *  committed: a comma in its preedit may still be replaced or canceled. */
  const type = (text: string, { preedit = false, typed = false, caret: at = null }: TextChange = {}): string => {
    if (held) return draft;
    if (typed && maxLength !== Infinity && at !== null) {
      const segment = segmentAt(text, at);
      if (segment.trim().length > maxLength && !draft.split(',').includes(segment)) return draft;
    }
    if (preedit || composing.current || !text.includes(',')) return show(text, null);
    const parts = text.split(',');
    const tail = parts.pop()!;
    const kept = add(parts, true);
    // The caret goes to the start of what remains of its segment, or of the first text kept after it.
    const caretSegment = at === null ? parts.length : text.slice(0, at).split(',').length - 1;
    const pieces: string[] = [];
    let next: number | null = null;
    let length = 0;
    const keep = (piece: string, index: number, offset = 0): void => {
      if (pieces.length > 0) length += 2;
      if (next === null && index >= caretSegment) next = length + offset;
      pieces.push(piece);
      length += piece.length;
    };
    kept.forEach((piece, i) => { if (piece !== null) keep(piece, i); });
    const rest = pieces.length === 0 ? tail : tail.trimStart();
    const intoTail = at === null ? 0 : Math.max(0, at - (text.length - rest.length));
    keep(rest, parts.length, caretSegment === parts.length ? intoTail : 0);
    return show(pieces.join(', '), at === null ? null : next);
  };

  const composition = {
    onCompositionStart: (): void => { composing.current = true; },
    onCompositionEnd: (e: { currentTarget: { value: string } }): void => {
      composing.current = false;
      const text = e.currentTarget.value;
      // A blur during the composition commits the text once the input method has settled it, every comma in it
      // ending a token as `type` would end it.
      if (blurred.current) {
        blurred.current = false;
        show(text, null);
        commit(text, false);
      } else type(text);
    },
  };
  /** Leaving the field commits its text, or, mid-composition, waits for the composition to end. */
  const blur = (): void => {
    if (composing.current) blurred.current = true;
    else commit(draft, false);
  };

  useEditTarget(() => {
    if (!composing.current) commit(draft, false);
    blurred.current = false;
    setDraft('');
  });

  return { draft, full, commit: (focused: boolean) => commit(draft, focused), type, blur, composition };
}
