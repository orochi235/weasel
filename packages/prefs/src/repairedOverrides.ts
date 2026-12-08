// A pref's override lists with each value a closed list proposes repaired, as
// a stored value is, so an option reads the same whether its value is
// proposed or stored.

import { repairPrefValue, type PrefLeaf, type PrefOverrides, type PrefOverridesLookup, type PrefValidator } from '@weasel-js/prefs-schema';
import { createPart } from '@weasel-js/registry';
import { prefOverridesLookup } from '@weasel-js/prefs-schema/internal';

type Validators = Readonly<Record<string, PrefValidator>>;

const NONE: Validators = {};
const repaired = (leaf: PrefLeaf, overrides: PrefOverrides | undefined, validators: Validators): PrefOverrides | undefined =>
  overrides === undefined || Array.isArray(overrides)
    ? overrides
    : Object.fromEntries(Object.entries(overrides).map(([option, value]) => [option, repairPrefValue(leaf, value, validators)]));

const lookupsFor = createPart((validators: Validators) => createPart((leaf: PrefLeaf): PrefOverridesLookup => {
  const base = prefOverridesLookup(leaf);
  // Each selector's list as last read, so a list the pref is given later is repaired afresh.
  const read = new Map<string, { from: PrefOverrides | undefined; to: PrefOverrides | undefined }>();
  return (selector: string): PrefOverrides | undefined => {
    const from = base(selector);
    const seen = read.get(selector);
    if (seen && seen.from === from) return seen.to;
    const to = repaired(leaf, from, validators);
    read.set(selector, { from, to });
    return to;
  };
}));

/** {@link prefOverridesLookup} for `leaf`, each proposed value repaired against it and `validators`. */
export function repairedOverridesOf(leaf: PrefLeaf, validators: Validators = NONE): PrefOverridesLookup {
  return lookupsFor(validators)(leaf);
}
