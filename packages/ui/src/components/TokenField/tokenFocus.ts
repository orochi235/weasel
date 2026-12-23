import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { arrowDir } from '@weasel-js/ui-input';

/** Where focus goes once the field has rendered an edit: a chip by index, or the text field. */
export type TokenFocusRequest = number | 'input';

/** What takes a chip's action and focus. */
const ACTION = 'button, a[href], [role="button"], [tabindex="0"]';

/** A chip's focusable part: the label that takes its action, not its remove button, or the chip itself when it
 *  has no remove button and is the action. */
export function labelOf(chip: HTMLElement | null | undefined): HTMLElement | null {
  if (chip == null) return null;
  return chip.matches(ACTION) ? chip : chip.querySelector<HTMLElement>('[role="button"], [tabindex="0"]');
}

/** What a key on a focused chip does: move focus or the chip itself one place, or remove the chip. */
export type ChipKey = { kind: 'focus' | 'move'; by: -1 | 1 } | { kind: 'remove' };

/** The {@link ChipKey} a key press means: Left and Right move focus, with Alt the chip, mirrored under `'rtl'`;
 *  Backspace and Delete remove. An arrow with Meta or Control is left to the browser and the app. */
export function chipKey(
  e: { key: string; altKey: boolean; metaKey?: boolean; ctrlKey?: boolean }, dir: 'ltr' | 'rtl' = 'ltr',
): ChipKey | null {
  const by = e.metaKey === true || e.ctrlKey === true ? 0 : arrowDir(e.key, { orientation: 'horizontal', dir });
  if (by !== 0) return { kind: e.altKey ? 'move' : 'focus', by };
  return e.key === 'Backspace' || e.key === 'Delete' ? { kind: 'remove' } : null;
}

/** Text that ends a token as it is typed. */
const SEPARATORS = new Set(['Enter', ',']);

/** What a key in the text field holding `draft` does: add the typed token, go back to the last chip, or nothing, with
 *  the key swallowed. Null leaves the key to the field. */
export function fieldKey(
  e: Pick<KeyboardEvent<HTMLInputElement>, 'key' | 'metaKey' | 'ctrlKey' | 'currentTarget'>, draft: string, dir: 'ltr' | 'rtl',
): 'add' | 'back' | 'swallow' | null {
  // A comma is never text: typed into an empty field it would become the next token. Enter there is left alone.
  if (SEPARATORS.has(e.key) && (e.key !== 'Enter' || draft.trim() !== '')) return draft.trim() === '' ? 'swallow' : 'add';
  if (e.currentTarget.selectionStart !== 0 || e.currentTarget.selectionEnd !== 0) return null;
  if (e.key === 'Backspace') return draft === '' ? 'back' : null;
  return !e.metaKey && !e.ctrlKey && arrowDir(e.key, { orientation: 'horizontal', dir }) === -1 ? 'back' : null;
}

/** Refs for each chip and the text field, and a request that moves focus once an edit has rendered. */
export function useTokenFocus() {
  const chips = useRef<(HTMLElement | null)[]>([]);
  const input = useRef<HTMLInputElement | null>(null);
  const [at, request] = useState<TokenFocusRequest | null>(null);

  useEffect(() => {
    if (at === null) return;
    if (at === 'input') input.current?.focus();
    else (labelOf(chips.current[at]) ?? input.current)?.focus();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- consumes a one-shot focus request once its edit has committed
    request(null);
  }, [at]);

  return { chips, input, request };
}
