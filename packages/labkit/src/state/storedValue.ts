import { getOwn, isPlainObject } from '@weasel-js/registry';
import type { RecordCache } from '@weasel-js/storage';

const UNDEFINED_KEY = '@labkit/undefined';
const ESCAPED_KEY = '@labkit/escaped';

function onlyKey(value: unknown, key: string): value is Record<string, unknown> {
  return isPlainObject(value) && Object.hasOwn(value, key) && Object.keys(value).length === 1;
}

function encoded(value: unknown): unknown {
  if (value === undefined) return { [UNDEFINED_KEY]: true };
  if (
    isPlainObject(value) &&
    (Object.hasOwn(value, UNDEFINED_KEY) || Object.hasOwn(value, ESCAPED_KEY)) &&
    Object.keys(value).length === 1
  )
    return { [ESCAPED_KEY]: value };
  return value;
}

export function readStoredValue<T>(records: RecordCache, record: string): T | undefined {
  const stored = records.get(record);
  if (onlyKey(stored, ESCAPED_KEY)) return getOwn(stored, ESCAPED_KEY) as T;
  if (onlyKey(stored, UNDEFINED_KEY) && getOwn(stored, UNDEFINED_KEY) === true) return undefined;
  return stored as T | undefined;
}

export function writeStoredValue(records: RecordCache, record: string, value: unknown): void {
  records.set(record, encoded(value));
}
