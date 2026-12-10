import { keyLegendFromKey, type KeyLegend, type KeyLegendOptions } from './keyLegendsFromMods';
import { getOwn } from '@weasel-js/registry';
import { usLayoutCharsOf } from './usLayout';

/** The `KeyboardEvent.key` each modifier key's code sends. */
const MOD_CODES: Readonly<Record<string, string>> = {
  ShiftLeft: 'Shift', ShiftRight: 'Shift',
  ControlLeft: 'Control', ControlRight: 'Control',
  AltLeft: 'Alt', AltRight: 'Alt',
  MetaLeft: 'Meta', MetaRight: 'Meta',
  // What Firefox before 118 reports for the Windows or Super key.
  OSLeft: 'Meta', OSRight: 'Meta',
};

/** The `KeyboardEvent.key` each numpad key but a digit sends. */
const NUMPAD: Readonly<Record<string, string>> = {
  NumpadAdd: '+', NumpadSubtract: '-', NumpadMultiply: '*', NumpadDivide: '/', NumpadDecimal: '.',
  NumpadComma: ',', NumpadEqual: '=', NumpadEnter: 'Enter',
};


/** What a keyboard prints on keys with no legend in {@link keyLegendFromKey}'s tables. */
const PRINTED: Readonly<Record<string, string>> = { CapsLock: 'Caps', Fn: 'fn' };

/**
 * The legend of the physical key a `KeyboardEvent.code` names (`KeyA`, `ShiftLeft`, `ArrowUp`), as
 * {@link keyLegendFromKey} prints that key on the platform: `MetaLeft` is `⌘` on macOS and `⊞` on
 * Windows. Letters and punctuation print as a US keyboard prints them, numpad keys as the key they send.
 * `opts.labels` answers by code first, then as it does for {@link keyLegendFromKey}, a modifier's by its key
 * or its logical name.
 */
export function keyLegendFromCode(code: string, opts: KeyLegendOptions = {}): KeyLegend {
  const own = getOwn(opts.labels, code);
  const mod = getOwn(MOD_CODES, code);
  if (mod) return keyLegendFromKey(mod, own === undefined ? opts : { ...opts, labels: { [mod]: own } });
  if (own !== undefined) return { label: own };
  const char = /^Key([A-Z])$/.exec(code) ?? /^(?:Digit|Numpad)(\d)$/.exec(code);
  // A letter key's unshifted `KeyboardEvent.key` is lowercase.
  if (char) return keyLegendFromKey(char[1]!.toLowerCase(), opts);
  const sent = getOwn(NUMPAD, code) ?? (code === 'IntlBackslash' ? '§' : usLayoutCharsOf(code)?.[0]);
  if (sent !== undefined) return keyLegendFromKey(sent, opts);
  const printed = getOwn(PRINTED, code);
  return printed !== undefined ? { label: printed } : keyLegendFromKey(code, opts);
}
