// Putting the options of a split value back as their schema has them: what a
// scoped `reset` and a cascading write leave stored. Pure: the store says what
// is held, what the schema gives, and which options are reached.

import { getOwn } from '@weasel-js/registry';
import { isPrefScope, PREF_ELSE, prefOverrideOptions, type PrefChainOf, type PrefOverridesLookup, type PrefScope, type PrefSelection } from '@weasel-js/prefs-schema';
import { proposes } from './repairedOverrides';
import { PREF_NO_MEMBER, prefScopeSupplier, prefStoredSelectors } from '@weasel-js/prefs-schema/internal';

/** The options a reset reaches. */
export interface ScopeReach {
  /** The pref's own selectors, outermost first. */
  selectors: readonly string[];
  /** The option each selector is read at; one left out is read at the shared value. */
  under: PrefSelection;
  /** The selectors the caller named an option of. A value that also stands for other options of one of these is left
   *  alone. At the option named, though not at those below, so is one that only an option of some other selector holds. */
  named: ReadonlySet<string>;
  /** The selectors, each of them `named`, that every option below is reset of too, whole. */
  cascade: ReadonlySet<string>;
  /** Reset only those below, leaving what a write at `under` just set. */
  belowOnly?: boolean;
  overridesOf: PrefOverridesLookup;
  /** The options a scope by a selector may hold a value for; `null` where any may. */
  holdersOf: (by: string) => readonly string[] | null | undefined;
  chainOf?: PrefChainOf;
  /** Whether two held values are one setting. */
  same: (a: unknown, b: unknown) => boolean;
  /** What an option reads where the pref shares nothing. One a list proposes a value for keeps it where the reset makes
   *  what is shared; absent where it can't be stored, so that such an option reads its proposal. */
  unshared?: unknown;
  /** For one layer of several, which gets nothing back for what is taken away: `given` is then `PREF_NO_MEMBER`. */
  layer?: LayerReach;
}

/** What a reset of one layer among several knows of the pref. */
export interface LayerReach {
  /** What the schema splits the pref into. The layer's walk stops at an option this gives a value. */
  schema: unknown;
  /** `held` with what does not fit the pref left out, `PREF_NO_MEMBER` where the layer reads as if it weren't there. */
  kept(held: unknown): unknown;
  /** Whether `held` holds a value that fits the pref, at any depth. */
  holds(held: unknown): boolean;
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

/**
 * What `given`, a value the schema gives, holds at `option` of `by`, whatever order it is split in: `by` splits no part
 * of the answer. Where `by` does not split it, an option a list proposes a value for holds the whole, as it does once a
 * write splits it.
 */
export function givenMemberOf(given: unknown, by: string, option: string, overridesOf: PrefOverridesLookup): unknown {
  if (isPrefScope(given) && given.$by !== by) {
    let out: PrefScope = { $by: given.$by, $in: {} };
    for (const other of [...Object.keys(given.$in), PREF_ELSE]) {
      out = withMember(out, other, givenMemberOf(ownMemberOf(given, given.$by, other), by, option, overridesOf));
    }
    // An option holds its own value only where the schema gives it one: not a split that every option of it leaves empty.
    const nothing = Object.keys(out.$in).length === 0 && !Object.hasOwn(out, PREF_ELSE);
    return nothing && option !== PREF_ELSE ? PREF_NO_MEMBER : bare(out, overridesOf);
  }
  if (!isPrefScope(given) && proposalsOf(overridesOf, by).includes(option)) return given;
  return ownMemberOf(given, by, option);
}

/** A nested proposal supplied by a closed list. */
export function nestedProposalOf(by: string, option: string, overridesOf: PrefOverridesLookup): unknown {
  const list = overridesOf(by);
  const proposed = proposes(list) ? getOwn(list, option) : undefined;
  return isPrefScope(proposed) ? proposed : PREF_NO_MEMBER;
}

/** The options of `by` that `given` holds something for, as {@link givenMemberOf} has it. */
function givenOptionsOf(given: unknown, by: string, overridesOf: PrefOverridesLookup): readonly string[] {
  if (!isPrefScope(given)) return proposalsOf(overridesOf, by);
  if (given.$by === by) return Object.keys(given.$in);
  return [...Object.values(given.$in), given[PREF_ELSE]].flatMap((member) => givenOptionsOf(member, by, overridesOf));
}

/** What `schema`, a value the schema gives, reads as at `option` of `by`, whatever order it is split in. An option of
 *  another selector it splits for nothing there is still one of its own, where a layer's walk stops: it holds an empty split. */
export function schemaAt(schema: unknown, by: string, option: string, overridesOf: PrefOverridesLookup, chainOf: PrefChainOf | undefined): unknown {
  if (!isPrefScope(schema)) return schema;
  if (schema.$by === by) return prefScopeSupplier(schema, option, overridesOf, chainOf).value;
  return [...Object.keys(schema.$in), PREF_ELSE].reduce((out, other) => {
    const member = ownMemberOf(schema, schema.$by, other);
    const read = schemaAt(member, by, option, overridesOf, chainOf);
    return withMember(out, other, read === PREF_NO_MEMBER && member !== PREF_NO_MEMBER ? { $by: by, $in: {} } : read);
  }, { $by: schema.$by, $in: {} } as PrefScope);
}

/** The options of `by` that the walk of one layer among several stops at, holding no value there: each a list proposes a
 *  value for, or `schema` gives one. A plain value the layer holds answers at them until it is split. */
export const stopsOf = (schema: unknown, by: string, overridesOf: PrefOverridesLookup): readonly string[] =>
  [...new Set([...proposalsOf(overridesOf, by), ...givenOptionsOf(schema, by, overridesOf)])];

/** Whether `option` follows `ancestor`, itself left out. Every option follows the shared value. */
export const isBelow = (chainOf: PrefChainOf | undefined, by: string, option: string, ancestor: string): boolean =>
  option !== ancestor && (ancestor === PREF_ELSE || !!chainOf?.(by, option).includes(ancestor));

/** `scope` with `value` at `option`, or nothing there for `PREF_NO_MEMBER`. */
export function withMember(scope: PrefScope, option: string, value: unknown): PrefScope {
  if (option !== PREF_ELSE) {
    const $in = value === PREF_NO_MEMBER
      ? Object.fromEntries(Object.entries(scope.$in).filter(([key]) => key !== option))
      : { ...scope.$in, [option]: value };
    return { ...scope, $in };
  }
  if (value !== PREF_NO_MEMBER) return { ...scope, [PREF_ELSE]: value };
  return { $by: scope.$by, $in: scope.$in };
}

/** One selector met on the way down a held value. */
interface Step {
  by: string;
  /** The option taken, or `PREF_ELSE`. */
  option: string;
  /** Whether that is an option below the one the caller named. */
  below: boolean;
  descendantsOnly?: boolean;
}

const isOwn = (step: Step | undefined): boolean => step !== undefined && step.option !== PREF_ELSE;

/**
 * `held` with each option `reach` names holding what `given`, the pref's value with nothing stored, holds for it, and
 * nothing where that holds nothing. An option a closed list leaves out has no value of its own and is passed over.
 * `held` itself where that changes nothing.
 *
 * In a cascade an option below is put back whole, however the selectors not named split it. Only a selector named, and
 * set to an option of its own or left out of `cascade`, holds part of it back: what stands for that selector's other
 * options stays. An option whose split is left holding nothing follows again, or holds what `given` has for it.
 *
 * It walks `held` in the order it is split, whatever the pref declares now, and splits further only a value that no
 * scope splits, by a selector not met on the way: so no selector splits it twice, which a store could not read.
 *
 * With `layer`, any split it reaches inside another that is left holding nothing goes, so that its option follows again.
 */
export function resetScope(held: unknown, given: unknown, reach: ScopeReach): unknown {
  const { selectors, under, named, cascade, belowOnly, overridesOf, holdersOf, chainOf, same, unshared = PREF_NO_MEMBER, layer } = reach;
  const canHold = (by: string, option: string): boolean => {
    const overrides = overridesOf(by);
    return option === PREF_ELSE || ((!overrides || prefOverrideOptions(overrides).includes(option)) && (holdersOf(by)?.includes(option) ?? true));
  };
  const askedOf = (by: string): string => {
    const asked = getOwn(under, by) ?? PREF_ELSE;
    // A write at an option the list leaves out is made at its nearest listed ancestor, and those below that follow it.
    return belowOnly && !canHold(by, asked) ? chainOf?.(by, asked).find((option) => canHold(by, option)) ?? PREF_ELSE : asked;
  };
  const unmet = (path: readonly Step[]): string[] => selectors.filter((by) => !path.some((step) => step.by === by));
  /** The options that keep a value of their own where a value at the end of `path` is split by `by`. */
  const keepersOf = (by: string, path: readonly Step[]): readonly string[] =>
    layer
      ? stopsOf(path.reduce((schema, step) => schemaAt(schema, step.by, step.option, overridesOf, chainOf), layer.schema), by, overridesOf)
      : proposalsOf(overridesOf, by);
  /** The option of `scope` that answers for `option`, as the pref reads it. */
  const supplierIn = (scope: PrefScope, option: string): string => {
    const kept = layer?.kept(scope);
    return prefScopeSupplier(isPrefScope(kept) ? kept : scope, option, overridesOf, chainOf).option;
  };
  /** Whether what `by` splits is held apart: all its options are reached only in a cascade along it from the shared value. */
  const isApart = (by: string): boolean => named.has(by) && (askedOf(by) !== PREF_ELSE || (cascade.size > 0 && !cascade.has(by)));
  const isBelowOne = (path: readonly Step[]): boolean => path.some(({ below }) => below);

  const walk = (node: unknown, from: unknown, path: readonly Step[]): unknown => {
    if (isBelowOne(path) && ![...unmet(path), ...prefStoredSelectors(node)].some(isApart)) return putBack(node, from);
    return isPrefScope(node) ? walkScope(node, from, path) : walkValue(node, from, path);
  };

  const putBack = (node: unknown, from: unknown): unknown => (same(node, from) ? node : from);

  const walkValue = (node: unknown, from: unknown, path: readonly Step[]): unknown => {
    if ((belowOnly || path.some((step) => step.descendantsOnly)) && !isBelowOne(path)) return node;
    // A shared value may be split by any selector left. An option's own stands for all their options, and is split only
    // to hold apart one the caller named.
    const isOptions = path.some(isOwn);
    const [by] = isOptions ? unmet(path).filter(isApart) : unmet(path);
    if (by === undefined) return isOptions && !path.some((step) => named.has(step.by)) ? node : putBack(node, from);
    // An option holding nothing follows for all of them, and would stop if it held a value for one.
    if (isOwn(path.at(-1)) && node === PREF_NO_MEMBER) return node;
    // Split as a write would split it, by the outermost selector left: each option a list proposes a value for keeps the one it reads now.
    const proposals = keepersOf(by, path);
    const $in = node === PREF_NO_MEMBER ? {} : Object.fromEntries(proposals.map((option) => [option, node]));
    const split = withMember({ $by: by, $in }, PREF_ELSE, node);
    const next = walkScope(split, from, path);
    if (next === split) return node;
    if (node === PREF_NO_MEMBER && !layer && unshared !== PREF_NO_MEMBER && proposals.length > 0) return withUnshared(next, by, proposals, askedOf(by), cascade.has(by), chainOf, unshared);
    // Left out where it holds no option apart. One that shares a split stays, since a value is read in the order it is split.
    const idle = isPrefScope(next) && Object.keys(next.$in).length === 0 && proposals.length === 0 && Object.hasOwn(next, PREF_ELSE);
    return idle && !isPrefScope(next[PREF_ELSE]) ? next[PREF_ELSE] : next;
  };

  const walkScope = (scope: PrefScope, from: unknown, path: readonly Step[]): unknown => {
    const by = scope.$by;
    const isWhole = isBelowOne(path) && !isApart(by);
    // No write makes a value for an option of a selector the pref no longer declares, so it is the one read there.
    const target = selectors.includes(by) ? askedOf(by) : supplierIn(scope, askedOf(by));
    let out = scope;
    const visit = (option: string, below: boolean, descendantsOnly = false): void => {
      const was = ownMemberOf(scope, by, option);
      const nextPath = [...path, { by, option, below, descendantsOnly }];
      const given = givenMemberOf(from, by, option, overridesOf);
      const proposal = !layer && given === PREF_NO_MEMBER ? nestedProposalOf(by, option, overridesOf) : PREF_NO_MEMBER;
      const missing = !layer && !belowOnly && was === PREF_NO_MEMBER && option !== PREF_ELSE;
      const partial = (proposal !== PREF_NO_MEMBER || (missing && given !== PREF_NO_MEMBER))
        && selectors.some((selector) => isApart(selector) && !nextPath.some((step) => step.by === selector));
      const resetTo = partial && given === PREF_NO_MEMBER ? proposal : given;
      const base = missing && partial && resetTo !== PREF_NO_MEMBER
        ? prefScopeSupplier(scope, option, overridesOf, chainOf).value
        : was;
      const restored = walk(base, resetTo, nextPath);
      if (base !== was && restored === base) return;
      const next = partial && proposal !== PREF_NO_MEMBER && same(restored, proposal) ? PREF_NO_MEMBER : restored;
      if (next !== was) out = withMember(out, option, next);
    };
    if (canHold(by, target)) visit(target, false);
    const across = cascade.size > 0 && !named.has(by) && !isWhole;
    if (isWhole || cascade.has(by) || across) {
      const top = selectors.includes(by) ? target : askedOf(by);
      const options = new Set([...Object.keys(scope.$in), ...givenOptionsOf(from, by, overridesOf), PREF_ELSE]);
      for (const option of options) {
        if (across && ownMemberOf(scope, by, option) === PREF_NO_MEMBER) continue;
        if (option !== target && canHold(by, option) && (across || isWhole || isBelow(chainOf, by, option, top))) {
          visit(option, !across && option !== PREF_ELSE, across);
        }
      }
    }
    if (out === scope && path.some((step) => step.descendantsOnly)) return out;
    if (!isLeftEmpty(out, from, path, target)) return out;
    const left = heldApart(scope, from, path);
    return same(left, scope) ? scope : left;
  };

  /** `from` in place of `scope`, an option's split left holding nothing: only at the options the caller named of the selectors held
   *  apart, since it would stand for their others too, which the reset doesn't reach. */
  const heldApart = (scope: PrefScope, from: unknown, path: readonly Step[]): unknown => {
    if (from === PREF_NO_MEMBER || !isBelowOne(path)) return from;
    const apart = [...new Set([...unmet(path), ...prefStoredSelectors(scope)])].filter(isApart);
    const there = apart.reduce((value, by) => schemaAt(value, by, askedOf(by), overridesOf, chainOf), from);
    return apart.reduceRight((inner, by) => withMember({ $by: by, $in: {} }, askedOf(by), inner), there);
  };

  /** Whether `scope`, what is left of a split, holds nothing, where its option would read the default rather than follow
   *  again, or hold what the schema gives it. */
  const isLeftEmpty = (scope: PrefScope, from: unknown, path: readonly Step[], target: string): boolean => {
    if (layer) return path.length > 0 && !hasStoredMember(scope);
    if (isBelowOne(path)) return isHollow(scope, isApart, overridesOf);
    if (from !== PREF_NO_MEMBER) return false;
    const isEmpty = Object.keys(scope.$in).length === 0 && !Object.hasOwn(scope, PREF_ELSE);
    return isEmpty && isOwn(path.at(-1)) && target === PREF_ELSE && [...path, { by: scope.$by }].some(({ by }) => named.has(by))
      && !unmet(path).some((by) => by !== scope.$by && isApart(by));
  };

  return walk(held, given, []);
}

/** What the unvisited options previously read when nothing was shared. */
function withUnshared(
  next: unknown, by: string, proposals: readonly string[], asked: string, cascade: boolean, chainOf: PrefChainOf | undefined, value: unknown,
): unknown {
  if (!isPrefScope(next) || next.$by !== by) return next;
  const isReached = (option: string): boolean => option === asked || (cascade && isBelow(chainOf, by, option, asked));
  return proposals.filter((option) => !Object.hasOwn(next.$in, option) && !isReached(option)).reduce((out, option) => withMember(out, option, value), next);
}

/** Whether there is nothing stored or proposed for the options outside the reset. */
function isHollow(node: unknown, isApart: (by: string) => boolean, overridesOf: PrefOverridesLookup): boolean {
  if (node === PREF_NO_MEMBER) return true;
  if (!isPrefScope(node) || (isApart(node.$by) && proposalsOf(overridesOf, node.$by).length > 0)) return false;
  return [...Object.values(node.$in), ownMemberOf(node, node.$by, PREF_ELSE)]
    .every((member) => isHollow(member, isApart, overridesOf));
}

/** A saved option can outlive its schema and become readable again later. */
export function hasStoredMember(held: unknown): boolean {
  if (held === PREF_NO_MEMBER) return false;
  if (!isPrefScope(held)) return true;
  return (Object.hasOwn(held, PREF_ELSE) && hasStoredMember(held[PREF_ELSE]))
    || Object.values(held.$in).some(hasStoredMember);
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
export function sameScope(a: unknown, b: unknown, { overridesOf, same }: Pick<ScopeReach, 'overridesOf' | 'same'>): boolean {
  return same(bare(a, overridesOf), bare(b, overridesOf));
}
