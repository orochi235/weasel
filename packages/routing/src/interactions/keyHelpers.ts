/**
 * Pure keyboard-binding helpers shared between the tool dispatcher
 * (`useKeybindings`), the gesture dispatcher (`useGestureDispatcher`), and
 * individual Tool declarations.
 *
 * Extracted from the deleted singular `useKeybinding` hook so the remaining
 * consumers don't depend on its disappearance.
 *
 * @packageDocumentation
 */

import { codeLetter, historyKey, isApplePlatform, isEditableTarget, matchKeyEvent, matchModifiers } from '@weasel-js/gestures';
import { getOwn, isOneChar } from '@weasel-js/registry';

export { activatesFocusedControl, focusedControlOwnsKey, historyKey, isEditableTarget } from '@weasel-js/gestures';

/**
 * A key plus a modifier policy, as {@link matchesKeyBinding} tests it against a
 * `KeyboardEvent`. Every modifier left unset is forbidden, so `{ key: 'a' }`
 * does not fire on Cmd+A. The matcher ignores `skipInEditable`, `enabled` and
 * `preventDefault`; those are for whatever attaches the listener. Tools
 * declaring an activation key use `ToolKeybinding` instead.
 */
export interface KeyBinding {
  /**
   * Key or list of keys to match. Compared case-insensitively against
   * `event.key`, so `'a'` matches both `'a'` and `'A'`; a chord on a
   * non-Latin layout matches by the letter its key bears (`matchKeyEvent`).
   */
  key: string | readonly string[];
  /**
   * Require `mod`: Cmd on an Apple platform, Ctrl elsewhere, with the other
   * key forbidden — `mod` as `@weasel-js/gestures` defines it. Default `false`
   * (both forbidden).
   */
  mod?: boolean;
  /** Require Alt. Default `false` (forbidden). */
  alt?: boolean;
  /**
   * Shift policy. `undefined`/`false` forbids shift, `true` requires
   * shift, `'optional'` allows either. Default `undefined`.
   */
  shift?: boolean | 'optional';
  /** Skip when focus is in an editable element. Default `true`. */
  skipInEditable?: boolean;
  /** When `false`, the listener is not attached. Default `true`. */
  enabled?: boolean;
  /** Call `preventDefault` before the handler. Default `true`. */
  preventDefault?: boolean;
}

/**
 * Pure matcher for `KeyBinding` against a `KeyboardEvent`. Only checks key +
 * modifier policy — does NOT apply the editable-target skip or
 * `preventDefault`. Shared by the tool dispatcher (`useKeybindings`) and the
 * gesture dispatcher so the rules can't drift.
 */
export function matchesKeyBinding(e: KeyBindingEvent, b: KeyBinding, apple = isApplePlatform()): boolean {
  if (!matchKeyEvent(e, b.key)) return false;
  return matchModifiers(e, { mod: b.mod === true, alt: b.alt === true, shift: b.shift ?? false }, apple);
}

/** The fields of a keyboard event {@link matchesKeyBinding} reads, so a React event passes as readily as a DOM one. */
export type KeyBindingEvent = Pick<KeyboardEvent, 'key' | 'metaKey' | 'ctrlKey' | 'shiftKey' | 'altKey'> & { code?: string };

/**
 * The history step a keydown asks a page-level handler for: {@link historyKey}'s, but null for a key already
 * handled and one where the user types text, whose own undo is what they are asking for. A slider or a checkbox
 * is not text, so the chord still reaches the page there.
 */
export function undoKeyStep(
  e: KeyBindingEvent & Pick<KeyboardEvent, 'defaultPrevented' | 'target'>,
  apple = isApplePlatform(),
): 'undo' | 'redo' | null {
  if (e.defaultPrevented) return null;
  const step = historyKey(e, apple);
  return step && !isEditableTarget(e.target) ? step : null;
}

/**
 * True when AltGr typed the character `e` reports. A layout that types `[` with
 * AltGr reports Ctrl and Alt held with it, which are part of the keystroke
 * rather than a chord. A basic Latin letter, or a key that reports its own
 * unshifted digit, typed nothing through AltGr: Firefox on Windows reports
 * AltGraph for a plain Ctrl+Alt too, and that one is a chord. No common layout
 * types a letter a-z through AltGr, wherever the layout puts it, nor any letter on
 * the number row, where a letter is the layout's own (French AZERTY's é on
 * the 2 key) and AltGr types symbols. Nor does a key
 * whose character no layout moves (Space, the number pad) when it reports that
 * character.
 */
export function typedWithAltGraph(e: KeyboardEvent): boolean {
  if (!e.ctrlKey || !e.altKey || !isOneChar(e.key) || /^[a-z]$/i.test(e.key) || !e.getModifierState?.('AltGraph')) return false;
  if (/^Digit\d$/.test(e.code) && /^\p{L}$/u.test(e.key)) return false;
  const base = codeLetter(e.code) ?? fixedKeyChar(e.code);
  return base === undefined || base.toLowerCase() !== e.key.toLowerCase();
}

/**
 * True for a keystroke in a text field that a binding may still take, as the gesture dispatcher offers it to `inFields`
 * bindings: a chord with Ctrl or Cmd, or a function key, which a field has no use for. Any other key, AltGr's
 * included, is typing.
 */
export function fieldChord(e: KeyboardEvent): boolean {
  return e.metaKey || (e.ctrlKey && !typedWithAltGraph(e)) || /^F(?:[1-9]|1\d|2[0-4])$/.test(e.key);
}

const NUMPAD_OPS: Readonly<Record<string, string>> = { Add: '+', Subtract: '-', Multiply: '*', Divide: '/' };

/** The character the key at `code` types on every layout, if it is one of those. */
function fixedKeyChar(code: string): string | undefined {
  if (code === 'Space') return ' ';
  const pad = /^Numpad(\d|Add|Subtract|Multiply|Divide)$/.exec(code)?.[1];
  if (pad === undefined) return undefined;
  return /^\d$/.test(pad) ? pad : getOwn(NUMPAD_OPS, pad);
}
