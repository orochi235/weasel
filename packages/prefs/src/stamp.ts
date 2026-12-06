import type { PrefLeaf } from '@weasel-js/prefs-schema';
import { upgradeScope } from '@weasel-js/prefs-schema/internal';

/**
 * How a pref is stored: its value, stamped with the schema version it was
 * written at. The stamp is what lets a record be migrated from its own
 * version, whatever the store's version record says by the time it is read.
 */
export interface StampedRecord {
  /** The schema version `value` is in the shape of. */
  $at: number;
  value: unknown;
}

const isVersion = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0;

export function stampRecord(value: unknown, at: number): StampedRecord {
  return { $at: at, value };
}

export function isStampedRecord(record: unknown): record is StampedRecord {
  if (record === null || typeof record !== 'object') return false;
  const keys = Object.keys(record);
  return keys.length === 2 && Object.hasOwn(record, 'value') && isVersion((record as StampedRecord).$at);
}

/**
 * How a leaf whose schema starts it pinned is stored once it is auto: a mark holding no value, stamped as a
 * value is. A leaf that starts auto is stored as nothing while it is.
 */
export interface AutoRecord {
  $at: number;
  $auto: true;
}

export function autoRecord(at: number): AutoRecord {
  return { $at: at, $auto: true };
}

export function isAutoRecord(record: unknown): record is AutoRecord {
  if (record === null || typeof record !== 'object') return false;
  return Object.keys(record).length === 2 && (record as AutoRecord).$auto === true && isVersion((record as AutoRecord).$at);
}

/**
 * How a clearable leaf pinned at no value is stored: a mark holding no value, stamped as a value is. No record
 * at all reads as the leaf's schema starts it, which may be a default or Auto.
 */
export interface EmptyRecord {
  $at: number;
  $empty: true;
}

export function emptyRecord(at: number): EmptyRecord {
  return { $at: at, $empty: true };
}

export function isEmptyRecord(record: unknown): record is EmptyRecord {
  if (record === null || typeof record !== 'object') return false;
  return Object.keys(record).length === 2 && (record as EmptyRecord).$empty === true && isVersion((record as EmptyRecord).$at);
}

/** Whether `leaf` may hold no value, and so be pinned empty. */
export const isClearable = (leaf: PrefLeaf): boolean => (leaf as { clearable?: boolean }).clearable === true;

/**
 * A stored record's value and the version it is in. One with no stamp was
 * written by a build from before records carried one, and is read as being
 * in `unstamped`, the version the store said it was at.
 */
export function readRecord(record: unknown, unstamped: number): { at: number; value: unknown; stamped: boolean } {
  return isStampedRecord(record)
    ? { at: record.$at, value: record.value, stamped: true }
    : { at: unstamped, value: record, stamped: false };
}

/** A stored record's value, whatever version it is in, with any split value
 *  stored in an older shape read in the current one, and nothing for an empty pin: the value every read and
 *  every write of a store starts from, so a write stores the current shape. */
export function recordValue(record: unknown): unknown {
  if (isEmptyRecord(record)) return undefined;
  return upgradeScope(isStampedRecord(record) ? record.value : record);
}
