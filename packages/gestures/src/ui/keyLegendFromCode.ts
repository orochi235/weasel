import { keyLegendFromKey, keyLegendsFromMods, type KeyLegend, type KeyLegendOptions } from './keyLegendsFromMods';
import type { ModifierKey } from '../grammar/routeGrammar';
import { getOwn } from '@weasel-js/registry';
import { usLayoutCharsOf } from './usLayout';

const MOD_CODES: Readonly<Record<string, ModifierKey>> = {
  ShiftLeft: 'shift', ShiftRight: 'shift',
  ControlLeft: 'ctrl', ControlRight: 'ctrl',
  AltLeft: 'alt', AltRight: 'alt',
  MetaLeft: 'meta', MetaRight: 'meta',
};


/** What a keyboard prints on keys with no legend in {@link keyLegendFromKey}'s tables. */
const PRINTED: Readonly<Record<string, string>> = { CapsLock: 'Caps', Fn: 'fn' };

/**
 * The legend of the physical key a `KeyboardEvent.code` names (`KeyA`, `ShiftLeft`, `ArrowUp`), as
 * {@link keyLegendFromKey} prints that key on the platform: `MetaLeft` is `⌘` on macOS and `⊞` on
 * Windows. Letters and punctuation print as a US keyboard prints them. `opts.labels` answers by code
 * first, then as it does for {@link keyLegendFromKey} and {@link keyLegendsFromMods}.
 */
export function keyLegendFromCode(code: string, opts: KeyLegendOptions = {}): KeyLegend {
  const own = getOwn(opts.labels, code);
  const mod = getOwn(MOD_CODES, code);
  if (mod) return keyLegendsFromMods([{ name: mod }], own === undefined ? opts : { ...opts, labels: { [mod]: own } })[0]!;
  if (own !== undefined) return { label: own };
  const char = /^Key([A-Z])$/.exec(code) ?? /^Digit(\d)$/.exec(code);
  // A letter key's unshifted `KeyboardEvent.key` is lowercase.
  if (char) return keyLegendFromKey(char[1]!.toLowerCase(), opts);
  if (code === 'NumpadEnter') return keyLegendFromKey('Enter', opts);
  const sent = code === 'IntlBackslash' ? '§' : usLayoutCharsOf(code)?.[0];
  if (sent !== undefined) return keyLegendFromKey(sent, opts);
  const printed = getOwn(PRINTED, code);
  return printed !== undefined ? { label: printed } : keyLegendFromKey(code, opts);
}
