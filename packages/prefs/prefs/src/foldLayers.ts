// What several layers hold for one pref, as the one value they read as
// together. Pure: the store says what each holds and what the schema gives.

import { getOwn, setOwn } from '@weasel-js/registry';
import { isPrefScope, PREF_ELSE, prefOverrideOptions, type PrefChainOf, type PrefOverrides, type PrefOverridesLookup, type PrefScope } from '@weasel-js/prefs-schema';
import { mapScopeValues, PREF_NO_MEMBER, prefScopeSupplier, prefStoredSelectors } from '@weasel-js/prefs-schema/internal';

/** What a layer that holds nothing for a pref, or for an option of it, holds. */
export const FOLD_NOTHING: typeof PREF_NO_MEMBER = PREF_NO_MEMBER;

/** What an option holds where the walk to it ends with nothing: a split by no selector, for which no list proposes a
 *  value. An option left out instead would read its ancestor's. */
const HOLE: PrefScope = Object.freeze({ $by: '', $in: Object.freeze({}) });

/** Where a layer's walk up from one option of a selector ends. */
export interface LayerStep {
  /** The option it ends at, or `PREF_ELSE`. */
  option: string;
  /** What the layer holds there, {@link FOLD_NOTHING} where the walk was stopped or the layer shares nothing. */
  value: unknown;
  /** What proposes a value for `option`, where the walk came to it with none: a closed list, or the pref's `defaultScope`. */
  stoppedBy?: 'list' | 'schema';
}

/** The walk of a layer holding `scope` up from `option`. It stops at an option a closed list proposes a value for, or one
 *  `isGiven` says the schema gives one, rather than go on to an ancestor's value or the shared one. */
export function layerStep(
  scope: PrefScope, option: string | undefined, isGiven: (option: string) => boolean, overridesOf: PrefOverridesLookup, chainOf: PrefChainOf | undefined,
): LayerStep {
  const list = overridesOf(scope.$by);
  if (option !== undefined && option !== PREF_ELSE) {
    for (const id of chainOf ? chainOf(scope.$by, option) : [option]) {
      if (list && !prefOverrideOptions(list).includes(id)) continue;
      if (Object.hasOwn(scope.$in, id)) return { option: id, value: scope.$in[id] };
      if (list && !Array.isArray(list)) return { option: id, value: FOLD_NOTHING, stoppedBy: 'list' };
      if (isGiven(id)) return { option: id, value: FOLD_NOTHING, stoppedBy: 'schema' };
    }
  }
  return { option: PREF_ELSE, value: Object.hasOwn(scope, PREF_ELSE) ? scope[PREF_ELSE] : FOLD_NOTHING };
}

/** Where a value is held. Two that are equal are two places, so a fold can tell an option's own value from the one it
 *  would read without it. */
class Place {
  constructor(readonly value: unknown) {}
}

const placesOf = (held: unknown): unknown => mapScopeValues(held, (value) => (value === FOLD_NOTHING ? value : new Place(value)));

/** Every option of `by` that `held` names, at any depth. */
const optionsHeld = (held: unknown, by: string): readonly string[] => {
  if (!isPrefScope(held)) return [];
  return held.$by === by ? Object.keys(held.$in) : [...Object.values(held.$in), held[PREF_ELSE]].flatMap((member) => optionsHeld(member, by));
};

const restOf = (scope: PrefScope): unknown => (Object.hasOwn(scope, PREF_ELSE) ? scope[PREF_ELSE] : FOLD_NOTHING);

/** Whether two folds of {@link Place}s read the same places. */
const readsSame = (a: unknown, b: unknown): boolean => {
  if (!isPrefScope(a) || !isPrefScope(b)) return a === b;
  const options = Object.keys(a.$in);
  return a.$by === b.$by && options.length === Object.keys(b.$in).length && readsSame(restOf(a), restOf(b))
    && options.every((option) => Object.hasOwn(b.$in, option) && readsSame(a.$in[option], b.$in[option]));
};

const placesIn = (held: unknown): readonly unknown[] =>
  isPrefScope(held) ? [...Object.values(held.$in), restOf(held)].flatMap(placesIn) : held === FOLD_NOTHING ? [] : [held];

/** The fold of `held` over `schema`, both of {@link Place}s, as are the values `lists` propose: {@link FOLD_NOTHING} where
 *  nothing answers. A split whose every option reads as its shared value does is that value, but for the outermost. */
function foldPlaces(held: readonly unknown[], schema: unknown, lists: PrefOverridesLookup, chainOf: PrefChainOf | undefined, isOutermost = false): unknown {
  const asked = held.filter((value) => value !== FOLD_NOTHING);
  const outermost = isPrefScope(schema) && (asked.length === 0 || isPrefScope(asked[0])) ? schema : asked.length > 0 ? asked[0] : schema;
  if (!isPrefScope(outermost)) return outermost;
  const folded = foldSplit(outermost.$by, asked, schema, lists, chainOf, isOutermost);
  // A nearest layer that answers nowhere has no say in how the answer is split.
  const reached = new Set(placesIn(folded));
  return asked.length === 0 || placesIn(asked[0]).some((place) => reached.has(place)) ? folded : foldPlaces(asked.slice(1), schema, lists, chainOf, isOutermost);
}

/** Share branch results by the identities of their stored members. */
function memoBranch<Result>(compute: (parts: readonly unknown[]) => Result): (parts: readonly unknown[]) => Result {
  interface Branch {
    next?: Map<unknown, Branch>;
    result?: { value: Result };
  }
  const root: Branch = {};
  return (parts) => {
    let at = root;
    for (const part of parts) {
      const next = at.next ??= new Map();
      let branch = next.get(part);
      if (!branch) next.set(part, (branch = {}));
      at = branch;
    }
    return (at.result ??= { value: compute(parts) }).value;
  };
}

/** {@link foldPlaces}, split by `by` first. */
function foldSplit(
  by: string, asked: readonly unknown[], schema: unknown, lists: PrefOverridesLookup, chainOf: PrefChainOf | undefined, isOutermost: boolean,
): unknown {
  const list = lists(by);
  const listed = list && prefOverrideOptions(list);
  const proposals = list && !Array.isArray(list) ? (list as Readonly<Record<string, unknown>>) : undefined;
  const isGiven = (option: string): boolean => isPrefScope(schema) && Object.hasOwn(schema.$in, option);

  /** Read every split by this selector, sharing rebuilt nested scopes that contain the same members. */
  const readerOf = (value: unknown): ((option: string) => unknown) => {
    if (!isPrefScope(value)) return () => value;
    if (value.$by === by) return (option) => layerStep(value, option, isGiven, lists, chainOf).value;
    if (!prefStoredSelectors(value).has(by)) return () => value;
    const members = Object.entries(value.$in);
    const readers = [...members.map(([, member]) => readerOf(member)), readerOf(restOf(value))];
    const rebuild = memoBranch((parts) => {
      // An option left holding nothing stays named: a walk that comes to it goes no further.
      const $in: Record<string, unknown> = {};
      for (const [i, [option]] of members.entries()) setOwn($in, option, parts[i]);
      return { $by: value.$by, $in, [PREF_ELSE]: parts.at(-1) };
    });
    return (option) => rebuild(readers.map((read) => read(option)));
  };
  const readers = asked.map(readerOf);
  let foldBranch: ((parts: readonly unknown[]) => unknown) | undefined;
  const foldAt = (option: string): unknown => {
    const last = isPrefScope(schema) ? prefScopeSupplier(schema, option, lists, chainOf).value : schema;
    const values = readers.map((read) => read(option));
    const first = values.find((value) => value !== FOLD_NOTHING);
    // Terminal branches are cheaper to read through directly.
    if (!isPrefScope(first) && !isPrefScope(last)) return foldPlaces(values, last, lists, chainOf);
    foldBranch ??= memoBranch(([given, ...held]) => foldPlaces(held, given, lists, chainOf));
    return foldBranch([last, ...values]);
  };

  const named = new Set([...[...asked, schema].flatMap((value) => optionsHeld(value, by)), ...(listed ?? [])]);
  const reads = new Map([...named].filter((option) => !listed || listed.includes(option)).map((option) => [option, foldAt(option)]));
  const rest = foldAt(PREF_ELSE);
  if (!isOutermost && [...reads.values()].every((read) => readsSame(read, rest))) return rest;
  /** What `option` would read if it were not named. */
  const without = (option: string): unknown => {
    if (proposals) return foldPlaces([], getOwn(proposals, option), lists, chainOf);
    const above = chainOf?.(by, option).find((id) => id !== option && reads.has(id));
    return above === undefined ? rest : reads.get(above);
  };
  const $in: Record<string, unknown> = {};
  for (const [option, read] of reads) {
    if (readsSame(read, without(option))) reads.delete(option);
    else setOwn($in, option, read);
  }
  return { $by: by, $in, ...(rest === FOLD_NOTHING ? {} : { [PREF_ELSE]: rest }) };
}

/**
 * One value that reads, at every option of every selector, as asking each of `held` in turn does. `held` is nearest
 * first, each what a layer holds, repaired, or {@link FOLD_NOTHING}; `schema` is what the pref holds with nothing
 * stored, and is asked last. A layer is asked for the option, then each ancestor, then its shared value, and has nothing
 * to say where that comes first to an option the schema proposes a value for on its own way to an answer.
 *
 * It is split as `schema` is, then as the nearest layer that answers and is split further. A layer split in another order
 * is read under each option in turn, so no selector splits the answer twice on the way to a value. It names an option
 * only where something held is read there that the option would not read by following its parent, so a layer hidden
 * everywhere leaves no trace. `absent` is held for an option whose walk ends with nothing, short of the shared value.
 */
export function foldLayers(
  held: readonly unknown[], schema: unknown, overridesOf: PrefOverridesLookup, chainOf: PrefChainOf | undefined, absent: unknown = HOLE,
): unknown {
  const asked = held.filter((value) => value !== FOLD_NOTHING);
  if (asked.length === 0) return schema;
  if (!isPrefScope(asked[0])) return asked[0];
  const lists = new Map<string, PrefOverrides | undefined>();
  const listOf = (by: string): PrefOverrides | undefined => {
    if (!lists.has(by)) {
      const list = overridesOf(by);
      lists.set(by, list && !Array.isArray(list) ? Object.fromEntries(Object.entries(list).map(([option, value]) => [option, placesOf(value)])) : list);
    }
    return lists.get(by);
  };
  return mapScopeValues(foldPlaces(asked.map(placesOf), placesOf(schema), listOf, chainOf, true), (value) => (value instanceof Place ? value.value : absent));
}
