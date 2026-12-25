import { getOwn, isOneChar } from '@weasel-js/registry';
import { codeLetter } from './keyLetter';

/** What {@link typedWithAltGraph} reads of a keystroke. A DOM or React keyboard event is one; without
 *  `getModifierState` no keystroke counts as typed through AltGr. */
export interface AltGraphPress {
  key: string;
  /** The physical key. Without it, no key is known to keep its character under AltGr. */
  code?: string;
  ctrlKey?: boolean;
  altKey?: boolean;
  getModifierState?(key: string): boolean;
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
export function typedWithAltGraph(e: AltGraphPress): boolean {
  if (!e.ctrlKey || !e.altKey || !isOneChar(e.key) || /^[a-z]$/i.test(e.key) || !e.getModifierState?.('AltGraph')) return false;
  const code = e.code ?? '';
  if (/^Digit\d$/.test(code) && /^\p{L}$/u.test(e.key)) return false;
  const base = codeLetter(code) ?? fixedKeyChar(code);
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
