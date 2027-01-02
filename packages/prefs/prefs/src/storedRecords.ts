// What a store's records hold, as they are.

import { getOwn } from '@weasel-js/registry';
import { LOCKS_RECORD, VERSION_RECORD } from '@weasel-js/prefs-schema';
import { setOwnPrefValue } from '@weasel-js/prefs-schema/internal';
import type { StoreCache } from './layers';
import { isAutoRecord, isEmptyRecord, recordValue } from './stamp';

/** Every record of `cache` but the version's and the locks', as a nested tree of unrepaired values. */
export function storedRecords(cache: StoreCache): Record<string, unknown> {
  const tree: Record<string, unknown> = {};
  const branches = new Set<object>([tree]);
  for (const [name, record] of cache.entries()) {
    if (name === VERSION_RECORD || name === LOCKS_RECORD || isAutoRecord(record) || isEmptyRecord(record)) continue;
    const value = recordValue(record);
    const parts = name.split('.');
    let cursor = tree;
    for (const part of parts.slice(0, -1)) {
      const next = getOwn(cursor, part);
      // A record's own value is never descended into: one named `a` and
      // another `a.b` cannot both show, and the branch wins.
      if (typeof next === 'object' && next !== null && branches.has(next)) {
        cursor = next as Record<string, unknown>;
      } else {
        const branch: Record<string, unknown> = {};
        branches.add(branch);
        setOwnPrefValue(cursor, part, branch);
        cursor = branch;
      }
    }
    const last = parts[parts.length - 1]!;
    if (!branches.has(getOwn(cursor, last) as object)) setOwnPrefValue(cursor, last, value);
  }
  for (const branch of branches) Object.freeze(branch);
  return tree;
}
