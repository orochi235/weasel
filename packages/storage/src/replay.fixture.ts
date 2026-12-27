/** A cache whose first read failed, and edits to part of a record as a store makes them. Test-only. */
import { expect, vi } from 'vitest';
import type { RecordEdit } from './localWrites';
import { createMemoryAdapter } from './memory';
import { openRecords, type OwnedRecordCache } from './records';

type Fields = Record<string, unknown>;
type Records = ReadonlyMap<string, unknown>;

/** A cache over `stored`, its first read failed when `unread`. */
export async function open(stored: Fields, unread = true) {
  const backing = new Map(Object.entries(stored).map(([name, value]) => [`p:${name}`, value]));
  const storage = createMemoryAdapter(backing);
  const list = vi.spyOn(storage, 'list');
  if (unread) list.mockRejectedValueOnce(new Error('blocked'));
  const cache = await openRecords({ storage, prefix: 'p:', retryMs: false });
  expect(cache.writable).toBe(!unread);
  return { backing, cache, storage, list };
}

/** Edit `name` as a store does: make the record from what the cache holds, and again from what a late read finds. */
export function edit(cache: OwnedRecordCache, name: string, key: string, onto: RecordEdit['onto']): void {
  cache.edit(name, onto(new Map(cache.entries())), { key, onto });
}

export const field = (records: Records, name: string, key: string): unknown => (records.get(name) as Fields | undefined)?.[key];
export const put = (name: string, key: string, value: (records: Records) => unknown): RecordEdit['onto'] =>
  (records) => ({ ...(records.get(name) as Fields | undefined), [key]: value(records) });
