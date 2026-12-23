import { keyLegendFromKey, type KeyLegend, type KeyLegendOptions } from './keyLegendsFromMods';
import { getOwn } from '@weasel-js/registry';
import { modifierOfKey } from '../grammar/modifierNames';
import { usKeyNameOf } from './usLayout';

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
  // A US keyboard has no key there; an ISO one prints this on it.
  const name = code === 'IntlBackslash' ? '§' : usKeyNameOf(code);
  if (own !== undefined) return modifierOfKey(name) ? keyLegendFromKey(name, { ...opts, labels: { [name]: own } }) : { label: own };
  const printed = getOwn(PRINTED, code);
  return printed !== undefined ? { label: printed } : keyLegendFromKey(name, opts);
}
