// How a leaf's value is stored: an infinity by name, and an option held empty as
// what a record can keep of it.

import { isPlainObject, setOwn } from '@weasel-js/registry';
import { prefChildrenOf, prefSectionLeaves, type PrefList, isPrefScope, PREF_ELSE, type PrefScope, type PrefMap, type PrefNumber, type PrefOverridesLookup, type PrefLeaf, type PrefObject, prefVariantOf, type PrefUnion, prefObjectField, prefObjectWithField } from '@weasel-js/prefs-schema';
import { PREF_NO_MEMBER } from '@weasel-js/prefs-schema/internal';
import { emptyMemberOf, escapeEmptyMember } from './leafRecord';
import { proposes } from './repairedOverrides';

/** JSON storage cannot keep an infinity; `repairPrefValue` reads these back. */
export const encodeInfinity = (leaf: PrefLeaf, value: unknown): unknown => {
  if (leaf.kind === 'number') {
    const encoded = (leaf as PrefNumber).encoding;
    if (value === Infinity || value === -Infinity) return encoded ? { $infinity: Math.sign(value) } : String(value);
    return encoded && isPlainObject(value) && Object.hasOwn(value, '$infinity') ? { $infinity: 0, value } : value;
  }
  // A list or map that declares no item (an app's validator reads it) holds entries nothing here describes.
  const { item } = leaf as Partial<PrefList | PrefMap>;
  if (leaf.kind === 'list' && Array.isArray(value)) return item ? value.map((entry) => encodeInfinity(item, entry)) : value;
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return value;
  const held = value as Record<string, unknown>;
  if (leaf.kind === 'map') {
    if (!item) return value;
    return Object.fromEntries(Object.entries(held).map(([key, entry]) => [key, encodeInfinity(item, entry)]));
  }
  const fields = leaf.kind === 'union' ? prefVariantOf(leaf as PrefUnion, held)?.[1] : leaf;
  if (fields?.kind !== 'object') return value;
  let out: Record<string, unknown> = held;
  for (const [key, field] of prefSectionLeaves(prefChildrenOf(fields as PrefObject))) {
    const at = prefObjectField(held, key);
    if (at === undefined) continue;
    const encoded = encodeInfinity(field, at);
    if (encoded !== at) out = prefObjectWithField(fields as PrefObject, out, key, encoded);
  }
  return out;
};

export const encodeValue = (leaf: PrefLeaf, value: unknown): unknown => escapeEmptyMember(leaf, encodeInfinity(leaf, value));

/** How `member`, one option's value, is stored: an infinity by name, and an option held empty as such. */
export const encodeMember = (leaf: PrefLeaf, member: unknown): unknown => (member === undefined ? emptyMemberOf(leaf) : encodeValue(leaf, member));

/** An option of the leaf's held empty, as stored; `PREF_NO_MEMBER` for a leaf that may not hold one. */
export const emptyOf = (leaf: PrefLeaf): unknown => {
  const member = emptyMemberOf(leaf);
  return member === undefined ? PREF_NO_MEMBER : member;
};

/** `held` with every member `gone` of left out, `undefined` unless told: an option written clear reads as one never written.
 *  `undefined` where nothing is left, unless a closed list would then answer with a value it proposes. */
export const dropCleared = (held: unknown, overrides?: PrefOverridesLookup, gone = (member: unknown): boolean => member === undefined): unknown => {
  if (!isPrefScope(held)) return gone(held) ? undefined : held;
  const $in: Record<string, unknown> = {};
  for (const [option, member] of Object.entries(held.$in)) {
    const kept = dropCleared(member, overrides, gone);
    if (kept !== undefined) setOwn($in, option, kept);
  }
  const rest = Object.hasOwn(held, PREF_ELSE) ? dropCleared(held[PREF_ELSE], overrides, gone) : undefined;
  if (Object.keys($in).length === 0 && rest === undefined && !proposes(overrides?.(held.$by))) return undefined;
  const out: PrefScope = { $by: held.$by, $in };
  return rest === undefined ? out : { ...out, [PREF_ELSE]: rest };
};
