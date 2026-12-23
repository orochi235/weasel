import { getOwn } from '@weasel-js/registry';
import { eventKeyName } from '../grammar/keyRouteGrammar';

/** What a US keyboard types on each digit and punctuation key, by `KeyboardEvent.code`: unshifted, then shifted. */
const US_CHARS: Readonly<Record<string, readonly [string, string]>> = {
  Backquote: ['`', '~'], Digit1: ['1', '!'], Digit2: ['2', '@'], Digit3: ['3', '#'], Digit4: ['4', '$'],
  Digit5: ['5', '%'], Digit6: ['6', '^'], Digit7: ['7', '&'], Digit8: ['8', '*'], Digit9: ['9', '('],
  Digit0: ['0', ')'], Minus: ['-', '_'], Equal: ['=', '+'], BracketLeft: ['[', '{'], BracketRight: [']', '}'],
  Backslash: ['\\', '|'], Semicolon: [';', ':'], Quote: ["'", '"'], Comma: [',', '<'], Period: ['.', '>'],
  Slash: ['/', '?'],
};

/** Every digit and punctuation key {@link usLayoutCharsOf} answers for. */
export const US_LAYOUT_CODES: readonly string[] = Object.keys(US_CHARS);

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

const CODE_BY_CHAR: ReadonlyMap<string, string> = new Map(
  Object.entries(US_CHARS).flatMap(([code, chars]) => chars.map((c) => [c, code] as const)),
);

/** The characters a US keyboard types on the digit or punctuation key `code` names, unshifted then shifted
 *  (`BracketRight` is `[']', '}']`), or undefined for any other key. */
export function usLayoutCharsOf(code: string): readonly [string, string] | undefined {
  return getOwn(US_CHARS, code);
}

/** The `KeyboardEvent.key` the physical key `code` names sends unshifted on a US keyboard: `'a'` for `KeyA`, `']'` for
 *  `BracketRight`, `'Shift'` for `ShiftLeft`, `'1'` for `Numpad1`. A key whose code is its name (`ArrowUp`, `F13`)
 *  answers that. */
export function usKeyNameOf(code: string): string {
  const char = /^Key([A-Z])$/.exec(code) ?? /^Numpad(\d)$/.exec(code);
  if (char) return char[1]!.toLowerCase();
  return getOwn(MOD_CODES, code) ?? getOwn(NUMPAD, code) ?? usLayoutCharsOf(code)?.[0] ?? eventKeyName(code);
}

/** Whether what the physical key `code` names types depends on the layout: a letter, digit-row or punctuation key. */
export function isLayoutKey(code: string): boolean {
  return /^(?:Key[A-Z]|Intl\w+)$/.test(code) || usLayoutCharsOf(code) !== undefined;
}

/** The key a US keyboard types `key` on, so two spellings of one keycap answer alike: `'['` and `'{'` are both
 *  `BracketLeft`, `'a'` and `'A'` both `KeyA`, `'Space'` and `' '` both `' '`. A key that types no character (`Delete`) answers its own name,
 *  lowercased. */
export function usKeycapOf(key: string): string {
  const name = eventKeyName(key);
  const code = CODE_BY_CHAR.get(name);
  if (code !== undefined) return code;
  return /^[a-z]$/i.test(name) ? `Key${name.toUpperCase()}` : name.toLowerCase();
}
