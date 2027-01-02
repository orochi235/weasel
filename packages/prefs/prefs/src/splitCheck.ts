// Which leaves a schema lets a value be split by, and what is wrong with a
// `scopes` that names something else: what a store warns of.

import { isPrefScope, PREF_ELSE, type PrefEnumGroup, type PrefEnumOption, type PrefGroup, prefHoldsValue, prefLeafLacks, prefLeaves, prefOverridesOf, type PrefEnum, type PrefLeaf } from '@weasel-js/prefs-schema';
import { prefCanAuto } from './autoReset';
import { prefOverrideOptions, declaredSelectorsOf } from '@weasel-js/prefs-schema/internal';
import { selectorsThrough } from '@weasel-js/prefs-schema/internal';
import { proposes } from './repairedOverrides';

/** One thing wrong with a pref's scopes, with the parents and groups an enum declares, or with what the schema admits. */
export interface PrefScopeProblem {
  code: 'valueless' | 'no-leaf' | 'not-enum' | 'encoded' | 'clearable' | 'auto' | 'split' | 'twice' | 'default' | 'per' | 'admits' | 'parent' | 'group' | 'reserved';
  /** The path of the pref whose `scopes` it is; the enum's own for a `parent`, `group`, or `reserved` one; `''` for
   *  the schema. */
  at: string;
  /** The selector the problem is with, where it is with one. */
  path?: string;
  problem: string;
}

/** The entries of a list a schema declared as data may lack or fill wrongly. */
const entriesOf = <T>(list: readonly T[] | undefined): readonly T[] =>
  Array.isArray(list) ? list.filter((entry) => typeof entry === 'object' && entry !== null) : [];
const optionsIn = (leaf: PrefLeaf): string[] => entriesOf((leaf as PrefEnum).options).map((option) => option.value);
const groupsIn = (leaf: PrefLeaf): string[] => entriesOf((leaf as PrefEnum).groups).map((group) => group.value);

const refusal = (leaf: PrefLeaf | undefined): [PrefScopeProblem['code'], string] | undefined => {
  if (!leaf) return ['no-leaf', 'names no leaf'];
  if (leaf.kind !== 'enum') return ['not-enum', `names a ${leaf.kind} leaf, and only an enum has options to split by`];
  if (prefLeafLacks(leaf) !== undefined) return ['not-enum', 'names an enum that declares no options to split by'];
  const selector = leaf as PrefEnum;
  if (selector.encoding) return ['encoded', 'names an enum with an encoding, whose stored value is not its option'];
  if (selector.clearable) return ['clearable', 'names a clearable enum, which may hold none of its options'];
  if (prefCanAuto(selector) && !optionsIn(selector).includes(selector.auto!.value as string)) {
    return ['auto', 'names an enum that can be auto with no option as its auto value, which may hold none of its options'];
  }
  if (declaredSelectorsOf(selector)?.length) return ['split', 'names a leaf that may itself be split'];
  return undefined;
};

/** Whether a value may be split by `leaf`. */
export const isPrefSelector = (leaf: PrefLeaf): boolean => refusal(leaf) === undefined;

/** The options of the leaf at each path some leaf of `leaves` may be split by, for the paths that can be. */
export function prefSelectors(leaves: ReadonlyMap<string, PrefLeaf>): Map<string, readonly string[]> {
  const out = new Map<string, readonly string[]>();
  for (const leaf of leaves.values()) {
    for (const path of declaredSelectorsOf(leaf) ?? []) {
      const selector = leaves.get(path);
      if (out.has(path) || refusal(selector)) continue;
      out.set(path, optionsIn(selector!));
    }
  }
  return out;
}

/**
 * The options of every leaf of `leaves` a value may be split by, whether or not
 * a leaf declares it: what a stored scope by a selector the schema no longer
 * names still reads by, until its first write rebuilds it.
 */
export function prefReadSelectors(leaves: ReadonlyMap<string, PrefLeaf>): Map<string, readonly string[]> {
  const out = prefSelectors(leaves);
  for (const [path, leaf] of leaves) {
    if (!out.has(path) && !refusal(leaf)) out.set(path, optionsIn(leaf));
  }
  return out;
}

/** The groups of each leaf of `leaves` a value may be split by, for those with any. One with an option's name is that
 *  option. */
export function prefSelectorGroups(leaves: ReadonlyMap<string, PrefLeaf>): Map<string, readonly string[]> {
  const out = new Map<string, readonly string[]>();
  for (const [path, leaf] of leaves) {
    if (!isPrefSelector(leaf)) continue;
    const options = optionsIn(leaf);
    const groups = groupsIn(leaf).filter((group) => !options.includes(group));
    if (groups.length > 0) out.set(path, groups);
  }
  return out;
}

/** The selectors `schema` admits: no pref of it, their options named by the app. */
export function admittedSelectors(schema: PrefGroup): Set<string> {
  const leaves = prefLeaves(schema);
  return new Set((schema.admits ?? []).filter((path) => !leaves.has(path)));
}

const notAdmitted = (path: string, admitted: ReadonlySet<string>): string =>
  `selector "${path}" is not admitted by this schema (${admitted.size ? `it admits: ${[...admitted].join(', ')}` : 'it admits none'})`;

/** What is wrong with the parents and groups the enum `leaf` at `at` declares. */
function enumProblems(at: string, leaf: PrefEnum): PrefScopeProblem[] {
  const out: PrefScopeProblem[] = [];
  const options = optionsIn(leaf);
  const groups = groupsIn(leaf);
  for (const group of groups) {
    if (options.includes(group)) out.push({ code: 'group', at, problem: `its group "${group}" has the name of an option, which stands for both` });
  }
  const nodes: readonly (PrefEnumOption | PrefEnumGroup)[] = [...entriesOf(leaf.options), ...entriesOf(leaf.groups)];
  for (const { value, parent } of nodes) {
    if (value === PREF_ELSE) out.push({ code: 'reserved', at, problem: `"${PREF_ELSE}" names the value the options share, so none can hold one of its own under it` });
    if (parent !== undefined && !options.includes(parent) && !groups.includes(parent)) {
      out.push({ code: 'parent', at, problem: `the parent of "${value}" is "${parent}", which is neither an option nor a group, so it has none` });
    }
  }
  return out;
}

/** What is wrong with the `scopes` of the leaf at `at`. */
function perProblems(at: string, leaf: PrefLeaf, leaves: ReadonlyMap<string, PrefLeaf>, admitted: ReadonlySet<string>): PrefScopeProblem[] {
  const out: PrefScopeProblem[] = [];
  leaf.scopes!.forEach((per, i) => {
    const path = per.selector;
    if (leaf.scopes!.findIndex((other) => other.selector === path) !== i) {
      out.push({ code: 'twice', at, path, problem: `"${path}" is listed twice` });
      return;
    }
    if (!leaves.has(path)) {
      if (!admitted.has(path)) out.push({ code: 'no-leaf', at, path, problem: notAdmitted(path, admitted) });
      return;
    }
    const why = refusal(leaves.get(path));
    if (why) {
      out.push({ code: why[0], at, path, problem: `"${path}" ${why[1]}` });
      return;
    }
    const holders = new Set([...optionsIn(leaves.get(path)!), ...groupsIn(leaves.get(path)!)]);
    const overrides = prefOverridesOf(leaf, path);
    for (const option of overrides ? prefOverrideOptions(overrides) : []) {
      if (!holders.has(option)) out.push({ code: 'per', at, path, problem: `its closed list names "${option}", which is no option of "${path}"` });
    }
  });
  return out;
}

/** What is wrong with the selectors `value`, which the schema writes for the leaf at `at` as its `source`, is split by:
 *  one `scopes` does not name, and one met again under itself or under one of `outer`, which a read refuses. */
function writtenProblems(at: string, source: string, value: unknown, scopes: readonly string[], outer: readonly string[] = []): PrefScopeProblem[] {
  const unnamed = new Set<string>();
  const twice = new Set<string>();
  const walk = (inner: unknown, met: readonly string[]): void => {
    if (!isPrefScope(inner)) return;
    const path = inner.$by;
    if (!scopes.includes(path)) unnamed.add(path);
    else if (met.includes(path)) twice.add(path);
    const under = [...met, path];
    for (const member of Object.values(inner.$in)) walk(member, under);
    if (Object.hasOwn(inner, PREF_ELSE)) walk(inner[PREF_ELSE], under);
  };
  walk(value, outer);
  return [
    ...[...unnamed].map((path): PrefScopeProblem => ({ code: 'default', at, path, problem: `its ${source} is split by "${path}", which its scopes do not name` })),
    ...[...twice].map((path): PrefScopeProblem => ({ code: 'twice', at, path, problem: `its ${source} is split by "${path}" where it is already split by it` })),
  ];
}

/** {@link writtenProblems} for every value the schema writes for the leaf at `at`: its `defaultScope`, its auto value, and
 *  what its closed lists propose. */
function writtenScopeProblems(at: string, leaf: PrefLeaf): PrefScopeProblem[] {
  const scopes = declaredSelectorsOf(leaf) ?? [];
  const out = [
    ...writtenProblems(at, 'defaultScope', leaf.defaultScope, scopes),
    ...writtenProblems(at, 'auto value', leaf.auto?.value, scopes),
  ];
  for (const path of new Set(scopes)) {
    const overrides = prefOverridesOf(leaf, path);
    if (!proposes(overrides)) continue;
    const outer = selectorsThrough(scopes, path);
    for (const [option, value] of Object.entries(overrides)) {
      out.push(...writtenProblems(at, `value proposed for "${option}" of "${path}"`, value, scopes, outer));
    }
  }
  return out;
}

/** Everything wrong with the `scopes` lists of `schema`'s prefs, with the split values it writes for them, with the parents
 *  and groups its enums declare, and with what it admits, in schema order. */
export function checkPrefScopes(schema: PrefGroup): PrefScopeProblem[] {
  const leaves = prefLeaves(schema);
  const admitted = admittedSelectors(schema);
  const out: PrefScopeProblem[] = [];
  for (const path of new Set(schema.admits ?? [])) {
    if (leaves.has(path)) out.push({ code: 'admits', at: '', path, problem: `the schema admits "${path}", which is a pref` });
  }
  for (const [at, leaf] of leaves) {
    if (leaf.kind === 'enum') out.push(...enumProblems(at, leaf as PrefEnum));
    out.push(...writtenScopeProblems(at, leaf));
    if (!leaf.scopes?.length) continue;
    if (!prefHoldsValue(leaf)) {
      out.push({ code: 'valueless', at, problem: `a ${leaf.kind} leaf holds no value to split` });
      continue;
    }
    out.push(...perProblems(at, leaf, leaves, admitted));
  }
  return out;
}
