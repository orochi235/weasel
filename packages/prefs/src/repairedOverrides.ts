// A pref's override lists with each value a closed list proposes repaired, as
// a stored value is, so an option reads the same whether its value is
// proposed or stored.

import { repairPrefValue, type PrefLeaf, type PrefOverrides, type PrefOverridesLookup, type PrefValidator } from '@weasel-js/prefs-schema';
import { prefOverridesLookup } from '@weasel-js/prefs-schema/internal';

type Validators = Readonly<Record<string, PrefValidator>>;

const NONE: Validators = {};
const made = new WeakMap<Validators, WeakMap<PrefLeaf, PrefOverridesLookup | undefined>>();

const repaired = (leaf: PrefLeaf, overrides: PrefOverrides | undefined, validators: Validators): PrefOverrides | undefined =>
  overrides === undefined || Array.isArray(overrides)
    ? overrides
    : Object.fromEntries(Object.entries(overrides).map(([option, value]) => [option, repairPrefValue(leaf, value, validators)]));

/** {@link prefOverridesLookup} for `leaf`, each proposed value repaired against it and `validators`. */
export function repairedOverridesOf(leaf: PrefLeaf, validators: Validators = NONE): PrefOverridesLookup | undefined {
  let byLeaf = made.get(validators);
  if (!byLeaf) made.set(validators, (byLeaf = new WeakMap()));
  if (byLeaf.has(leaf)) return byLeaf.get(leaf);
  const base = prefOverridesLookup(leaf);
  const read = new Map<string, PrefOverrides | undefined>();
  const lookup = base && ((selector: string): PrefOverrides | undefined => {
    if (!read.has(selector)) read.set(selector, repaired(leaf, base(selector), validators));
    return read.get(selector);
  });
  byLeaf.set(leaf, lookup);
  return lookup;
}
