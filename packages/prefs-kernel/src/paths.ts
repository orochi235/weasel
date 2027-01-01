import type { PrefHostKinds } from './index';

/** Every value's dotted path in a `PrefGroup` schema, where a group's key is a
 *  segment; an `object` leaf is one path, its fields are not, and an `action`,
 *  `actions`, `alias`, `label`, or `separator` leaf, holding no value, has none. A `PrefSection`
 *  has no such paths: each of its leaves is addressed by its own key. */
export type PrefPath<G, Prefix extends string = ''> =
  G extends { children: infer C }
    ? string extends keyof C
      ? Prefix extends '' ? string : `${Prefix}.${string}`
      : {
          [K in keyof C & PrefPathKey]: C[K] extends { kind: string }
            ? C[K] extends { kind: 'action' | 'actions' | 'alias' | 'label' | 'separator' } ? never : PrefPathJoined<Prefix, K>
            : C[K] extends { children: Record<string, unknown> }
              ? PrefPath<C[K], PrefPathJoined<Prefix, K>>
              : never;
        }[keyof C & PrefPathKey]
    : never;

/** A key a path can name: a numeric one (`{ 1: … }`) is the string `'1'` at run time. */
export type PrefPathKey = string | number;

/** `K` as a segment after `Prefix`. */
export type PrefPathJoined<Prefix extends string, K extends PrefPathKey> = Prefix extends '' ? `${K}` : `${Prefix}.${K}`;

/** The key of `C` the path segment `S` names: `S` itself, else the numeric key it spells. */
export type PrefKeyNamed<C, S extends string> = S extends keyof C
  ? S
  : { [K in keyof C]-?: K extends number ? (`${K}` extends S ? K : never) : never }[keyof C];

/** The leaf at `P`. `unknown` under a group whose keys are not literal, as a
 *  schema built at run time has them: nothing says which leaf is there, so
 *  its value reads as `unknown`. */
export type PrefAtPath<G, P extends string> =
  G extends { children: infer C }
    ? string extends keyof C
      ? unknown
    : P extends `${infer H}.${infer Rest}`
      ? [PrefKeyNamed<C, H>] extends [never]
        ? never
        : C[PrefKeyNamed<C, H>] extends { kind: string }
          ? never
          : PrefAtPath<C[PrefKeyNamed<C, H>], Rest>
      : [PrefKeyNamed<C, P>] extends [never]
        ? never
        : C[PrefKeyNamed<C, P>] extends { kind: string }
          ? C[PrefKeyNamed<C, P>]
          : never
    : never;

/** The fields an `object` leaf's `children` describe, sections folded in. Each is optional: an object may omit any.
 *  A dotted key names a field of a field, as object editing stores it: `'nib.angle'` is `{ nib?: { angle?: … } }`. */
export type PrefFieldsOf<C> = PrefNestedFields<PrefFlatFieldsOf<C>>;

/** Each field's value under its own key, dotted keys left whole. */
export type PrefFlatFieldsOf<C> = {
  [K in keyof C as C[K] extends { kind: string } ? K : never]: PrefValueOf<C[K]>;
} & (
  ({ [K in keyof C]: C[K] extends { members: infer M } ? (x: PrefFlatFieldsOf<M>) => void : never }[keyof C]) extends
    (x: infer I) => void ? I : never
);

/** `F`'s undotted keys as optional fields, and each dotted key's head holding the fields under it. */
export type PrefNestedFields<F> = {
  [K in keyof F as K extends `${string}.${string}` ? never : K]?: F[K];
} & {
  [H in PrefDottedHead<keyof F>]?: PrefNestedFields<{ [K in keyof F as K extends `${H}.${infer R}` ? R : never]: F[K] }>;
};

/** The first segment of each dotted key among `K`. */
export type PrefDottedHead<K> = K extends `${infer H}.${string}` ? H : never;

/** What a leaf holds: its kind's value type for a plain kind and for one declared in `PrefHostKinds`, or the type of
 *  its own `default` where its kind's is declared `unknown`. A list holds an array of what its
 *  `item` holds, a map a record of it, an object its fields (or a scalar its
 *  `fromScalar` takes), and a union one variant's fields
 *  under that variant's tag — where the schema keeps `tag` a literal
 *  (`tag: 'type' as const`); one widened to `string` is typed by its default.
 *  A boolean, enum, or number with an `encoding` holds what its `write` stores.
 *  Any leaf may also hold `undefined` where it reads that unset: a `clearable`
 *  one, one with an `encoding`, which holds nothing at its default, a number or enum that can default to `undefined`, or one opting into `auto` with no
 *  `auto.value`, which reads `undefined` while auto. */
export type PrefValueOf<L> = PrefHeldValueOf<L> | PrefUnsetValueOf<L>;

/** `undefined` where the leaf `L` can read that with nothing set, beyond its kind's own value type. */
export type PrefUnsetValueOf<L> =
  | (L extends { clearable: true } ? undefined : never)
  | (L extends { kind: 'boolean' | 'enum' | 'number'; encoding: object } ? undefined : never)
  | (L extends { auto: infer A extends object } ? (A extends { value: infer V } ? Extract<V, undefined> : undefined) : never)
  | (L extends { kind: 'enum' | 'number'; default: infer D } ? Extract<D, undefined> : never);

/** A union discriminator stored at the nested path `T`. */
export type PrefTagValue<T extends string, V> =
  T extends `${infer Head}.${infer Tail}` ? { [P in Head]: PrefTagValue<Tail, V> } : { [P in T]: V };

/** What the leaf `L` holds when set: {@link PrefValueOf} without what it reads unset. */
export type PrefHeldValueOf<L> =
  L extends { kind: 'boolean' | 'enum' | 'number'; encoding: { write: (...args: never) => infer W } } ? W
  : L extends { kind: 'number' } ? number
  : L extends { kind: 'boolean' } ? boolean
  : L extends { kind: 'string' | 'field' } ? string
  : L extends { kind: infer K extends keyof PrefHostKinds }
    ? PrefHostKinds[K] extends { default: infer D } ? (unknown extends D ? (L extends { default: infer O } ? O : D) : D) : unknown
  : L extends { kind: 'enum'; options: readonly { value: infer T }[] } ? T
  : L extends { kind: 'list'; item: infer I } ? PrefValueOf<I>[]
  : L extends { kind: 'map'; item: infer I } ? Record<string, PrefValueOf<I>>
  : L extends { kind: 'union'; tag: infer T extends string; variants: infer V; default: infer D }
    ? string extends keyof V | T
      ? D
      : { [K in keyof V & PrefPathKey]: PrefTagValue<T, `${K}`> & (V[K] extends { children: infer C } ? PrefFieldsOf<C> : unknown) }[keyof V & PrefPathKey]
  : L extends { kind: 'object'; children: infer C }
    ? PrefFieldsOf<C> | (L extends { fromScalar: (value: infer S) => unknown } ? S : never)
  : L extends { default: infer D } ? D
  : unknown;

/** What the leaf at `P` holds. */
export type PrefValueAt<G, P extends string> = PrefValueOf<PrefAtPath<G, P>>;

/** Every group's dotted path in a `PrefGroup` schema: the paths `PrefValuesOf` can be read at. */
export type PrefGroupPath<G, Prefix extends string = ''> =
  G extends { children: infer C }
    ? string extends keyof C
      ? Prefix extends '' ? string : `${Prefix}.${string}`
      : {
          [K in keyof C & PrefPathKey]: C[K] extends { kind: string }
            ? never
            : C[K] extends { children: Record<string, unknown> }
              ? PrefPathJoined<Prefix, K> | PrefGroupPath<C[K], PrefPathJoined<Prefix, K>>
              : never;
        }[keyof C & PrefPathKey]
    : never;

/** The group at `P`. */
export type PrefGroupAt<G, P extends string> =
  G extends { children: infer C }
    ? P extends `${infer H}.${infer Rest}`
      ? [PrefKeyNamed<C, H>] extends [never] ? never : PrefGroupAt<C[PrefKeyNamed<C, H>], Rest>
      : [PrefKeyNamed<C, P>] extends [never] ? never : C[PrefKeyNamed<C, P>] extends { kind: string } ? never : C[PrefKeyNamed<C, P>]
    : never;

/** What a group holds: an object keyed like its `children`, with each leaf's value
 *  at its key and each nested group's values under its own. A leaf that holds no
 *  value (an action, an alias, a label, a separator) gets no key. */
export type PrefValuesOf<G> = G extends { children: infer C }
  ? {
      -readonly [K in keyof C as C[K] extends { kind: 'action' | 'actions' | 'alias' | 'label' | 'separator' }
        ? never
        : C[K] extends { kind: string } | { children: unknown } ? K : never]: C[K] extends { kind: string }
        ? PrefValueOf<C[K]>
        : PrefValuesOf<C[K]>;
    }
  : never;
