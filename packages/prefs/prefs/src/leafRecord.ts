import { getOwn, isPlainObject } from '@weasel-js/registry';
import { isPrefScope, PREF_ELSE, prefOverrideOptions, prefValueAbsent, repairPrefValue, type PrefLeaf, type PrefValidator } from '@weasel-js/prefs-schema';
import { prefIsClearable, prefIsEncoded, prefOverridesLookup, prefStoredDefault, repairScope } from '@weasel-js/prefs-schema/internal';
import { prefCanAuto } from './autoReset';
import { holdersOf, knownSelectorsOf, type SelectorSource } from './selectors';
import { hasStoredMember } from './scopeReset';
import { isAutoRecord, isEmptyRecord, recordValue } from './stamp';

/** What a leaf's record says of it: nothing stored, auto, pinned empty, or pinned at `value`, unrepaired, a scope
 *  without the members no option reads. */
export type LeafRecord = { is: 'unset' | 'auto' | 'empty' } | { is: 'value'; value: unknown };

/** Whether a leaf may be pinned at no value: a clearable one, or one that holds none at its default. */
export const canPinEmpty = (leaf: PrefLeaf): boolean =>
  prefIsClearable(leaf) || prefStoredDefault(leaf) === undefined;

/** How an option held empty is stored where `null` is a value of the leaf's. */
export interface EmptyMember {
  $empty: true;
}

const EMPTY_MEMBER: EmptyMember = Object.freeze({ $empty: true });

export const isEmptyMark = (member: unknown): boolean =>
  isPlainObject(member) && member.$empty === true && Object.keys(member).length === 1;

/** Whether `member`, one option's value in a scope of the leaf's, holds the option empty. */
export const isEmptyMember = (leaf: PrefLeaf, member: unknown): boolean =>
  canPinEmpty(leaf) && (member === undefined || (nullIsEmpty(leaf) ? member === null : isEmptyMark(member)));

/** Whether `null` in a scope of the leaf's is no value: not to a paint, nor to an `encoding` that may write it. */
const nullIsEmpty = (leaf: PrefLeaf): boolean =>
  !prefIsEncoded(leaf) && (prefIsClearable(leaf) || leaf.default === undefined) && prefValueAbsent(leaf, null);

/** How an option held empty is stored, since JSON drops a member that is `undefined`: `null`, or a mark where that is a
 *  value. `undefined` for a leaf that may not hold one. */
export const emptyMemberOf = (leaf: PrefLeaf): null | EmptyMember | undefined =>
  !canPinEmpty(leaf) ? undefined : nullIsEmpty(leaf) ? null : EMPTY_MEMBER;

const isEscaped = (value: unknown): value is { $empty: false; value: unknown } =>
  isPlainObject(value) && value.$empty === false && Object.hasOwn(value, 'value') && Object.keys(value).length === 2;

export const escapeEmptyMember = (leaf: PrefLeaf, value: unknown): unknown =>
  (isEmptyMark(value) || isEscaped(value)) && emptyMemberOf(leaf) === EMPTY_MEMBER ? { $empty: false, value } : value;

export const unescapeEmptyMember = (leaf: PrefLeaf, value: unknown): unknown =>
  isEscaped(value) && emptyMemberOf(leaf) === EMPTY_MEMBER ? getOwn(value, 'value') : value;

/** A bare legacy marker is a value. Keep that meaning when a write turns it into a shared member. */
export const storedAsMember = (leaf: PrefLeaf, value: unknown): unknown =>
  isEmptyMark(value) ? escapeEmptyMember(leaf, value) : value;

/** What one option's stored value reads as: {@link repairPrefValue}, or nothing for an option held empty. */
export const repairMember = (leaf: PrefLeaf, member: unknown, validators?: Readonly<Record<string, PrefValidator>>): unknown =>
  isEmptyMember(leaf, member) ? undefined : repairPrefValue(leaf, unescapeEmptyMember(leaf, member), validators);

/** Declared values use the leaf's own value domain, even when they resemble a storage marker. */
export const repairDeclaredMember = (leaf: PrefLeaf, member: unknown, validators?: Readonly<Record<string, PrefValidator>>): unknown =>
  (member === undefined || member === null) && isEmptyMember(leaf, member) ? undefined : repairPrefValue(leaf, member, validators);

/** `scope` as the leaf reads it, its values as they are: `undefined` for one split by a selector `source` lacks, or by
 *  one twice, and without a member of an option or a group its selector lacks or its closed list leaves out. */
export function readableScope(source: SelectorSource, leaf: PrefLeaf, scope: unknown, followSaved = false): unknown {
  const overrides = prefOverridesLookup(leaf);
  const read = repairScope(scope, knownSelectorsOf(source), (path) => holdersOf(source, path), (member) => member, overrides);
  if (!followSaved) return read;
  const follow = (stored: unknown, value: unknown, root = false): unknown => {
    if (!isPrefScope(stored) || !isPrefScope(value)) return value;
    const entries: [string, unknown][] = [];
    for (const [option, member] of Object.entries(value.$in)) {
      const next = follow(getOwn(stored.$in, option), member);
      if (next !== undefined || member === undefined) entries.push([option, next]);
    }
    const shared = follow(stored[PREF_ELSE], value[PREF_ELSE]);
    const hasShared = Object.hasOwn(value, PREF_ELSE) && (shared !== undefined || value[PREF_ELSE] === undefined);
    if (entries.length === Object.keys(value.$in).length && hasShared === Object.hasOwn(value, PREF_ELSE)
      && Object.is(shared, value[PREF_ELSE]) && entries.every(([option, member]) => Object.is(member, getOwn(value.$in, option)))
      && (hasShared || entries.length > 0 || !hasStoredMember(stored))) return value;
    const list = overrides(value.$by);
    if (!root && !hasShared && entries.length === 0 && (!list || Array.isArray(list) || prefOverrideOptions(list).length === 0)) return undefined;
    const out = { $by: value.$by, $in: Object.fromEntries(entries) };
    return hasShared ? { ...out, [PREF_ELSE]: shared } : out;
  };
  return follow(scope, read, true);
}

/** What `record` says of the leaf it is stored for, `undefined` being no record. A mark the leaf cannot hold, auto on
 *  one that does not opt in or empty on one that must hold a value, is nothing stored, and so is a scope it cannot read. */
export function leafRecordOf(source: SelectorSource, leaf: PrefLeaf, record: unknown): LeafRecord {
  if (record === undefined) return { is: 'unset' };
  if (isAutoRecord(record)) return { is: prefCanAuto(leaf) ? 'auto' : 'unset' };
  if (isEmptyRecord(record)) return { is: canPinEmpty(leaf) ? 'empty' : 'unset' };
  const value = recordValue(record);
  if (!isPrefScope(value)) return { is: 'value', value };
  const read = readableScope(source, leaf, value, true);
  return read === undefined ? { is: 'unset' } : { is: 'value', value: read };
}
