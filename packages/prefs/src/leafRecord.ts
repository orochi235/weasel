import type { PrefLeaf } from '@weasel-js/prefs-schema';
import { prefIsClearable } from '@weasel-js/prefs-schema/internal';
import type { RecordCache } from '@weasel-js/storage';
import { prefCanAuto } from './autoReset';
import { isAutoRecord, isEmptyRecord, recordValue } from './stamp';

/** What a leaf's record says of it: nothing stored, auto, pinned empty, or pinned at `value`, unrepaired. */
export type LeafRecord = { is: 'unset' | 'auto' | 'empty' } | { is: 'value'; value: unknown };

/** Whether a leaf may be pinned at no value: a clearable one, or one whose default is none. */
export const canPinEmpty = (leaf: PrefLeaf): boolean =>
  prefIsClearable(leaf) || (leaf as { default?: unknown }).default === undefined;

/** What `cache` holds for the leaf at `path`. A mark the leaf cannot hold, auto on one that does not opt in or empty
 *  on one that must hold a value, is nothing stored. */
export function leafRecordOf(cache: Pick<RecordCache, 'has' | 'get'>, path: string, leaf: PrefLeaf): LeafRecord {
  if (!cache.has(path)) return { is: 'unset' };
  const record = cache.get(path);
  if (isAutoRecord(record)) return { is: prefCanAuto(leaf) ? 'auto' : 'unset' };
  if (isEmptyRecord(record)) return { is: canPinEmpty(leaf) ? 'empty' : 'unset' };
  return { is: 'value', value: recordValue(record) };
}
