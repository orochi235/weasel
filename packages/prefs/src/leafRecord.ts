import { isPlainObject } from '@weasel-js/registry';
import { isPrefScope, prefValueAbsent, repairPrefValue, type PrefLeaf, type PrefValidator } from '@weasel-js/prefs-schema';
import { prefIsClearable, prefOverridesLookup, repairScope } from '@weasel-js/prefs-schema/internal';
import { prefCanAuto } from './autoReset';
import { knownSelectorsOf, optionsOf, type SelectorSource } from './selectors';
import { isAutoRecord, isEmptyRecord, recordValue } from './stamp';

/** What a leaf's record says of it: nothing stored, auto, pinned empty, or pinned at `value`, unrepaired, a scope
 *  without the members no option reads. */
export type LeafRecord = { is: 'unset' | 'auto' | 'empty' } | { is: 'value'; value: unknown };

/** Whether a leaf may be pinned at no value: a clearable one, or one whose default is none. */
export const canPinEmpty = (leaf: PrefLeaf): boolean =>
  prefIsClearable(leaf) || (leaf as { default?: unknown }).default === undefined;

/** How an option held empty is stored where `null` is a value of the leaf's, as no paint is. */
export interface EmptyMember {
  $empty: true;
}

const EMPTY_MEMBER: EmptyMember = Object.freeze({ $empty: true });

const isEmptyMark = (member: unknown): boolean =>
  isPlainObject(member) && member.$empty === true && Object.keys(member).length === 1;

/** Whether `member`, one option's value in a scope of the leaf's, holds the option empty. */
export const isEmptyMember = (leaf: PrefLeaf, member: unknown): boolean =>
  canPinEmpty(leaf) && (prefValueAbsent(leaf, member) || isEmptyMark(member));

/** How an option held empty is stored, since JSON drops a member that is `undefined`: `null`, or a mark where that is a
 *  value. `undefined` for a leaf that may not hold one. */
export const emptyMemberOf = (leaf: PrefLeaf): null | EmptyMember | undefined =>
  !canPinEmpty(leaf) ? undefined : prefValueAbsent(leaf, null) ? null : EMPTY_MEMBER;

/** What one option's stored value reads as: {@link repairPrefValue}, or nothing for an option held empty. */
export const repairMember = (leaf: PrefLeaf, member: unknown, validators?: Readonly<Record<string, PrefValidator>>): unknown =>
  isEmptyMember(leaf, member) ? undefined : repairPrefValue(leaf, member, validators);

/** `scope` as the leaf reads it, its values as they are: `undefined` for one split by a selector `source` lacks, or by
 *  one twice, and without a member of an option its selector lacks or its closed list leaves out. */
export const readableScope = (source: SelectorSource, leaf: PrefLeaf, scope: unknown): unknown =>
  repairScope(scope, knownSelectorsOf(source), (path) => optionsOf(source, path), (member) => member, prefOverridesLookup(leaf));

/** What `record` says of the leaf it is stored for, `undefined` being no record. A mark the leaf cannot hold, auto on
 *  one that does not opt in or empty on one that must hold a value, is nothing stored, and so is a scope it cannot read. */
export function leafRecordOf(source: SelectorSource, leaf: PrefLeaf, record: unknown): LeafRecord {
  if (record === undefined) return { is: 'unset' };
  if (isAutoRecord(record)) return { is: prefCanAuto(leaf) ? 'auto' : 'unset' };
  if (isEmptyRecord(record)) return { is: canPinEmpty(leaf) ? 'empty' : 'unset' };
  const value = recordValue(record);
  if (!isPrefScope(value)) return { is: 'value', value };
  const read = readableScope(source, leaf, value);
  return read === undefined ? { is: 'unset' } : { is: 'value', value: read };
}
