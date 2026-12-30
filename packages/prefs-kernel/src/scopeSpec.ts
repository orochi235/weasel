// A pref's `scopes`: the selectors its value is kept separately for, read
// into what the scope functions take.

import { createPart } from '@weasel-js/registry';
import { PREF_ELSE, prefStoredSelectors, type PrefOverridesLookup, type PrefOverrides, type PrefScope } from './scope';
import { prefStoredDefault } from './leafValue';
import type { PrefLeaf } from './schema';

/**
 * One selector a pref's value is kept separately for, as labkit's config builder
 * declares it with `.per(selector, overrides?)`. `selector` is the full path of an `enum` pref,
 * or of a selector the schema's root `admits`, whose option the app names as
 * it reads and writes (`at`).
 *
 * With `overrides` the selector is closed, and without, open: see
 * {@link PrefOverrides}. Scopes are the declaration's to say: a reader never
 * splits or joins a pref.
 */
export interface PrefScopeSpec {
  selector: string;
  overrides?: PrefOverrides;
}

/** The selectors a pref's value is kept separately for, outermost first. */
export function prefScopesOf(pref: PrefLeaf): readonly PrefScopeSpec[] {
  return pref.scopes ?? [];
}

/** The override list a pref gives the selector at `selector`, where it is closed. */
export function prefOverridesOf(pref: PrefLeaf, selector: string): PrefOverrides | undefined {
  return pref.scopes?.find((scope) => scope.selector === selector)?.overrides;
}

/** The paths of a pref's selectors, outermost first, where it has any. */
export function declaredSelectorsOf(pref: PrefLeaf): readonly string[] | undefined {
  return pref.scopes?.length ? pref.scopes.map((scope) => scope.selector) : undefined;
}

/** The selectors up to and including `selector`, outermost first. */
export const selectorsThrough = (declared: readonly string[], selector: string): readonly string[] =>
  declared.slice(0, declared.indexOf(selector) + 1);

/** A proposal may only split inward, so reading it cannot return to the selector that chose it. */
export function proposalSplitsInward(leaf: PrefLeaf, selector: string, value: unknown): boolean {
  const outer = selectorsThrough(declaredSelectorsOf(leaf) ?? [], selector);
  return ![...prefStoredSelectors(value)].some((by) => by === selector || outer.includes(by));
}

function guardedLookup(pref: PrefLeaf, fallback: unknown): PrefOverridesLookup {
  const lists = new Map<string, { raw: PrefOverrides; guarded: PrefOverrides }>();
  return (selector) => {
    const raw = prefOverridesOf(pref, selector);
    if (raw === undefined || Array.isArray(raw)) return raw;
    const seen = lists.get(selector);
    if (seen?.raw === raw) return seen.guarded;
    const guarded = Object.fromEntries(Object.entries(raw).map(([key, proposed]) => [
      key, proposalSplitsInward(pref, selector, proposed) ? proposed : fallback,
    ]));
    lists.set(selector, { raw, guarded });
    return guarded;
  };
}

/** The current override lists with outward-split proposals replaced by the pref's default. */
export const prefOverridesLookup = createPart((pref: PrefLeaf): PrefOverridesLookup => guardedLookup(pref, pref.default));

/** {@link prefOverridesLookup} with the fallback in stored form. */
export const prefStoredOverridesLookup = createPart((pref: PrefLeaf): PrefOverridesLookup => guardedLookup(pref, prefStoredDefault(pref)));

const withElse = (by: string, shared: PrefScope): PrefScope => ({ $by: by, $in: {}, [PREF_ELSE]: shared });

/**
 * What a pref holds while nothing is stored for it: its `defaultScope`, or
 * else one scope per selector, outermost first, each holding no value of its
 * own and the next one in as its shared value, the last with none so it
 * reads `default`.
 */
export function prefScopedDefault(pref: PrefLeaf): PrefScope | undefined {
  if (!pref.scopes?.length) return undefined;
  if (pref.defaultScope !== undefined) return pref.defaultScope;
  let inner: PrefScope | undefined;
  for (const scope of [...pref.scopes].reverse()) inner = inner === undefined ? { $by: scope.selector, $in: {} } : withElse(scope.selector, inner);
  return inner;
}

