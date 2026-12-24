// What a built-in leaf cannot be read or drawn without. `PrefCustom` leaves
// `kind` open, so the types admit `{ kind: 'union' }` with no variants, and a
// schema declared as data skips them; what walks a leaf's fields asks here.

import { getOwn } from '@weasel-js/registry';
import { prefKindOf } from './kinds';
import type { PrefBase, PrefCoreKind, PrefCoreLeaf, PrefLeaf, PrefObject } from './schema';
import type { PrefUnion } from './union';

const isRecord = (held: unknown): boolean => typeof held === 'object' && held !== null && !Array.isArray(held);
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

const CHECKS = new Map<string, [field: string, holds: Holds][]>(
  Object.entries(NEEDS).map(([kind, needs]) => [kind, Object.entries(needs as Record<string, Holds>)]),
);

/** The {@link CHECKS} of a registered kind. */
const registeredChecks = (kind: string): [field: string, holds: Holds][] | undefined => {
  const needs = prefKindOf(kind)?.needs;
  return needs && Object.entries(needs);
};

/**
 * The field a leaf of a built-in kind cannot do without and lacks, as one declared as data can: an enum's `options`,
 * an object's `children`, a union's `tag` or `variants`, an `actions` leaf's `group`, an alias's `of`, whatever a registered kind
 * `needs`. `undefined` for a whole leaf and for a kind nothing registered. Such a leaf's value reads as stored, it describes no fields, and it
 * draws as a placeholder naming the field.
 */
export function prefLeafLacks(leaf: PrefLeaf): string | undefined {
  return (CHECKS.get(leaf.kind) ?? registeredChecks(leaf.kind))?.find(([field, holds]) => !holds(getOwn(leaf as unknown as Record<string, unknown>, field)))?.[0];
}

const NONE = Object.freeze({});

/** The fields and sections an `object` leaf or a union's variant declares: none for one that lacks `children`. */
export function prefChildrenOf(leaf: PrefObject): PrefObject['children'] {
  return isRecord(leaf.children) ? leaf.children : NONE;
}

/** The variants a `union` leaf declares: none for one that lacks them or its `tag`. */
export function prefVariantsOf(leaf: PrefUnion): PrefUnion['variants'] {
  return prefLeafLacks(leaf) === undefined ? leaf.variants : NONE;
}
