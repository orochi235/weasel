import { accessMatch } from './access';
import { entriesAt } from './entries';
import type { MenuEntry } from './entries';
import { firstRow, keyStep, type KeyEffect, type MenuStack } from './keys';
import type { MenuDirection } from './placement';
import { isOneChar } from '@weasel-js/registry';
import { EMPTY_TYPEAHEAD, typeaheadSearching, type TypeaheadBuffer } from '@weasel-js/ui-input';
import { typeaheadStep } from './typeahead';

export interface KeyPlan {
  stack: MenuStack;
  typed: TypeaheadBuffer;
  effect: KeyEffect;
}

/** What one key does to an open menu: navigation, then an access letter, then typeahead. A character typed
 *  mid-search, space included, extends the search while the search still finds a row; one that finds none ends the
 *  search and goes on as with none, starting a search of its own. A repeated Enter or Space is the menu's and does
 *  nothing unless it extends a search. `null` when the key is none of the menu's. `stack` is the same array when nothing moved. */
export function planKey(
  root: readonly MenuEntry[],
  stack: MenuStack,
  typed: TypeaheadBuffer,
  key: string,
  now: number,
  dir: MenuDirection = 'ltr',
  /** The key is a held key's auto-repeat. */
  repeat = false,
): KeyPlan | null {
  const level = stack.length - 1;
  const rows = entriesAt(root, stack, level);
  const given = typed;
  if (isOneChar(key) && typeaheadSearching(typed, now)) {
    const extended = typeahead(rows, stack, typed, key, now);
    if (extended.found) return extended.plan;
    // A search the key does not extend is over: the key goes on as with no search, a typeahead of its own included.
    typed = EMPTY_TYPEAHEAD;
  }
  // A held Enter or Space that opened the menu, or chose, opened or edited a row, goes on to none: a repeat is text
  // where it extends a search, and otherwise does nothing.
  if (repeat && (key === 'Enter' || key === ' ')) return { stack, typed: given, effect: { kind: 'none' } };
  const r = keyStep(root, stack, key, dir);
  if (r.handled) {
    return { stack: r.stack, typed: r.stack !== stack ? EMPTY_TYPEAHEAD : typed, effect: r.effect };
  }
  if (!isOneChar(key) || key === ' ') return null;
  const letter = accessMatch(rows, key);
  if (letter !== null) {
    const e = rows[letter];
    if (e?.kind === 'item' && !e.disabled) {
      return { stack, typed: EMPTY_TYPEAHEAD, effect: { kind: 'choose', level, index: letter } };
    }
    // A value row has nothing to run: its letter highlights it, where Enter edits it.
    const opened = e === undefined || e.kind === 'separator' || e.disabled ? stack
      : e.kind === 'submenu' ? [...stack.slice(0, level), letter, firstRow(e.entries)]
        : highlight(stack, letter);
    return { stack: opened, typed: EMPTY_TYPEAHEAD, effect: { kind: 'none' } };
  }
  return typeahead(rows, stack, typed, key, now).plan;
}

/** `key` typed into the search over the top level's `rows`. */
function typeahead(
  rows: readonly MenuEntry[], stack: MenuStack, typed: TypeaheadBuffer, key: string, now: number,
): { plan: KeyPlan; found: boolean } {
  const t = typeaheadStep(rows, stack.at(-1) ?? null, typed, key, now);
  const next = t.hit === null ? stack : highlight(stack, t.hit);
  return { plan: { stack: next, typed: t.buffer, effect: { kind: 'none' } }, found: t.hit !== null };
}

/** `stack` with its top level's highlight on `index`: `stack` itself when it is there already. */
function highlight(stack: MenuStack, index: number): MenuStack {
  return stack.at(-1) === index ? stack : [...stack.slice(0, -1), index];
}
