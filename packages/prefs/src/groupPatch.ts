import {
  prefChildrenOf, prefObjectBase, prefObjectField, prefObjectWithField, prefSectionLeaves,
  type PrefLeaf, type PrefNestedFields, type PrefObject, type PrefValueOf,
} from '@weasel-js/prefs-schema';
import { getOwn, isPlainObject } from '@weasel-js/registry';

type Fields<C> = {
  [K in keyof C as C[K] extends { kind: string } ? K : never]: LeafPatch<C[K]>;
} & (
  ({ [K in keyof C]: C[K] extends { members: infer M } ? (fields: Fields<M>) => void : never }[keyof C]) extends
    (fields: infer M) => void ? M : never
);

type LeafPatch<L> = L extends { kind: 'object'; children: infer C }
  ? PrefNestedFields<Fields<C>> | Exclude<PrefValueOf<L>, object>
  : PrefValueOf<L>;

/** A partial schema group. Object leaves also accept patches, and other leaves take whole values. */
export type PrefGroupPatch<G> = G extends { children: infer C }
  ? { [K in keyof C as C[K] extends { kind: 'action' | 'actions' | 'alias' | 'label' | 'separator' } ? never : K]?:
      C[K] extends { kind: string } ? LeafPatch<C[K]> : PrefGroupPatch<C[K]> }
  : never;

const ABSENT = Symbol('absent group patch field');

function fieldIn(patch: Record<string, unknown>, path: string): unknown {
  let value: unknown = patch;
  for (const key of path.split('.')) {
    if (!isPlainObject(value) || !Object.hasOwn(value, key)) return ABSENT;
    value = getOwn(value, key);
  }
  return value;
}

/** Merge only the fields described by an object pref's schema. */
export function mergePrefPatch(leaf: PrefLeaf, held: unknown, patch: unknown): unknown {
  if (leaf.kind !== 'object' || !isPlainObject(patch)) return patch;
  const object = leaf as PrefObject;
  let next = prefObjectBase(object, held);
  for (const [path, child] of prefSectionLeaves(prefChildrenOf(object))) {
    const field = fieldIn(patch, path);
    if (field === ABSENT) continue;
    next = prefObjectWithField(object, next, path, mergePrefPatch(child, prefObjectField(next, path), field));
  }
  return next;
}
