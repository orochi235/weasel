import { getOwn } from '@weasel-js/registry';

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

const CODE_BY_CHAR: ReadonlyMap<string, string> = new Map(
  Object.entries(US_CHARS).flatMap(([code, chars]) => chars.map((c) => [c, code] as const)),
);

/** The characters a US keyboard types on the digit or punctuation key `code` names, unshifted then shifted
 *  (`BracketRight` is `[']', '}']`), or undefined for any other key. */
export function usLayoutCharsOf(code: string): readonly [string, string] | undefined {
  return getOwn(US_CHARS, code);
}

/** The key a US keyboard types `key` on, so two spellings of one keycap answer alike: `'['` and `'{'` are both
 *  `BracketLeft`, `'a'` and `'A'` both `KeyA`. A key that types no character (`Delete`) answers its own name,
 *  lowercased. */
export function usKeycapOf(key: string): string {
  const code = CODE_BY_CHAR.get(key);
  if (code !== undefined) return code;
  return /^[a-z]$/i.test(key) ? `Key${key.toUpperCase()}` : key.toLowerCase();
}
