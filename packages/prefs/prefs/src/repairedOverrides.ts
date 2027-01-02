// A pref's override lists with each value a closed list proposes repaired, as
// a stored value is, so an option reads the same whether its value is
// proposed or stored.

import { isPrefScope, PREF_ELSE, prefOverridesOf, prefScopesOf, type PrefLeaf, type PrefOverrides, type PrefOverridesLookup, type PrefValidator } from '@weasel-js/prefs-schema';
import { createPart } from '@weasel-js/registry';
import { mapScopeValues, prefStoredDefault, proposalSplitsInward } from '@weasel-js/prefs-schema/internal';
import { readableScope, repairDeclaredMember } from './leafRecord';
import type { SelectorSource } from './selectors';

type Validators = Readonly<Record<string, PrefValidator>>;

type OverrideSource = SelectorSource & { validators?: Validators };

/** Whether an override list proposes values, rather than naming options alone. */
export const proposes = (overrides: PrefOverrides | undefined): overrides is Readonly<Record<string, unknown>> =>
  overrides !== undefined && !Array.isArray(overrides) && Object.keys(overrides).length > 0;

/** `leaf`'s override list for `selector`, each value it proposes mapped by `fn` at every option it is split into. A
 *  value split by `selector` or one outside it, or one that is not `readable`, counts as the leaf's default. */
export const mapProposed = (
  source: SelectorSource, leaf: PrefLeaf, selector: string, overrides: PrefOverrides | undefined, fn: (value: unknown) => unknown,
): PrefOverrides | undefined =>
  proposes(overrides)
    ? Object.fromEntries(Object.entries(overrides).map(([option, value]) => [option, mapScopeValues(proposalSplitsInward(leaf, selector, value) && readableScope(source, leaf, value) !== undefined ? value : prefStoredDefault(leaf), fn)]))
    : overrides;

const lookupsFor = createPart((source: OverrideSource) => createPart((leaf: PrefLeaf): PrefOverridesLookup => {
  // Each selector's list as last read, so a list the pref is given later is repaired afresh.
  const read = new Map<string, { from: PrefOverrides | undefined; to: PrefOverrides | undefined }>();
  return (selector: string): PrefOverrides | undefined => {
    const from = prefOverridesOf(leaf, selector);
    const seen = read.get(selector);
    if (seen && seen.from === from) return seen.to;
    const to = mapProposed(source, leaf, selector, from, (value) => repairDeclaredMember(leaf, value, source.validators));
    read.set(selector, { from, to });
    return to;
  };
}));

/** {@link prefOverridesOf} for `leaf`, each proposed value repaired against it and `validators`. */
export function repairedOverridesOf(leaf: PrefLeaf, source: OverrideSource): PrefOverridesLookup {
  return lookupsFor(source)(leaf);
}

/** Tracks only the declared scopes whose override lists a snapshot reads. */
export function watchOverrideLists(leaves: ReadonlyMap<string, PrefLeaf>): () => ReadonlySet<string> | undefined {
  const lists = [...leaves].flatMap(([path, leaf]) => prefScopesOf(leaf).map(({ overrides }, index) => ({ path, leaf, index, overrides })));
  return () => {
    let changed: Set<string> | undefined;
    for (const list of lists) {
      const overrides = list.leaf.scopes?.at(list.index)?.overrides;
      if (overrides === list.overrides) continue;
      list.overrides = overrides;
      (changed ??= new Set()).add(list.path);
    }
    return changed;
  };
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
