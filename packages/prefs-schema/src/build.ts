// Short forms for writing a schema by hand. Each returns the plain data a
// literal would: nothing reads a schema differently for how it was written.

import type { ColorRamp } from '@weasel-js/paint';
import type { PrefAction, PrefActions } from './action';
import type { PrefGroup, PrefSection } from './groups';
import type { PrefLabel, PrefSeparator } from './label';
import type { PrefBoolean, PrefColor, PrefEnumBase, PrefLeaf, PrefNumberBase, PrefString } from './schema';

/** What a builder takes after the leaf's name and default: any of the leaf's other fields. */
export type PrefLeafRest<L> = Partial<Omit<L, 'kind' | 'name' | 'default'>>;

/** {@link PrefLeafRest} without the fields that change the type of what the leaf holds. */
export type PrefPlainRest<L> = Omit<PrefLeafRest<L>, 'auto' | 'encoding' | 'clearable'> & { auto?: never; encoding?: never; clearable?: never };

/** {@link PrefLeafRest} for a leaf that is never `clearable`, since a builder is given its default. */
export type PrefPinnedRest<L> = PrefLeafRest<L> & { clearable?: never };

/** A builder's leaf with the declared storage options preserved. */
export type PrefBuiltLeaf<L, R> =
  Omit<L, keyof R & ('auto' | 'encoding')> & Pick<R, keyof R & ('auto' | 'encoding')>;

/** A leaf of `rest`'s fields, but for its kind, name, default, and the fields of `own`: those are the builder's arguments,
 *  whatever a wider `rest` holds. Nor is it `clearable`, which would leave that default unread. */
const leaf = <L>(kind: PrefLeaf['kind'], name: string, def: unknown, rest: object | undefined, own: object = {}): L => {
  const { clearable: _clearable, ...kept } = (rest ?? {}) as { clearable?: unknown };
  return Object.assign({ kind, name, description: '', default: def }, kept, { kind, name, default: def }, own) as L;
};

/** The label of an enum option given as its value alone: the value with its first letter raised. */
const labeled = (value: string): string => {
  const first = value.codePointAt(0);
  if (first === undefined) return value;
  const letter = String.fromCodePoint(first);
  return letter.toUpperCase() + value.slice(letter.length);
};

// Each builder of a stored value is overloaded, so the options that change what its leaf holds (`auto`, `encoding`) are
// read from what is passed, never from a type argument alone. The overload reading them comes first: a callback in them
// takes its literal types from the first overload tried.

function number<const R extends PrefPinnedRest<PrefNumberBase>>(
  name: string, def: number, rest: R & PrefPinnedRest<PrefNumberBase>,
): PrefBuiltLeaf<PrefNumberBase & { default: number; clearable?: false }, R>;
function number(name: string, def: number, rest?: PrefPlainRest<PrefNumberBase>): PrefNumberBase & { default: number; clearable?: false };
function number(name: string, def: number, rest?: object): PrefNumberBase {
  return leaf('number', name, def, rest);
}

function boolean<const R extends PrefPinnedRest<PrefBoolean>>(
  name: string, def: boolean, rest: R & PrefPinnedRest<PrefBoolean>,
): PrefBuiltLeaf<PrefBoolean, R>;
function boolean(name: string, def: boolean, rest?: PrefPlainRest<PrefBoolean>): PrefBoolean;
function boolean(name: string, def: boolean, rest?: object): PrefBoolean {
  return leaf('boolean', name, def, rest);
}

function string<const R extends PrefPinnedRest<PrefString>>(
  name: string, def: string, rest: R & PrefPinnedRest<PrefString>,
): PrefBuiltLeaf<PrefString, R>;
function string(name: string, def: string, rest?: PrefPlainRest<PrefString>): PrefString;
function string(name: string, def: string, rest?: object): PrefString {
  return leaf('string', name, def, rest);
}

function color<const R extends PrefPinnedRest<PrefColor>>(
  name: string, def: string, rest: R & PrefPinnedRest<PrefColor>,
): PrefBuiltLeaf<PrefColor, R>;
function color(name: string, def: string, rest?: PrefPlainRest<PrefColor>): PrefColor;
function color(name: string, def: string, rest?: object): PrefColor {
  return leaf('color', name, def, rest);
}

type EnumFields<T extends string> = Omit<PrefEnumBase<T>, 'options'>;
type PinnedEnum<T extends string> = PrefEnumBase<T> & { default: T; clearable?: false };
type EnumChoices<T extends string> = readonly (T | PrefEnumBase<T>['options'][number])[];

function enumLeaf<const T extends string, const Options extends PrefPinnedRest<EnumFields<T>>>(
  name: string, def: NoInfer<T>, options: EnumChoices<T>, rest: Options & PrefPinnedRest<EnumFields<T>>,
): PrefBuiltLeaf<PinnedEnum<T>, Options>;
function enumLeaf<const T extends string>(
  name: string, def: NoInfer<T>, options: EnumChoices<T>, rest?: PrefPlainRest<EnumFields<T>>,
): PinnedEnum<T>;
function enumLeaf(name: string, def: string, options: EnumChoices<string>, rest?: object): PrefEnumBase {
  const full = options.map((option) => (typeof option === 'string' ? { value: option, label: labeled(option) } : option));
  return leaf('enum', name, def, rest, { options: full });
}

type Ramps = Record<string, readonly string[] | ColorRamp>;

function ramp<const R extends Ramps, const Options extends PrefPinnedRest<EnumFields<keyof R & string>>>(
  name: string, def: NoInfer<keyof R & string>, ramps: R, rest: Options & PrefPinnedRest<EnumFields<keyof R & string>>,
): PrefBuiltLeaf<PinnedEnum<keyof R & string>, Options>;
function ramp<const R extends Ramps>(
  name: string, def: NoInfer<keyof R & string>, ramps: R, rest?: PrefPlainRest<EnumFields<keyof R & string>>,
): PinnedEnum<keyof R & string>;
function ramp(name: string, def: string, ramps: Ramps, rest?: object): PrefEnumBase {
  const options = Object.entries(ramps).map(([value, held]) => ({
    value, label: labeled(value), ramp: 'stops' in held ? held : { stops: held, interpolate: 'oklch' as const },
  }));
  return leaf('enum', name, def, { control: 'select', ...rest }, { options });
}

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

  number,
  boolean,
  string,
  color,
  /** A fixed set of choices. An option given as its value alone is labeled with that value, its first letter raised. */
  enum: enumLeaf,
  /**
   * A choice among color ramps, each drawn as a swatch beside its name: an enum whose value is a key of `ramps`. A ramp
   * given as its colors alone blends in OKLCH. For labels of your own, give `pref.enum` options that carry a `ramp`.
   */
  ramp,

  /** A button firing the registered action `action` (`id` or `id:variant`). Its name defaults to empty, which shows the action's own label. */
  action: (action: string, rest?: Partial<Omit<PrefAction, 'kind' | 'default' | 'action'>>): PrefAction =>
    leaf('action', rest?.name ?? '', undefined, rest, { action }),
  /** Every action registered in the action group `group`. */
  actions: (group: string, rest?: Partial<Omit<PrefActions, 'kind' | 'default' | 'group'>>): PrefActions =>
    leaf('actions', rest?.name ?? '', undefined, rest, { group }),
  label: (name: string, rest?: PrefLeafRest<PrefLabel>): PrefLabel => leaf('label', name, undefined, rest),
  separator: (): PrefSeparator => leaf('separator', '', undefined, undefined),
};
