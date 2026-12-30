// Short forms for writing a schema by hand. Each returns the plain data a
// literal would: nothing reads a schema differently for how it was written.

import type { PrefAction, PrefActions } from './action';
import type { PrefGroup, PrefSection } from './groups';
import type { PrefLabel, PrefSeparator } from './label';
import type { PrefBoolean, PrefEnumBase, PrefLeaf, PrefNumberBase, PrefString } from './schema';

/** What a builder takes after the leaf's name and default: any of the leaf's other fields. */
export type PrefLeafRest<L> = Partial<Omit<L, 'kind' | 'name' | 'default'>>;

/** {@link PrefLeafRest} without the fields that change the type of what the leaf holds. */
export type PrefPlainRest<L> = Omit<PrefLeafRest<L>, 'auto' | 'encoding' | 'clearable'> & { auto?: never; encoding?: never; clearable?: never };

/** {@link PrefLeafRest} for a leaf that is never `clearable`, since a builder is given its default. */
export type PrefPinnedRest<L> = PrefLeafRest<L> & { clearable?: never };

/** The storage option `K` as the options `R` declare it: held, or absent where `R` makes it optional. */
export type PrefStorageOption<R, K extends 'auto' | 'encoding'> =
  K extends keyof R
    ? undefined extends R[K]
      ? { [P in K]?: never } | { [P in K]-?: Exclude<R[K], undefined> }
      : Pick<R, K>
    : object;

/** A builder's leaf with the declared storage options preserved, including each possibility for an optional option. */
export type PrefBuiltLeaf<L, R> = R extends object
  ? Omit<L, keyof R & ('auto' | 'encoding')> & PrefStorageOption<R, 'auto'> & PrefStorageOption<R, 'encoding'>
  : L;

/** A leaf of `rest`'s fields, but for its kind, name, default, and the fields of `own`: those are the builder's arguments,
 *  whatever a wider `rest` holds. Nor is it `clearable`, which would leave that default unread. */
export const builtLeaf = <L>(kind: PrefLeaf['kind'], name: string, def: unknown, rest: object | undefined, own: object = {}): L => {
  const { clearable: _clearable, description, ...kept } = (rest ?? {}) as { clearable?: unknown; description?: string };
  return Object.assign({ kind, name, description: description ?? '', default: def }, kept, { kind, name, default: def }, own) as L;
};

/** The label of an enum option given as its value alone: the value with its first letter raised. */
export const labeled = (value: string): string => {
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
  return builtLeaf('number', name, def, rest);
}

function boolean<const R extends PrefPinnedRest<PrefBoolean>>(
  name: string, def: boolean, rest: R & PrefPinnedRest<PrefBoolean>,
): PrefBuiltLeaf<PrefBoolean, R>;
function boolean(name: string, def: boolean, rest?: PrefPlainRest<PrefBoolean>): PrefBoolean;
function boolean(name: string, def: boolean, rest?: object): PrefBoolean {
  return builtLeaf('boolean', name, def, rest);
}

function string<const R extends PrefPinnedRest<PrefString>>(
  name: string, def: string, rest: R & PrefPinnedRest<PrefString>,
): PrefBuiltLeaf<PrefString, R>;
function string(name: string, def: string, rest?: PrefPlainRest<PrefString>): PrefString;
function string(name: string, def: string, rest?: object): PrefString {
  return builtLeaf('string', name, def, rest);
}

/** An enum leaf's fields but its options, which its builder takes apart. */
export type EnumFields<T extends string> = Omit<PrefEnumBase<T>, 'options'>;
/** An enum leaf that always holds one of its options, stored as it is: {@link PrefBuiltLeaf} adds the `encoding` given. */
export type PinnedEnum<T extends string> = Omit<PrefEnumBase<T>, 'encoding'> & { default: T; clearable?: false };
type EnumChoices<T extends string> = readonly (T | PrefEnumBase<T>['options'][number])[];

function enumLeaf<const T extends string, const Options extends PrefPinnedRest<EnumFields<T>>>(
  name: string, def: NoInfer<T>, options: EnumChoices<T>, rest: Options & PrefPinnedRest<EnumFields<T>>,
): PrefBuiltLeaf<PinnedEnum<T>, Options>;
function enumLeaf<const T extends string>(
  name: string, def: NoInfer<T>, options: EnumChoices<T>, rest?: PrefPlainRest<EnumFields<T>>,
): PinnedEnum<T>;
function enumLeaf(name: string, def: string, options: EnumChoices<string>, rest?: object): PrefEnumBase {
  const full = options.map((option) => (typeof option === 'string' ? { value: option, label: labeled(option) } : option));
  return builtLeaf('enum', name, def, rest, { options: full });
}

/** What a group or section builder takes after its name and entries: the branch's other fields. */
export type PrefBranchOptions<B> = Omit<B, 'name' | 'kind' | 'members' | 'children'> & { kind?: never; members?: never; children?: never };

function branchOptions<B extends { kind?: never; members?: never; children?: never }>(options: B | undefined) {
  if (options === undefined) return undefined;
  const { kind: _kind, members: _members, children: _children, ...rest } = options;
  return rest;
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
    options?: PrefBranchOptions<PrefGroup>,
  ): Omit<PrefGroup, 'children'> & { children: C } {
    return { ...branchOptions(options), name, children };
  },

  /** A section: a heading over `members`, whose key adds nothing to their paths. */
  section<const M extends Record<string, PrefLeaf | PrefSection>>(
    name: string,
    members: M,
    options?: PrefBranchOptions<PrefSection>,
  ): Omit<PrefSection, 'members'> & { members: M } {
    return { ...branchOptions(options), name, members };
  },

  number,
  boolean,
  string,
  /** A fixed set of choices. An option given as its value alone is labeled with that value, its first letter raised. */
  enum: enumLeaf,

  /** A button firing the registered action `action` (`id` or `id:variant`). Its name defaults to empty, which shows the action's own label. */
  action: (action: string, options?: Partial<Omit<PrefAction, 'kind' | 'default' | 'action' | 'run'>> & { run?: never }): PrefAction => {
    const { run: _run, ...rest } = options ?? {};
    return builtLeaf('action', rest.name ?? '', undefined, rest, { action });
  },
  /** Every action registered in the action group `group`. */
  actions: (group: string, rest?: Partial<Omit<PrefActions, 'kind' | 'default' | 'group'>>): PrefActions =>
    builtLeaf('actions', rest?.name ?? '', undefined, rest, { group }),
  label: (name: string, rest?: PrefLeafRest<PrefLabel>): PrefLabel => builtLeaf('label', name, undefined, rest),
  separator: (): PrefSeparator => builtLeaf('separator', '', undefined, undefined),
};
