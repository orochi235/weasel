// What a stored scope may be split by: the selectors a store knows, and the options of each.

import type { PrefLeaf } from '@weasel-js/prefs-schema';
import { declaredSelectorsOf } from '@weasel-js/prefs-schema/internal';

/** The selectors of a store's schema. */
export interface SelectorSource {
  /** The options of each leaf a value may be split by. */
  selectors: ReadonlyMap<string, readonly string[]>;
  /** The options of every leaf a stored scope may be split by and still read, declared or not; `selectors` where absent. */
  readSelectors?: ReadonlyMap<string, readonly string[]>;
  /** The admitted selectors: paths the schema admits as no pref, whose options the app names. */
  admitted?: ReadonlySet<string>;
  /** The groups of each leaf a value may be split by: a scope holds a value for one, and the leaf is never set to it. */
  groups?: ReadonlyMap<string, readonly string[]>;
}

/** The selectors a read folds by: every leaf a stored scope may be split by, declared or not. */
export const readSelectorsOf = (source: Pick<SelectorSource, 'selectors' | 'readSelectors'>): ReadonlyMap<string, readonly string[]> =>
  source.readSelectors ?? source.selectors;

/** Every selector a stored scope may be split by and still read: the schema's, declared or admitted. */
export const knownSelectorsOf = (source: SelectorSource): string[] => [...readSelectorsOf(source).keys(), ...(source.admitted ?? [])];

/** A selector's options: `null` for an admitted one, and `undefined` for a path that is neither. */
export const optionsOf = (source: SelectorSource, path: string): readonly string[] | null | undefined =>
  readSelectorsOf(source).get(path) ?? (source.admitted?.has(path) ? null : undefined);

/** What a scope by the selector at `path` may hold a value for: its options and then its groups, as {@link optionsOf} answers. */
export const holdersOf = (source: SelectorSource, path: string): readonly string[] | null | undefined => {
  const options = optionsOf(source, path);
  const groups = source.groups?.get(path);
  return options && groups ? [...options, ...groups] : options;
};

/** The selectors a write splits `leaf` by, outermost first: each it declares that a read takes, once. */
export const writtenSelectorsOf = (source: SelectorSource, leaf: PrefLeaf): string[] =>
  [...new Set(declaredSelectorsOf(leaf))].filter((path) => optionsOf(source, path) !== undefined);
