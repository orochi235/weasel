// A pref's override lists with each value a closed list proposes repaired, as
// a stored value is, so an option reads the same whether its value is
// proposed or stored.

import { isPrefScope, PREF_ELSE, type PrefLeaf, type PrefOverrides, type PrefOverridesLookup, type PrefValidator } from '@weasel-js/prefs-schema';
import { createPart } from '@weasel-js/registry';
import { declaredSelectorsOf, mapScopeValues, prefOverridesLookup, prefStoredDefault, prefStoredSelectors } from '@weasel-js/prefs-schema/internal';
import { repairMember } from './leafRecord';

type Validators = Readonly<Record<string, PrefValidator>>;

const NONE: Validators = {};

/** Whether an override list proposes values, rather than naming options alone. */
export const proposes = (overrides: PrefOverrides | undefined): overrides is Readonly<Record<string, unknown>> =>
  overrides !== undefined && !Array.isArray(overrides) && Object.keys(overrides).length > 0;

/** The selectors of `declared`, outermost first, down to and including `selector`: what a value proposed for it is
 *  already split by. */
export const selectorsThrough = (declared: readonly string[], selector: string): readonly string[] =>
  declared.slice(0, declared.indexOf(selector) + 1);

/** Whether a value `leaf` proposes for `selector` is split by neither it nor a selector outside it. One that is would
 *  be read by the proposal it came from again, without end. */
const splitsInward = (leaf: PrefLeaf, selector: string, value: unknown): boolean => {
  const outer = selectorsThrough(declaredSelectorsOf(leaf) ?? [], selector);
  return ![...prefStoredSelectors(value)].some((by) => outer.includes(by));
};

/** `leaf`'s override list for `selector`, each value it proposes mapped by `fn` at every option it is split into. A
 *  value split by `selector` or one outside it, or one that is not `readable`, counts as the leaf's default. */
export const mapProposed = (
  leaf: PrefLeaf, selector: string, overrides: PrefOverrides | undefined, fn: (value: unknown) => unknown, readable: (value: unknown) => boolean = () => true,
): PrefOverrides | undefined =>
  proposes(overrides)
    ? Object.fromEntries(Object.entries(overrides).map(([option, value]) => [option, mapScopeValues(splitsInward(leaf, selector, value) && readable(value) ? value : prefStoredDefault(leaf), fn)]))
    : overrides;

const lookupsFor = createPart((validators: Validators) => createPart((leaf: PrefLeaf): PrefOverridesLookup => {
  const base = prefOverridesLookup(leaf);
  // Each selector's list as last read, so a list the pref is given later is repaired afresh.
  const read = new Map<string, { from: PrefOverrides | undefined; to: PrefOverrides | undefined }>();
  return (selector: string): PrefOverrides | undefined => {
    const from = base(selector);
    const seen = read.get(selector);
    if (seen && seen.from === from) return seen.to;
    const to = mapProposed(leaf, selector, from, (value) => repairMember(leaf, value, validators));
    read.set(selector, { from, to });
    return to;
  };
}));

/** {@link prefOverridesLookup} for `leaf`, each proposed value repaired against it and `validators`. */
export function repairedOverridesOf(leaf: PrefLeaf, validators: Validators = NONE): PrefOverridesLookup {
  return lookupsFor(validators)(leaf);
}

/** Every selector a read of `held` can go by: each it is split by, and each that a value proposed for an option it holds
 *  nothing for is. */
export function selectorsReadBy(held: unknown, overridesOf: PrefOverridesLookup): Set<string> {
  const out = new Set<string>();
  const walk = (value: unknown): void => {
    if (!isPrefScope(value)) return;
    out.add(value.$by);
    for (const member of Object.values(value.$in)) walk(member);
    if (Object.hasOwn(value, PREF_ELSE)) walk(value[PREF_ELSE]);
    const overrides = overridesOf(value.$by);
    if (!proposes(overrides)) return;
    for (const [option, proposed] of Object.entries(overrides)) if (!Object.hasOwn(value.$in, option)) walk(proposed);
  };
  walk(held);
  return out;
}
