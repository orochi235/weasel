// Short forms for writing a schema by hand. Each returns the plain data a
// literal would: nothing reads a schema differently for how it was written.

import type { ColorRamp } from '@weasel-js/paint';
import type { PrefAction, PrefActions } from './action';
import type { PrefGroup, PrefSection } from './groups';
import type { PrefLabel, PrefSeparator } from './label';
import type { PrefBoolean, PrefColor, PrefEnumBase, PrefLeaf, PrefNumberBase, PrefString } from './schema';

/** What a builder takes after the leaf's name and default: any of the leaf's other fields. */
export type PrefLeafRest<L> = Partial<Omit<L, 'kind' | 'name' | 'default'>>;

/** A builder's leaf with the declared storage options preserved. */
export type PrefBuiltLeaf<L, R> =
  Omit<L, keyof R & ('auto' | 'encoding')> & Pick<R, keyof R & ('auto' | 'encoding')>;

/** A leaf of `rest`'s fields, but for its kind, name, default, and the fields of `own`: those are the builder's arguments,
 *  whatever a wider `rest` holds. */
const leaf = <L>(kind: PrefLeaf['kind'], name: string, def: unknown, rest: object | undefined, own: object = {}): L =>
  Object.assign({ kind, name, description: '', default: def }, rest, { kind, name, default: def }, own) as L;

/** The label of an enum option given as its value alone: the value with its first letter raised. */
const labeled = (value: string): string => {
  const first = value.codePointAt(0);
  if (first === undefined) return value;
  const letter = String.fromCodePoint(first);
  return letter.toUpperCase() + value.slice(letter.length);
};

/**
 * Builders for a preferences schema, each returning what the literal would
 * hold. `pref.group('View', { grid: pref.boolean('Grid', true) })` is
 * `{ name: 'View', children: { grid: { kind: 'boolean', name: 'Grid', description: '', default: true } } }`,
 * and its paths and value types are read from it the same way.
 */
export const pref = {
  /** A group: `children` nest under its key, which is a segment of their paths. */
  group<const C extends Record<string, PrefLeaf | PrefGroup>>(
    name: string,
    children: C,
    options?: Omit<PrefGroup, 'name' | 'children'>,
  ): Omit<PrefGroup, 'children'> & { children: C } {
    return Object.assign({ name }, options, { name, children });
  },

  /** A section: a heading over `members`, whose key adds nothing to their paths. */
  section<const M extends Record<string, PrefLeaf | PrefSection>>(
    name: string,
    members: M,
    options?: Omit<PrefSection, 'name' | 'members'>,
  ): Omit<PrefSection, 'members'> & { members: M } {
    return Object.assign({ name }, options, { name, members });
  },

  number<const R extends PrefLeafRest<PrefNumberBase> = Record<never, never>>(
    name: string, def: number, rest?: R & PrefLeafRest<PrefNumberBase>,
  ): PrefBuiltLeaf<PrefNumberBase & { default: number; clearable?: false }, R> {
    return leaf('number', name, def, rest);
  },

  boolean<const R extends PrefLeafRest<PrefBoolean> = Record<never, never>>(
    name: string, def: boolean, rest?: R & PrefLeafRest<PrefBoolean>,
  ): PrefBuiltLeaf<PrefBoolean, R> {
    return leaf('boolean', name, def, rest);
  },

  string<const R extends PrefLeafRest<PrefString> = Record<never, never>>(
    name: string, def: string, rest?: R & PrefLeafRest<PrefString>,
  ): PrefBuiltLeaf<PrefString, R> {
    return leaf('string', name, def, rest);
  },

  color<const R extends PrefLeafRest<PrefColor> = Record<never, never>>(
    name: string, def: string, rest?: R & PrefLeafRest<PrefColor>,
  ): PrefBuiltLeaf<PrefColor, R> {
    return leaf('color', name, def, rest);
  },

  /** A fixed set of choices. An option given as its value alone is labeled with that value, its first letter raised. */
  enum<
    const T extends string,
    const Options extends Omit<PrefLeafRest<PrefEnumBase<T>>, 'options'> = Omit<PrefLeafRest<PrefEnumBase<T>>, 'options'>,
  >(
    name: string,
    def: NoInfer<T>,
    options: readonly (T | PrefEnumBase<T>['options'][number])[],
    rest?: Options & Omit<PrefLeafRest<PrefEnumBase<T>>, 'options'>,
  ): PrefBuiltLeaf<PrefEnumBase<T> & { default: T; clearable?: false }, Options> {
    const full = options.map((option) => (typeof option === 'string' ? { value: option, label: labeled(option) } : option));
    return leaf('enum', name, def, rest, { options: full });
  },

  /**
   * A choice among color ramps, each drawn as a swatch beside its name: an enum whose value is a key of `ramps`. A ramp
   * given as its colors alone blends in OKLCH. For labels of your own, give `pref.enum` options that carry a `ramp`.
   */
  ramp<
    const R extends Record<string, readonly string[] | ColorRamp>,
    const Options extends Omit<PrefLeafRest<PrefEnumBase<keyof R & string>>, 'options'> = Omit<PrefLeafRest<PrefEnumBase<keyof R & string>>, 'options'>,
  >(
    name: string,
    def: NoInfer<keyof R & string>,
    ramps: R,
    rest?: Options & Omit<PrefLeafRest<PrefEnumBase<keyof R & string>>, 'options'>,
  ): PrefBuiltLeaf<PrefEnumBase<keyof R & string> & { default: keyof R & string; clearable?: false }, Options> {
    const options = Object.entries(ramps).map(([value, ramp]) => ({
      value: value as keyof R & string,
      label: labeled(value),
      ramp: 'colors' in ramp ? ramp : { colors: ramp },
    }));
    return leaf('enum', name, def, { control: 'select', ...rest }, { options });
  },

  /** A button firing the registered action `action` (`id` or `id:variant`). Its name defaults to empty, which shows the action's own label. */
  action: (action: string, rest?: Partial<Omit<PrefAction, 'kind' | 'default' | 'action'>>): PrefAction =>
    leaf('action', rest?.name ?? '', undefined, rest, { action }),
  /** Every action registered in the action group `group`. */
  actions: (group: string, rest?: Partial<Omit<PrefActions, 'kind' | 'default' | 'group'>>): PrefActions =>
    leaf('actions', rest?.name ?? '', undefined, rest, { group }),
  label: (name: string, rest?: PrefLeafRest<PrefLabel>): PrefLabel => leaf('label', name, undefined, rest),
  separator: (): PrefSeparator => leaf('separator', '', undefined, undefined),
};
