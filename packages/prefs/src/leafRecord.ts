import { isPrefScope, type PrefLeaf } from '@weasel-js/prefs-schema';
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
