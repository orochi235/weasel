import { getOwn } from '@weasel-js/registry';
import { US_LAYOUT_CODES, usLayoutCharsOf } from './usLayout';
import { azertyCharsOf } from './azertyLayout';

/** The `KeyboardEvent.key` each modifier key's code sends. */
export const MOD_CODES: Readonly<Record<string, string>> = {
  ShiftLeft: 'Shift', ShiftRight: 'Shift',
  ControlLeft: 'Control', ControlRight: 'Control',
  AltLeft: 'Alt', AltRight: 'Alt',
  MetaLeft: 'Meta', MetaRight: 'Meta',
  // What Firefox before 118 reports for the Windows or Super key.
  OSLeft: 'Meta', OSRight: 'Meta',
};

/** The `KeyboardEvent.key` each numpad key but a digit sends. */
export const NUMPAD: Readonly<Record<string, string>> = {
  NumpadAdd: '+', NumpadSubtract: '-', NumpadMultiply: '*', NumpadDivide: '/', NumpadDecimal: '.',
  NumpadComma: ',', NumpadEqual: '=', NumpadEnter: 'Enter',
};

/** Keys whose `KeyboardEvent.key` is their `code`. */
const NAMED = [
  'Enter', 'Escape', 'Tab', 'Backspace', 'Delete', 'Insert', 'Home', 'End', 'PageUp', 'PageDown',
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'CapsLock', 'ContextMenu', 'NumLock', 'ScrollLock', 'Pause',
  'PrintScreen', ...Array.from({ length: 24 }, (_, i) => `F${i + 1}`),
];
const NAMED_SET: ReadonlySet<string> = new Set(NAMED);

/** A key a press of a physical key types, with the Shift state it types it in, or none where it types it either way. */
export interface TypedKey {
  key: string;
  shift?: boolean;
}

/**
 * The `KeyboardEvent.key` values a press of the physical key `code` names can report, on a US or a French AZERTY
 * keyboard: a letter key its lowercase letter, a digit or punctuation key each character those layouts put on it with
 * the Shift state that types it (`Digit1` is `1` or `&` bare, `!` or `1` with Shift), and a named key, a numpad key, a
 * modifier, or `Space` the key it sends. None for a key outside those.
 */
export function keysTypedBy(code: string): readonly TypedKey[] {
  const sent = getOwn(MOD_CODES, code) ?? getOwn(NUMPAD, code) ?? (NAMED_SET.has(code) ? code : undefined);
  if (sent !== undefined) return [{ key: sent }];
  if (code === 'Space') return [{ key: ' ' }];
  const char = /^Key([A-Z])$/.exec(code) ?? /^Numpad(\d)$/.exec(code);
  if (char) return [{ key: char[1]!.toLowerCase() }];
  const out: TypedKey[] = [];
  for (const chars of [usLayoutCharsOf(code), azertyCharsOf(code)]) {
    if (chars) out.push({ key: chars[0], shift: false }, { key: chars[1], shift: true });
  }
  return out;
}

/** Every code {@link keysTypedBy} knows. */
const KNOWN_CODES: readonly string[] = [
  ...Object.keys(MOD_CODES), ...Object.keys(NUMPAD), ...NAMED, 'Space', ...US_LAYOUT_CODES,
  ...Array.from({ length: 26 }, (_, i) => `Key${String.fromCharCode(65 + i)}`),
  ...Array.from({ length: 10 }, (_, i) => `Numpad${i}`),
];

let typing: Map<string, { code: string; shift?: boolean }[]> | undefined;

/** Every physical key a press of which can report `key` (in any case), by {@link keysTypedBy}, each with the Shift
 *  state it needs, if one: `'&'` is `Digit7` with Shift and `Digit1` without. */
export function codesTyping(key: string): readonly { code: string; shift?: boolean }[] {
  if (!typing) {
    typing = new Map();
    for (const code of KNOWN_CODES) {
      for (const t of keysTypedBy(code)) {
        const lower = t.key.toLowerCase();
        typing.set(lower, [...(typing.get(lower) ?? []), { code, ...(t.shift === undefined ? {} : { shift: t.shift }) }]);
      }
    }
  }
  return typing.get(key.toLowerCase()) ?? [];
}
