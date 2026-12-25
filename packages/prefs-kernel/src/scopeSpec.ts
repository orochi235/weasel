// A pref's `scopes`: the selectors its value is kept separately for, read
// into what the scope functions take.

import { createPart } from '@weasel-js/registry';
import { PREF_ELSE, type PrefOverridesLookup, type PrefOverrides, type PrefScope } from './scope';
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

/** {@link prefOverridesOf} for one pref, as the scope functions take it. It reads the pref's `scopes` on each call,
 *  so a scope given `overrides` after a first read is closed from then on. */
export const prefOverridesLookup = createPart((pref: PrefLeaf): PrefOverridesLookup => (selector) => prefOverridesOf(pref, selector));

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

