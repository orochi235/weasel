// What a leaf of each plain kind cannot be read or drawn without.

import type { PrefBase, PrefCoreKind, PrefCoreLeaf } from './schema';

/** One field a kind's leaf needs, and what tells it is there. */
export type PrefKindNeed = readonly [field: string, holds: (held: unknown) => boolean];

/** Whether `held` is an object with fields. */
export const isRecord = (held: unknown): boolean => typeof held === 'object' && held !== null && !Array.isArray(held);
const isString = (held: unknown): boolean => typeof held === 'string';
type Holds = (held: unknown) => boolean;

type LeafOf<K extends PrefCoreKind> = Extract<PrefCoreLeaf, { kind: K }>;
type OptionalIn<L> = L extends unknown ? { [F in keyof L]-?: object extends Pick<L, F> ? F : never }[keyof L] : never;
/** The fields the interface of a kind requires beyond what every leaf does. */
type Needed<L> = Exclude<keyof L, keyof PrefBase<string, unknown> | OptionalIn<L>>;

/** Every field each kind's interface requires, and what tells it is there. An app's own renderer may draw a list or a
 *  map that declares no `item`, so theirs is never lacking. */
const NEEDS: { [K in PrefCoreKind]: { [F in Needed<LeafOf<K>>]: Holds } } = {
  number: {},
  boolean: {},
  string: {},
  enum: { options: Array.isArray },
  object: { children: isRecord },
  list: { item: () => true },
  map: { item: () => true },
  union: { tag: isString, variants: isRecord },
  field: {},
  action: {},
  actions: { group: isString },
  alias: { of: isString },
  label: {},
  separator: {},
};

/** Each plain kind's needs, listed. */
export const PLAIN_NEEDS: readonly (readonly [kind: string, needs: readonly PrefKindNeed[]])[] =
  Object.entries(NEEDS).map(([kind, needs]) => [kind, Object.entries(needs as Record<string, Holds>)]);
