/**
 * What a file format's codec carries and what it drops, declared so neither can be forgotten. A writer's source is a
 * closed type, so its {@link Coverage} has a rule for every field or fails to typecheck. A reader's source is a bag of
 * names, so {@link bagOf} lets it read only the keys its {@link Vocabulary} declares, and reports every other one.
 */
import { getOwn, hasOwnKey } from '../values/getOwn';
import { createPart } from '../signals/part';
import type { Warnings } from '../signals/warnings';

/** What a codec does with one field of `T`, which holds a `V`. */
export type FieldRule<V, T> =
  /** Written, or written as near as the format comes, with a warning the codec gives itself. */
  | 'kept'
  /** Never written, or written through what it stands for: the codec warns of each loss itself, since telling one takes
   *  more than the field's own value. */
  | 'warned'
  /** Carries nothing in this format; the string says why. */
  | { readonly inert: string; readonly lost?: never; readonly unless?: never; readonly carries?: never }
  | {
    readonly inert?: never;
    /** The sentence reported. */
    readonly lost: string | ((value: V) => string);
    /** True where `value` says nothing, so nothing was lost: a default, an empty list. */
    readonly unless?: (value: V, item: T) => boolean;
    /** True where the codec does carry `value`, as a format with one outline of its own does that one. */
    readonly carries?: (value: V, item: T) => boolean;
  };

/** Every field of every member of `T`, a union read member by member rather than as the fields all members share. */
export type FieldOf<T> = T extends unknown ? keyof T : never;

/** What the members of `T` that hold field `K` give it, `undefined` left out. */
export type FieldValue<T, K extends PropertyKey> = T extends unknown ? K extends keyof T ? Exclude<T[K], undefined> : never : never;

/** A rule for every own enumerable field of `T`, and of every member where `T` is a union. A field `T` gains, or loses,
 *  fails to typecheck. */
export type Coverage<T extends object> = { readonly [K in FieldOf<T>]-?: FieldRule<FieldValue<T, K>, T> };

/** The members of `U` whose `kind` includes `K`, without their `kind`: those of a kind several members share, and a member
 *  whose `kind` is itself a union counting under each of its kinds. */
export type KindFields<U extends { kind: string }, K extends string> =
  U extends { kind: infer M } ? K extends M ? Omit<U, 'kind'> : never : never;

/** One table per kind of a union told apart by `kind`, whose own field needs no rule. A new kind fails to typecheck. */
export type CoverageByKind<U extends { kind: string }> = { readonly [K in U['kind']]: Coverage<KindFields<U, K>> };

/** What a family of formats shares: rules for some fields, none of them `'kept'`. Check one with `satisfies`, so a table
 *  that spreads it is still missing the fields it leaves out. */
export type SharedLosses<T extends object> = { readonly [K in FieldOf<T>]?: Exclude<FieldRule<FieldValue<T, K>, T>, 'kept'> };

/** A field an item sets that its format drops, and the sentence saying so. */
export interface Loss {
  readonly field: string | symbol;
  readonly lost: string;
}

interface LostRule {
  readonly field: string | symbol;
  readonly lost: string | ((value: unknown) => string);
  readonly excused: Excuse<[value: unknown, item: object]> | undefined;
}

/** A rule's `unless` or `carries`: true where the value it is given is no loss. */
export type Excuse<A extends readonly unknown[]> = (...at: A) => boolean;

/** Whether a `lost` rule reports nothing of a value, as either of its predicates says, or `undefined` where it has neither. */
export function excuseOf<A extends readonly unknown[]>({ unless, carries }: { readonly unless?: Excuse<A>; readonly carries?: Excuse<A> }): Excuse<A> | undefined {
  if (unless === undefined || carries === undefined) return unless ?? carries;
  return (...at) => unless(...at) || carries(...at);
}

/** The enumerable own keys of a coverage table, including symbols. */
export function coverageKeys(table: object): (string | symbol)[] {
  return Reflect.ownKeys(table).filter((field) => Object.prototype.propertyIsEnumerable.call(table, field));
}

/** A table's lost rules, indexed once for all items. */
const lostRulesOf = createPart((table: object): readonly LostRule[] =>
  coverageKeys(table).flatMap((field) => {
    const rule = getOwn(table as Record<PropertyKey, FieldRule<unknown, object>>, field);
    return typeof rule === 'object' && rule.lost !== undefined ? [{ field, lost: rule.lost, excused: excuseOf(rule) }] : [];
  }));

const NONE: readonly Loss[] = Object.freeze([]);

/** Every `lost` field `item` sets, less those its rule's `unless` or `carries` excuses. */
export function lossesOf<T extends object>(table: Coverage<T>, item: T): readonly Loss[] {
  const rules = lostRulesOf(table);
  let losses: Loss[] | undefined;
  for (let i = 0; i < rules.length; i++) {
    const { field, lost, excused } = rules[i]!;
    const value = getOwn(item as Record<PropertyKey, unknown>, field);
    if (value === undefined || (excused !== undefined && excused(value, item))) continue;
    (losses ??= []).push({ field, lost: typeof lost === 'string' ? lost : lost(value) });
  }
  return losses ?? NONE;
}

/** A function giving `report` the sentence for each `lost` field an item sets, as {@link lossesOf} finds them, for many items of
 *  one table: a sentence that is always the same is given once, and its field not looked at again. */
export function lossReporter<T extends object>(table: Coverage<T>, report: (lost: string) => void): (item: T) => void {
  let pending = lostRulesOf(table);
  const said = new Set<string>();
  return (item) => {
    for (const { field, lost, excused } of pending) {
      if (typeof lost === 'string' && said.has(lost)) continue;
      const value = getOwn(item as Record<PropertyKey, unknown>, field);
      if (value === undefined || (excused !== undefined && excused(value, item))) continue;
      if (typeof lost === 'string') {
        if (said.has(lost)) continue;
        said.add(lost);
        pending = pending.filter((rule) => rule.lost !== lost);
        report(lost);
      } else report(lost(value));
    }
  };
}

/** What a reader does with one key of a file. */
export type KeyRule =
  | 'read'
  /** Draws nothing and says nothing a reader needs; the string says why. */
  | { readonly inert: string; readonly lost?: never; readonly unless?: never; readonly carries?: never }
  | {
    readonly inert?: never;
    /** The sentence reported. */
    readonly lost: string;
    /** True where `value` says nothing, given what the file sets beside it: `get` answers any key, declared or not. */
    readonly unless?: (value: string, get: (key: string) => string | undefined) => boolean;
    /** True where the reader does read `value`, given the same. */
    readonly carries?: (value: string, get: (key: string) => string | undefined) => boolean;
  };

/** The keys a reader knows, as {@link vocabulary} makes them. */
export interface Vocabulary<R extends Readonly<Record<string, KeyRule>>> {
  readonly rules: R;
  /** The keys `rules` reads or calls inert, which {@link bagOf} passes over. */
  readonly silent: ReadonlySet<string>;
  /** Whether `value` sets nothing under any key, as an empty one does in DOT, so dropping it goes unreported. */
  readonly unset?: (value: string) => boolean;
  /** Whether a key `rules` does not name is another program's, so dropping it goes unreported. */
  readonly skip?: (key: string) => boolean;
}

/** A {@link Vocabulary} of `rules`, its keys kept as literals. */
export function vocabulary<const R extends Readonly<Record<string, KeyRule>>>(rules: R, opts: Pick<Vocabulary<R>, 'unset' | 'skip'> = {}): Vocabulary<R> {
  const silent = new Set(Object.entries(rules).filter(([, rule]) => rule === 'read' || rule.inert !== undefined).map(([key]) => key));
  return { rules, silent, ...opts };
}

/** The keys `R` declares `'read'`, a numeric one as the string a file spells it. */
export type ReadKey<R> = { [K in keyof R & (string | number)]: R[K] extends 'read' ? `${K}` : never }[keyof R & (string | number)];

/** A bag readable by the keys `K` alone. One of more keys serves where fewer are asked for. */
export interface KeyedBag<K extends string, V> {
  readonly get: (key: K) => V | undefined;
  readonly has: (key: K) => boolean;
}

/** A file's pairs, readable only by the keys `R` declares `'read'`. */
export type Bag<R, V> = KeyedBag<ReadKey<R>, V>;

export const UNKNOWN_VOCABULARY_KEY = Symbol('unknown vocabulary key');

/** The warning a vocabulary calls for at one key. */
export function vocabularyWarning<V>(
  { rules, silent, unset, skip }: Vocabulary<Readonly<Record<string, KeyRule>>>,
  key: string,
  held: V,
  pairs: ReadonlyMap<string, V>,
  text: (value: V) => string,
): string | typeof UNKNOWN_VOCABULARY_KEY | undefined {
  if (silent.has(key)) return undefined;
  const value = text(held);
  if (unset?.(value) === true) return undefined;
  const rule = getOwn(rules, key);
  if (rule === undefined) return skip?.(key) === true ? undefined : UNKNOWN_VOCABULARY_KEY;
  if (typeof rule === 'object' && rule.lost !== undefined) {
    const get = (neighbor: string) => pairs.has(neighbor) ? text(pairs.get(neighbor) as V) : undefined;
    if (rule.unless?.(value, get) !== true && rule.carries?.(value, get) !== true) return rule.lost;
  }
  return undefined;
}

/**
 * `pairs` as a bag a reader can read only by its declared keys. Reports to `warnings` each `lost` key set, and lists
 * after `unknown` each key `vocabulary` does not name. `text` is a value as its rules read it. A map is read in place.
 */
export function bagOf<R extends Readonly<Record<string, KeyRule>>, V>(
  vocabulary: Vocabulary<R>, pairs: Iterable<readonly [string, V]>, text: (value: V) => string, warnings: Warnings, unknown: string,
): Bag<R, V> {
  const map = pairs instanceof Map ? (pairs as Map<string, V>) : new Map(pairs);
  for (const [key, held] of map) {
    const warning = vocabularyWarning(vocabulary, key, held, map, text);
    if (warning === UNKNOWN_VOCABULARY_KEY) warnings.list(unknown, key);
    else if (warning !== undefined) warnings.add(warning);
  }
  return map;
}

/** Whether `vocabulary` declares `key` `'read'`. */
export function readsKey<R extends Readonly<Record<string, KeyRule>>>({ rules }: Vocabulary<R>, key: string): key is ReadKey<R> {
  return hasOwnKey(rules, key) && getOwn(rules, key) === 'read';
}
