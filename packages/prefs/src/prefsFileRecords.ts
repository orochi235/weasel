// What a settings file's keys are as records. A person types plain values, so
// a value with no stamp is at the version the file gives.

import { VERSION_RECORD } from '@weasel-js/prefs-schema';
import { isAutoRecord, isEmptyRecord, isStampedRecord, stampRecord } from './stamp';

const isVersionKey = (key: string): boolean => key.endsWith(VERSION_RECORD);
const isVersion = (value: unknown): value is number => typeof value === 'number' && Number.isInteger(value) && value >= 0;
/** Whether `value` says itself what version it is at. */
const saysVersion = (value: unknown): boolean => isStampedRecord(value) || isAutoRecord(value) || isEmptyRecord(value);

/** The version of a key's record where it says none: that given under the longest prefix of the key which gives one.
 *  `undefined` where the file gives none, or one that is no version. */
function versionsIn(values: ReadonlyMap<string, unknown>): (key: string) => number | undefined {
  const given = [...values].filter(([key]) => isVersionKey(key))
    .map(([key, version]) => ({ prefix: key.slice(0, -VERSION_RECORD.length), version: isVersion(version) ? version : undefined }))
    .sort((a, b) => b.prefix.length - a.prefix.length);
  return (key) => given.find(({ prefix }) => key.startsWith(prefix))?.version;
}

/** The records in a file that holds `values`: each stamped, but where the file gives no version for it. */
export function recordsIn(values: ReadonlyMap<string, unknown>): Map<string, unknown> {
  const versionOf = versionsIn(values);
  return new Map([...values].map(([key, value]) => {
    const version = isVersionKey(key) || saysVersion(value) ? undefined : versionOf(key);
    return [key, version === undefined ? value : stampRecord(value, version)];
  }));
}

/** The values to change in a file that holds `values`, for it to hold the records `writes`, `undefined` deleting one: each
 *  plain where the file's version says what its stamp did. Every other record still reads as it does, so where `writes`
 *  changes the version, those that went by it are stamped, and those stamped with the new one go by it. */
export function valuesToWrite(values: ReadonlyMap<string, unknown>, writes: ReadonlyMap<string, unknown>): Map<string, unknown> {
  const before = versionsIn(values);
  const after = versionsIn(new Map([...new Map([...values, ...writes])].filter(([, value]) => value !== undefined)));
  const plain = (key: string, record: unknown): unknown =>
    (!isVersionKey(key) && isStampedRecord(record) && record.$at === after(key) && !saysVersion(record.value) ? record.value : record);
  const out = new Map([...writes].map(([key, record]) => [key, plain(key, record)]));
  for (const [key, value] of values) {
    const was = before(key);
    if (writes.has(key) || isVersionKey(key) || was === after(key)) continue;
    out.set(key, was === undefined || saysVersion(value) ? plain(key, value) : stampRecord(value, was));
  }
  return out;
}
