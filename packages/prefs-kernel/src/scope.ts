// A value held once per option of an enum leaf: the stored shape, and what
// reads and rewrites it. Nothing here knows a schema; the store supplies the
// options, the order, which options keep their own value, and how a value
// is repaired and blended.

import { deepEqual, getOwn, isPlainObject, setOwn } from '@weasel-js/registry';

/** The key of a scope's shared value: what every option without a value of its own reads and writes. */
export const PREF_ELSE = '$else';

/**
 * A pref's value split by another leaf: one value for each option of the
 * `enum` leaf at `$by`, or of a selector that is no leaf, whose option the app names.
 * A value may itself be a scope, by a second selector. The alternatives are
 * folded by weight when the value is read, and a plain setting of the
 * selector gives one of them all of it.
 */
export interface PrefScope {
  /** The full path of the selector whose options key `$in`. */
  $by: string;
  $in: Record<string, unknown>;
  /** The value shared by every option that keeps none of its own. */
  [PREF_ELSE]?: unknown;
}

/**
 * One override list of a pref's scope: the options of its selector that keep
 * a value of their own, by name, or by name with the value each reads before
 * one is written. A selector given one is closed; every option it leaves out
 * shares the scope's {@link PREF_ELSE} value. A selector given none is open:
 * once split, an option keeps a value of its own once one is written for it.
 */
export type PrefOverrides = readonly string[] | Readonly<Record<string, unknown>>;

/** A pref's override list for each selector, where it gives one. */
export type PrefOverridesLookup = (selector: string) => PrefOverrides | undefined;

const named = (overrides: PrefOverrides): overrides is readonly string[] => Array.isArray(overrides);

/** The options an override list names. */
export function prefOverrideOptions(overrides: PrefOverrides): readonly string[] {
  return named(overrides) ? overrides : Object.keys(overrides);
}

/** A value for each selector a read is made under: its path, then the option chosen. */
export type PrefSelection = Readonly<Record<string, string>>;

/** A weight for each option of each selector, by the selector's path. An option left out weighs nothing. */
export type PrefWeights = Readonly<Record<string, Readonly<Record<string, number>>>>;

/** One alternative of a split value, and its share of the whole. */
export interface PrefWeighted {
  value: unknown;
  weight: number;
}

const hasRest = (scope: PrefScope): boolean => Object.hasOwn(scope, PREF_ELSE);
const restOr = (scope: PrefScope, absent: unknown): unknown => (hasRest(scope) ? scope[PREF_ELSE] : absent);
const withRest = (scope: PrefScope, rest: unknown): PrefScope => ({ ...scope, [PREF_ELSE]: rest });

/** Whether `value` is a {@link PrefScope}: an object of `$by` and `$in`, and the shared value if any, and nothing else. */
export function isPrefScope(value: unknown): value is PrefScope {
  if (!isPlainObject(value)) return false;
  const keys = Object.keys(value).length - (Object.hasOwn(value, PREF_ELSE) ? 1 : 0);
  return keys === 2 && typeof value.$by === 'string' && isPlainObject(value.$in);
}

/**
 * `value` with every scope in it that was stored as `{ $by, $of }`, the shape
 * before the values' key was renamed, in the current shape. The same value
 * when it holds none.
 */
export function upgradeScope(value: unknown): unknown {
  if (isPrefScope(value)) return mapMembers(value, upgradeScope);
  const old = isPlainObject(value) && Object.keys(value).length === 2 && typeof value.$by === 'string' && isPlainObject(value.$of);
  return old ? mapMembers({ $by: value.$by as string, $in: value.$of as Record<string, unknown> }, upgradeScope) : value;
}

/** The weights a plain selection amounts to: all of each selector's on the option chosen. */
export function selectionWeights(selection: PrefSelection): PrefWeights {
  return Object.fromEntries(Object.entries(selection).map(([path, option]) => [path, { [option]: 1 }]));
}

/** Whether `option` of the scope's selector is one a closed list leaves out, which shares the shared value. */
const shares = (scope: PrefScope, option: string, overridesOf: PrefOverridesLookup | undefined): boolean => {
  const overrides = overridesOf?.(scope.$by);
  return overrides !== undefined && !prefOverrideOptions(overrides).includes(option);
};

/**
 * What one option of the scope's own selector reads: its own value where it
 * has one and may (an option a closed list leaves out never does); else,
 * for an option a closed list proposes a value for, that; else the shared
 * value. No option named reads the shared value too. Whatever is held
 * nothing for reads as `absent`.
 */
export function prefScopeOptionValue(scope: PrefScope, option: string | undefined, absent: unknown, overridesOf?: PrefOverridesLookup): unknown {
  const member = prefScopeMember(scope, option, overridesOf);
  return member === PREF_NO_MEMBER ? absent : member;
}

/** What {@link prefScopeMember} answers for an option the scope holds nothing for. */
export const PREF_NO_MEMBER: unique symbol = Symbol('no member');

/**
 * {@link prefScopeOptionValue}, answering {@link PREF_NO_MEMBER} where it would read `absent`. A walk down nested
 * scopes stops there, so a fallback that is itself a scope is read as it is rather than resolved again.
 */
export function prefScopeMember(scope: PrefScope, option: string | undefined, overridesOf?: PrefOverridesLookup): unknown {
  if (option === undefined || shares(scope, option, overridesOf)) return restOr(scope, PREF_NO_MEMBER);
  const own = ownOrProposed(scope, option, overridesOf);
  return own === PREF_NO_MEMBER ? restOr(scope, PREF_NO_MEMBER) : own;
}

function proposedMember(by: string, option: string, overridesOf: PrefOverridesLookup | undefined): unknown {
  const overrides = overridesOf?.(by);
  return overrides && !named(overrides) && Object.hasOwn(overrides, option) ? getOwn(overrides, option) : PREF_NO_MEMBER;
}

function ownOrProposed(scope: PrefScope, option: string, overridesOf: PrefOverridesLookup | undefined): unknown {
  return Object.hasOwn(scope.$in, option) ? getOwn(scope.$in, option) : proposedMember(scope.$by, option, overridesOf);
}

/**
 * Every alternative of `stored` that weighs something under `weights`, each
 * with its share: the product of the weights on the way down to it, scaled so
 * the heaviest weighs 1, carried as logs where the product overflows, so finite
 * weights stay finite however deep they multiply. An option the scope holds nothing for reads as `absent`, and a
 * selector `weights` leaves out reads the shared value, or `absent` where there
 * is none. Members come in the order `optionsOf` lists each selector's options
 * where it gives them, else the order `weights` lists them.
 */
export function weighScope(
  stored: unknown, weights: PrefWeights, absent: unknown, overridesOf?: PrefOverridesLookup,
  optionsOf?: (selector: string) => readonly string[] | null | undefined,
): PrefWeighted[] {
  const values: unknown[] = [];
  const products: number[] = [];
  const logs: number[] = [];
  const push = (value: unknown, product: number, log: number): void => {
    values.push(value);
    products.push(product);
    logs.push(log);
  };
  const walk = (value: unknown, product: number, log: number): void => {
    if (!isPrefScope(value)) {
      push(value, product, log);
      return;
    }
    const given = getOwn(weights, value.$by);
    if (given === undefined) {
      if (hasRest(value)) walk(value[PREF_ELSE], product, log);
      else push(absent, product, log);
      return;
    }
    const before = values.length;
    for (const option of inOrder(Object.keys(given), optionsOf?.(value.$by))) {
      const share = getOwn(given, option)!;
      if (!(share > 0)) continue;
      const member = prefScopeMember(value, option, overridesOf);
      if (member === PREF_NO_MEMBER) push(absent, product * share, log + Math.log(share));
      else walk(member, product * share, log + Math.log(share));
    }
    if (values.length === before) push(absent, product, log);
  };
  walk(stored, 1, 0);
  const weightAt = scaled(products, logs);
  return values.map((value, i) => ({ value, weight: weightAt(i) }));
}

/** The greatest of `of`. `Math.max(...of)` throws past the engine's argument limit, which nested selectors reach. */
const greatest = (of: readonly number[]): number => of.reduce((most, each) => Math.max(most, each), -Infinity);

/**
 * Each alternative's weight scaled to the heaviest: its product divided by the heaviest's, or, where a product
 * overflowed or underflowed, from its log. An infinite weight stays infinite, and the finite ones beside it weigh
 * nothing, for the blend to settle.
 */
function scaled(products: readonly number[], logs: readonly number[]): (i: number) => number {
  if (products.every((p) => p > 0 && p < Infinity)) {
    const most = greatest(products);
    return (i) => products[i]! / most;
  }
  const most = greatest(logs);
  return (i) => (most === Infinity ? (logs[i] === Infinity ? Infinity : 0) : Math.exp(logs[i]! - most));
}

/** `keys` in the order `declared` lists them, then the rest as they come: object keys put integer-like ones first. */
const inOrder = (keys: readonly string[], declared: readonly string[] | null | undefined): readonly string[] =>
  declared ? [...[...new Set(declared)].filter((option) => keys.includes(option)), ...keys.filter((key) => !declared.includes(key))] : keys;

/** The one value `selection` names. A selector it leaves out reads the shared value; an option the scope holds nothing
 *  for reads as `absent`, as it is, a scope too. */
export function prefScopeValue(stored: unknown, selection: PrefSelection, absent: unknown, overridesOf?: PrefOverridesLookup): unknown {
  let value = stored;
  while (isPrefScope(value)) {
    value = prefScopeMember(value, getOwn(selection, value.$by), overridesOf);
    if (value === PREF_NO_MEMBER) return absent;
  }
  return value;
}

/** `stored` without the values of options a closed list leaves out, which no read reaches, at any depth. The same value when there are none. */
export function dropUnlisted(stored: unknown, overridesOf: PrefOverridesLookup | undefined): unknown {
  if (!overridesOf || !isPrefScope(stored)) return stored;
  const overrides = overridesOf(stored.$by);
  const list = overrides && prefOverrideOptions(overrides);
  const stale = list ? Object.keys(stored.$in).filter((option) => !list.includes(option)) : [];
  const kept = stale.length ? { ...stored, $in: Object.fromEntries(Object.entries(stored.$in).filter(([option]) => list!.includes(option))) } : stored;
  return mapMembers(kept, (inner) => dropUnlisted(inner, overridesOf));
}

/**
 * `stored` written as `selectors`, the pref's scopes outermost first, declare
 * it, with the value `under` names replaced by `next`. Each scope on the way
 * down is made the declared one first, so nothing reads differently for it:
 * a plain value becomes the shared value of the scope it stands in for, and
 * a value split by any other selector becomes the shared value it reads under
 * `now`, the selection the reader sees. An option a closed list proposes a
 * value for keeps that shared value as its own. An option's own value is plain, and
 * a write replaces it whole, unless it is split already by the next selector
 * in, as a nested default or the value a closed list proposes holds it: then
 * the write goes on into that. Clearing an option with no value of its own
 * (`next` undefined) leaves it reading what is proposed.
 */
export function writeDeclared(
  stored: unknown, selectors: readonly string[], under: PrefSelection, now: PrefSelection, next: unknown, absent: unknown,
  overridesOf?: PrefOverridesLookup, held = true, defaults?: unknown,
): unknown {
  const [by, ...inner] = selectors;
  if (!held && next === undefined) return stored;
  if (by === undefined) return next;
  let scope: PrefScope;
  if (isPrefScope(stored) && stored.$by === by) scope = stored;
  else {
    const shared = isPrefScope(stored) ? prefScopeValue(stored, now, absent, overridesOf) : stored;
    scope = held ? { $by: by, $in: proposedHeld(by, shared, overridesOf), [PREF_ELSE]: shared } : { $by: by, $in: proposedHeld(by, absent, overridesOf) };
  }
  const option = getOwn(under, by);
  const declared = isPrefScope(defaults) && defaults.$by === by ? defaults : undefined;
  if (option === undefined || shares(scope, option, overridesOf)) {
    const hasShared = hasRest(scope);
    const shared = writeDeclared(scope[PREF_ELSE], inner, under, now, next, absent, overridesOf, hasShared, declared?.[PREF_ELSE]);
    return !hasShared && shared === undefined ? scope : withRest(scope, shared);
  }
  const own = next === undefined ? getOwn(scope.$in, option) : ownOrProposed(scope, option, overridesOf);
  if (!isPrefScope(own) || own.$by !== inner[0]) return { ...scope, $in: { ...scope.$in, [option]: next } };
  const hasDefault = declared !== undefined && Object.hasOwn(declared.$in, option);
  const proposed = next === undefined && !hasDefault ? proposedMember(by, option, overridesOf) : PREF_NO_MEMBER;
  const kept = isPrefScope(proposed) && proposed.$by === own.$by
    ? restoreProposed(own, proposed, under, overridesOf)
    : writeDeclared(own, inner, under, now, next, absent, overridesOf, true, declared && getOwn(declared.$in, option));
  const $in = { ...scope.$in };
  if (proposed !== PREF_NO_MEMBER && deepEqual(kept, proposed)) Reflect.deleteProperty($in, option);
  else setOwn($in, option, kept);
  return { ...scope, $in };
}

/** Restores one selection of a copied proposal, retaining edits to its other selections. */
function restoreProposed(held: PrefScope, proposed: PrefScope, under: PrefSelection, overridesOf?: PrefOverridesLookup): PrefScope {
  const option = getOwn(under, held.$by);
  const supplied = prefScopeMember(proposed, option, overridesOf);
  const own = prefScopeMember(held, option, overridesOf);
  const restored = isPrefScope(own) && isPrefScope(supplied) && own.$by === supplied.$by
    ? restoreProposed(own, supplied, under, overridesOf)
    : supplied;
  if (option === undefined || shares(held, option, overridesOf)) {
    if (restored !== PREF_NO_MEMBER) return withRest(held, restored);
    return { $by: held.$by, $in: held.$in };
  }
  const $in = { ...held.$in };
  if (restored === PREF_NO_MEMBER || (!Object.hasOwn(proposed.$in, option) && deepEqual(restored, supplied)
    && deepEqual(prefScopeMember({ ...held, $in: {} }, option, overridesOf), supplied))) Reflect.deleteProperty($in, option);
  else setOwn($in, option, restored);
  return { ...held, $in };
}

/** An own value of `shared` for each option a closed list proposes a value for, which read `shared` before the scope
 *  it stands in for was made, so making it changes none of them. */
function proposedHeld(by: string, shared: unknown, overridesOf: PrefOverridesLookup | undefined): Record<string, unknown> {
  const overrides = overridesOf?.(by);
  return overrides === undefined || named(overrides) ? {} : Object.fromEntries(Object.keys(overrides).map((option) => [option, shared]));
}

function mapMembers(scope: PrefScope, fn: (member: unknown) => unknown): PrefScope {
  let out: Record<string, unknown> | undefined;
  for (const [option, value] of Object.entries(scope.$in)) {
    const next = fn(value);
    if (next === value) continue;
    out ??= { ...scope.$in };
    setOwn(out, option, next);
  }
  const mapped = out ? { ...scope, $in: out } : scope;
  if (!hasRest(scope)) return mapped;
  const rest = fn(scope[PREF_ELSE]);
  return rest === scope[PREF_ELSE] ? mapped : withRest(mapped, rest);
}

/** `stored` with each alternative mapped, at any depth. The same value when no value changed. */
export function mapScopeValues(stored: unknown, fn: (value: unknown) => unknown): unknown {
  return isPrefScope(stored) ? mapMembers(stored, (inner) => mapScopeValues(inner, fn)) : fn(stored);
}

/** The path of every selector `stored` is split by, outermost first. */
export function prefStoredSelectors(stored: unknown): Set<string> {
  const out = new Set<string>();
  const walk = (value: unknown): void => {
    if (!isPrefScope(value)) return;
    out.add(value.$by);
    for (const inner of Object.values(value.$in)) walk(inner);
    if (hasRest(value)) walk(value[PREF_ELSE]);
  };
  walk(stored);
  return out;
}

/**
 * What a stored scope reads as: each value repaired, and left out a key that
 * is none of its selector's options or one a closed list leaves out.
 * `optionsOf` gives a selector's options, `null` for a selector that is no leaf, whose
 * keys are all kept. `undefined` when it is split by a selector not in
 * `allowed`, by one `optionsOf` has no options for, or by the same one twice
 * on the way to a value.
 */
export function repairScope(
  stored: unknown,
  allowed: readonly string[],
  optionsOf: (path: string) => readonly string[] | null | undefined,
  repairMember: (value: unknown) => unknown,
  overridesOf?: PrefOverridesLookup,
): unknown {
  const BAD = Symbol('bad');
  const walk = (value: unknown, met: readonly string[]): unknown => {
    if (!isPrefScope(value)) return repairMember(value);
    const options = allowed.includes(value.$by) && !met.includes(value.$by) ? optionsOf(value.$by) : undefined;
    if (options === undefined) return BAD;
    const inner = [...met, value.$by];
    const kept: [string, unknown][] = [];
    for (const option of options ?? Object.keys(value.$in)) {
      if (!Object.hasOwn(value.$in, option) || shares(value, option, overridesOf)) continue;
      const read = walk(value.$in[option], inner);
      if (read === BAD) return BAD;
      kept.push([option, read]);
    }
    const out: PrefScope = { $by: value.$by, $in: Object.fromEntries(kept) };
    if (!hasRest(value)) return out;
    const rest = walk(value[PREF_ELSE], inner);
    return rest === BAD ? BAD : withRest(out, rest);
  };
  const read = walk(stored, []);
  return read === BAD ? undefined : read;
}
