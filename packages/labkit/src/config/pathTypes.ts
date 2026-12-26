// The types a dotted config path is checked and read through, from a config's type alone.

/** Whether a config value has children a path can descend into. Arrays,
 *  functions, and the built-ins a write replaces whole (`Date`, `Map`, `Set`,
 *  `RegExp`) are values, not branches. A union answers for each member. */
export type Branching<V> = V extends readonly unknown[]
  ? false
  : V extends (...args: never[]) => unknown
    ? false
    : V extends Date | ReadonlyMap<unknown, unknown> | ReadonlySet<unknown> | RegExp
      ? false
      : V extends object
        ? true
        : false;

/**
 * Every dotted path a config offers, a group's own path included, an
 * optional group's children and a numeric key's too. A config whose shape is
 * not known — `unknown`, or a bare record — gives `string`, which is what
 * keeps a generic instrument writable.
 */
export type ConfigPath<T> = unknown extends T
  ? string
  : T extends object
    ? {
        [K in keyof T]-?: K extends string | number
          ? true extends Branching<T[K]>
            ? `${K}` | `${K}.${ConfigPath<T[K]>}`
            : `${K}`
          : never;
      }[keyof T]
    : never;

/** The key of `T` a dotted path's segment `S` names, a numeric key and an index signature included:
 *  a segment names a key when it is one of the strings the key spells (`'0'` is a `${number}`), and
 *  a segment not yet narrowed to one (`string`) names every key it could be. */
export type ConfigKeyNamed<T, S extends string> = {
  [K in keyof T]-?: K extends string | number
    ? S extends `${K}`
      ? K
      : `${K}` extends S
        ? K
        : never
    : never;
}[keyof T];

/** {@link ValueAtPath} in each member of the union `T`, `never` where a member has no such path. */
export type ValueAtPathIn<T, P extends string> = T extends unknown
  ? P extends `${infer Head}.${infer Rest}`
    ? [ConfigKeyNamed<T, Head>] extends [never]
      ? never
      : unknown extends T[ConfigKeyNamed<T, Head>]
        ? unknown
        : ValueAtPathIn<NonNullable<T[ConfigKeyNamed<T, Head>]>, Rest>
    : [ConfigKeyNamed<T, P>] extends [never]
      ? never
      : T[ConfigKeyNamed<T, P>]
  : never;

/** The type at a dotted path, through an optional record and into each
 *  variant of a union that has it, or `unknown` where the path is not one the
 *  config's type spells out. */
export type ValueAtPath<T, P extends string> = unknown extends T
  ? unknown
  : [ValueAtPathIn<NonNullable<T>, P>] extends [never]
    ? unknown
    : ValueAtPathIn<NonNullable<T>, P>;
