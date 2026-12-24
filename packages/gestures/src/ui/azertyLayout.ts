import { getOwn } from '@weasel-js/registry';

/** What a French AZERTY keyboard types on each digit-row key, by `KeyboardEvent.code`: unshifted, then shifted. Its
 *  digits take Shift. */
const AZERTY_DIGIT_ROW: Readonly<Record<string, readonly [string, string]>> = {
  Digit1: ['&', '1'], Digit2: ['é', '2'], Digit3: ['"', '3'], Digit4: ["'", '4'], Digit5: ['(', '5'],
  Digit6: ['-', '6'], Digit7: ['è', '7'], Digit8: ['_', '8'], Digit9: ['ç', '9'], Digit0: ['à', '0'],
};

/** The characters a French AZERTY keyboard types on the digit-row key `code` names, unshifted then shifted
 *  (`Digit1` is `['&', '1']`), or undefined for any other key. */
export function azertyCharsOf(code: string): readonly [string, string] | undefined {
  return getOwn(AZERTY_DIGIT_ROW, code);
}
