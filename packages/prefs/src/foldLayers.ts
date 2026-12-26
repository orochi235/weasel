// What several layers hold for one pref, as the one value they read as
// together. Pure: the store says what each holds and what the schema gives.

import { setOwn } from '@weasel-js/registry';
import { isPrefScope, PREF_ELSE, prefOverrideOptions, type PrefChainOf, type PrefOverridesLookup, type PrefScope } from '@weasel-js/prefs-schema';
import { PREF_NO_MEMBER, prefScopeSupplier, prefStoredSelectors } from '@weasel-js/prefs-schema/internal';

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

/** Every option of `by` that `held` holds something for, at any depth. */
const optionsHeld = (held: unknown, by: string): readonly string[] => {
  if (!isPrefScope(held)) return [];
  return held.$by === by ? Object.keys(held.$in) : [...Object.values(held.$in), held[PREF_ELSE]].flatMap((member) => optionsHeld(member, by));
};

/**
 * One value that reads, at every option of every selector, as asking each of `held` in turn does. `held` is nearest
 * first, each what a layer holds, repaired, or {@link FOLD_NOTHING}; `schema` is what the pref holds with nothing
 * stored, and is asked last. A layer is asked for the option, then each ancestor, then its shared value, and has nothing
 * to say where that comes first to an option the schema proposes a value for on its own way to an answer.
 *
 * It is split as `schema` is, then as the nearest layer that is split further. A layer split in another order is read
 * under each option in turn, so no selector splits the answer twice on the way to a value. An option that only a layer
 * hidden there names is left out, as is one a closed list proposes a value for and no layer supplies. `absent` is
 * held for an option whose walk ends with nothing, short of the shared value.
 */
export function foldLayers(
  held: readonly unknown[], schema: unknown, overridesOf: PrefOverridesLookup, chainOf: PrefChainOf | undefined, absent: unknown = HOLE,
): unknown {
  const asked = held.filter((value) => value !== FOLD_NOTHING);
  if (asked.length === 0) return schema;
  const nearest = asked[0];
  if (!isPrefScope(nearest)) return nearest;
  const by = isPrefScope(schema) ? schema.$by : nearest.$by;
  const list = overridesOf(by);
  const isListed = (option: string): boolean => !list || prefOverrideOptions(list).includes(option);
  const isProposed = (option: string): boolean => !!list && !Array.isArray(list) && Object.hasOwn(list, option);
  const isGiven = (option: string): boolean => isPrefScope(schema) && Object.hasOwn(schema.$in, option);

  /** What `value` holds with every split of it by `by` read at `option`, and whether any of those walks ends there. */
  const readAt = (value: unknown, option: string): { value: unknown; endsHere: boolean } => {
    if (!isPrefScope(value)) return { value, endsHere: false };
    if (value.$by === by) {
      const step = layerStep(value, option, isGiven, overridesOf, chainOf);
      return { value: step.value, endsHere: step.option === option };
    }
    if (!prefStoredSelectors(value).has(by)) return { value, endsHere: false };
    let endsHere = false;
    const memberAt = (member: unknown): unknown => {
      const read = readAt(member, option);
      endsHere ||= read.endsHere;
      return read.value;
    };
    // An option left holding nothing stays named: a walk that comes to it goes no further.
    const $in: Record<string, unknown> = {};
    for (const [other, member] of Object.entries(value.$in)) setOwn($in, other, memberAt(member));
    const rest = Object.hasOwn(value, PREF_ELSE) ? memberAt(value[PREF_ELSE]) : FOLD_NOTHING;
    return { value: { $by: value.$by, $in, ...(rest === FOLD_NOTHING ? {} : { [PREF_ELSE]: rest }) }, endsHere };
  };
  const foldAt = (reads: readonly { value: unknown }[], option: string): unknown => {
    const last = isPrefScope(schema) ? prefScopeSupplier(schema, option, overridesOf, chainOf).value : schema;
    return foldLayers(reads.map(({ value }) => value), last, overridesOf, chainOf, absent);
  };

  const $in: Record<string, unknown> = {};
  const named = [...asked, schema].flatMap((value) => optionsHeld(value, by));
  for (const option of new Set([...named, ...(list ? prefOverrideOptions(list) : [])].filter(isListed))) {
    const reads = asked.map((value) => readAt(value, option));
    if (isProposed(option)) {
      if (!isGiven(option) && isPrefScope(schema) && reads.every(({ value }) => value === FOLD_NOTHING)) continue;
    } else {
      // Where no layer up to the first that answers in full ends its walk here, it reads as its nearest ancestor does;
      // but where that first one is split further, what the schema gives here decides where its walks stop.
      const full = reads.findIndex(({ value }) => value !== FOLD_NOTHING && !isPrefScope(value));
      const reached = full < 0 ? reads : reads.slice(0, full + 1);
      const isSettled = full >= 0 && reached.slice(0, -1).every(({ value }) => value === FOLD_NOTHING);
      if (!reached.some(({ endsHere }) => endsHere) && (isSettled || !isGiven(option))) continue;
    }
    const value = foldAt(reads, option);
    setOwn($in, option, value === FOLD_NOTHING ? absent : value);
  }
  const rest = foldAt(asked.map((value) => readAt(value, PREF_ELSE)), PREF_ELSE);
  return { $by: by, $in, ...(rest === FOLD_NOTHING ? {} : { [PREF_ELSE]: rest }) };
}
