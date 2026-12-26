// Putting the options of a split value back as their schema has them: what a
// scoped `reset` and a cascading write leave stored. Pure: the store says what
// is held, what the schema gives, and which options are reached.

import { deepEqual, getOwn } from '@weasel-js/registry';
import { isPrefScope, PREF_ELSE, prefOverrideOptions, type PrefChainOf, type PrefOverridesLookup, type PrefScope, type PrefSelection } from '@weasel-js/prefs-schema';
import { PREF_NO_MEMBER, prefStoredSelectors } from '@weasel-js/prefs-schema/internal';

/** The options a reset reaches. */
export interface ScopeReach {
  /** The pref's own selectors, outermost first. */
  selectors: readonly string[];
  /** The option each selector is read at; one left out is read at the shared value. */
  under: PrefSelection;
  /** The selectors the caller named an option of. A value held by an option of any other is left alone, since it
   *  stands for every option of these. */
  named: ReadonlySet<string>;
  /** Whether every option below, of the selectors `named`, is reset too. */
  cascade: boolean;
  /** Reset only those below, leaving what a write at `under` just set. */
  belowOnly?: boolean;
  overridesOf: PrefOverridesLookup;
  chainOf?: PrefChainOf;
}

/** What a scope by `by` holds at `option`, own values only, or `PREF_NO_MEMBER`. A value not split by `by` is shared
 *  by all its options. */
export function ownMemberOf(held: unknown, by: string, option: string): unknown {
  if (!isPrefScope(held) || held.$by !== by) return option === PREF_ELSE ? held : PREF_NO_MEMBER;
  if (option === PREF_ELSE) return Object.hasOwn(held, PREF_ELSE) ? held[PREF_ELSE] : PREF_NO_MEMBER;
  return Object.hasOwn(held.$in, option) ? held.$in[option] : PREF_NO_MEMBER;
}

/** The options a closed list proposes values for; none where it only names them. */
const proposalsOf = (overridesOf: PrefOverridesLookup, by: string): readonly string[] => {
  const overrides = overridesOf(by);
  return overrides === undefined || Array.isArray(overrides) ? [] : prefOverrideOptions(overrides);
};

/** What `given`, a value the schema gives, holds at `option` of `by`. Where `by` does not split it, an option a list
 *  proposes a value for holds the whole, as it does once a write splits it. */
export function givenMemberOf(given: unknown, by: string, option: string, overridesOf: PrefOverridesLookup): unknown {
  const whole = !(isPrefScope(given) && given.$by === by) && proposalsOf(overridesOf, by).includes(option);
  return whole ? given : ownMemberOf(given, by, option);
}

/** Whether `option` follows `ancestor`, itself left out. Every option follows the shared value. */
export const isBelow = (chainOf: PrefChainOf | undefined, by: string, option: string, ancestor: string): boolean =>
  option !== ancestor && (ancestor === PREF_ELSE || !!chainOf?.(by, option).includes(ancestor));

function withMember(scope: PrefScope, option: string, value: unknown): PrefScope {
  if (option !== PREF_ELSE) {
    const $in = value === PREF_NO_MEMBER
      ? Object.fromEntries(Object.entries(scope.$in).filter(([key]) => key !== option))
      : { ...scope.$in, [option]: value };
    return { ...scope, $in };
  }
  if (value !== PREF_NO_MEMBER) return { ...scope, [PREF_ELSE]: value };
  return { $by: scope.$by, $in: scope.$in };
}

/** Where a walk down a held value has got to. */
interface Place {
  /** The pref's selectors not met yet. */
  rest: readonly string[];
  /** Whether the value here is a shared one, which the selectors in `rest` may still split. An option's own is not. */
  shared: boolean;
  /** Whether an option's own value was entered on the way. */
  own: boolean;
  /** Whether a selector the caller named was met. */
  named: boolean;
  /** Whether each option taken was the one `under` names, rather than one below it. */
  target: boolean;
}

/** The selector a shared value is split by next: the outermost not met, unless `held`, or else what the schema gives,
 *  is split by another and holds that one further in. */
function nextSelector(held: unknown, given: unknown, rest: readonly string[]): string | undefined {
  if (isPrefScope(held)) {
    if (!rest.includes(held.$by)) return rest[0];
    const inside = prefStoredSelectors(held);
    return rest.slice(0, rest.indexOf(held.$by)).find((selector) => !inside.has(selector)) ?? held.$by;
  }
  return isPrefScope(given) && rest.includes(given.$by) ? given.$by : rest[0];
}

/**
 * `held` with each option `reach` names holding what `given`, the pref's value with nothing stored, holds for it, and
 * nothing where that holds nothing. An option a closed list leaves out has no value of its own and is passed over.
 * `held` itself where that changes nothing.
 */
export function resetScope(held: unknown, given: unknown, reach: ScopeReach): unknown {
  const { under, named, cascade, belowOnly, overridesOf, chainOf } = reach;

  const settle = (node: unknown, from: unknown, place: Place): unknown => {
    if ((place.target && belowOnly) || (place.own && !place.named)) return node;
    return node !== PREF_NO_MEMBER && from !== PREF_NO_MEMBER && deepEqual(node, from) ? node : from;
  };

  const walk = (node: unknown, from: unknown, place: Place): unknown => {
    // An option below is put back whole, unless a selector named splits it further.
    if (!place.target && !(isPrefScope(node) && [...prefStoredSelectors(node)].some((by) => named.has(by)))) return settle(node, from, place);
    const by = place.shared ? nextSelector(node, from, place.rest) : isPrefScope(node) && place.rest.includes(node.$by) ? node.$by : undefined;
    if (by === undefined) return settle(node, from, place);
    if (isPrefScope(node) && node.$by === by) return walkScope(node, from, place);
    // Split as a write would split it: each option a list proposes a value for keeps the one it reads now.
    const $in = node === PREF_NO_MEMBER ? {} : Object.fromEntries(proposalsOf(overridesOf, by).map((option) => [option, node]));
    const split = withMember({ $by: by, $in }, PREF_ELSE, node);
    const next = walkScope(split, from, place) as PrefScope;
    if (next === split) return node;
    const plain = Object.keys(next.$in).length === 0 && proposalsOf(overridesOf, by).length === 0;
    return plain && Object.hasOwn(next, PREF_ELSE) ? next[PREF_ELSE] : next;
  };

  const walkScope = (scope: PrefScope, from: unknown, place: Place): unknown => {
    const by = scope.$by;
    const overrides = overridesOf(by);
    const list = overrides && prefOverrideOptions(overrides);
    const holds = (option: string): boolean => option === PREF_ELSE || !list || list.includes(option);
    const asked = getOwn(under, by) ?? PREF_ELSE;
    // A write at an option the list leaves out is made at its nearest listed ancestor, and those below that follow it.
    const target = belowOnly && !holds(asked) ? chainOf?.(by, asked).find(holds) ?? PREF_ELSE : asked;
    let out = scope;
    const visit = (option: string, onTarget: boolean): void => {
      const was = ownMemberOf(scope, by, option);
      const next = walk(was, givenMemberOf(from, by, option, overridesOf), {
        rest: place.rest.filter((selector) => selector !== by),
        shared: option === PREF_ELSE,
        own: place.own || option !== PREF_ELSE,
        named: place.named || named.has(by),
        target: place.target && onTarget,
      });
      if (next !== was) out = withMember(out, option, next);
    };
    if (holds(target)) visit(target, true);
    if (cascade && named.has(by)) {
      const givenOptions = isPrefScope(from) && from.$by === by ? Object.keys(from.$in) : proposalsOf(overridesOf, by);
      for (const option of new Set([...Object.keys(scope.$in), ...givenOptions])) {
        if (holds(option) && isBelow(chainOf, by, option, target)) visit(option, false);
      }
    }
    // An option's own split left holding nothing would read the default, where the option is to follow again.
    const emptied = Object.keys(out.$in).length === 0 && !Object.hasOwn(out, PREF_ELSE);
    const follows = !place.shared && from === PREF_NO_MEMBER && (target === PREF_ELSE || !place.target);
    return emptied && follows ? settle(out, from, place) : out;
  };

  return walk(held, given, { rest: reach.selectors, shared: true, own: false, named: false, target: true });
}

/** `held` with each scope that no option splits, and no list proposes a value for, read as what it shares: two values
 *  that read alike for that alone come out the same. */
function bare(held: unknown, overridesOf: PrefOverridesLookup, shared = true): unknown {
  if (!isPrefScope(held)) return held;
  const rest = bare(ownMemberOf(held, held.$by, PREF_ELSE), overridesOf);
  const members = Object.entries(held.$in).map(([option, member]) => [option, bare(member, overridesOf, false)] as const);
  if (members.length === 0 && proposalsOf(overridesOf, held.$by).length === 0 && (shared || rest !== PREF_NO_MEMBER)) return rest;
  return withMember({ $by: held.$by, $in: Object.fromEntries(members) }, PREF_ELSE, rest);
}

/** Whether two held values of one pref read the same at every option. */
export function sameScope(a: unknown, b: unknown, overridesOf: PrefOverridesLookup): boolean {
  return deepEqual(bare(a, overridesOf), bare(b, overridesOf));
}

/** `held` without the members holding `undefined`, which no record can store. */
export function withoutEmpty(held: unknown): unknown {
  if (!isPrefScope(held)) return held;
  const $in = Object.fromEntries(Object.entries(held.$in).filter(([, member]) => member !== undefined).map(([option, member]) => [option, withoutEmpty(member)]));
  const rest = ownMemberOf(held, held.$by, PREF_ELSE);
  return withMember({ $by: held.$by, $in }, PREF_ELSE, rest === undefined ? PREF_NO_MEMBER : withoutEmpty(rest));
}
