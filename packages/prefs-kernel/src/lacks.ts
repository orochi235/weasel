// What a built-in leaf cannot be read or drawn without. `PrefCustom` leaves
// `kind` open, so the types admit `{ kind: 'union' }` with no variants, and a
// schema declared as data skips them; what walks a leaf's fields asks here.

import { getOwn } from '@weasel-js/registry';
import { prefKnownKind, type PrefKnownKind } from './kinds';
import { isRecord } from './needs';
import type { PrefLeaf, PrefObject } from './schema';
import type { PrefUnion } from './union';

/**
 * The field a leaf of a built-in kind cannot do without and lacks, as one declared as data can: an enum's `options`,
 * an object's `children`, a union's `tag` or `variants`, an `actions` leaf's `group`, an alias's `of`, whatever a registered kind
 * `needs`. `undefined` for a whole leaf and for a kind nothing registered. Such a leaf's value reads as stored, it describes no fields, and it
 * draws as a placeholder naming the field.
 */
export function prefLeafLacks(leaf: PrefLeaf): string | undefined {
  const kind = prefKnownKind(leaf.kind);
  return kind && prefLackedField(leaf, kind);
}

/** {@link prefLeafLacks} for a leaf whose kind is already looked up. */
export function prefLackedField(leaf: PrefLeaf, { needs }: PrefKnownKind): string | undefined {
  return needs.find(([field, holds]) => !holds(getOwn(leaf as unknown as Record<string, unknown>, field)))?.[0];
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
