import type { PrefLeaf } from '@weasel-js/prefs-schema';

/**
 * `leaf` as a named type: the same leaf carrying `name` in its `type` field.
 * Declared once beside the code that reads its value and used wherever a
 * schema wants one, spread with what that place sets for itself
 * (`{ ...GradientStop, name: 'First stop' }`), or as a list's or a map's
 * `item`. `name` is the identifier the type is exported under, which a schema
 * editor prints in place of the leaf's literal.
 */
type NamedLeaf<L, Name extends string> = L extends PrefLeaf ? Omit<L, 'type'> & { type: Name } : never;

export function namedPrefType<L extends PrefLeaf, const Name extends string = string>(name: Name, leaf: L): NamedLeaf<L, Name> {
  return { ...leaf, type: name } as NamedLeaf<L, Name>;
}
