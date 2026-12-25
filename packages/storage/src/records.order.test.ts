import { describe, expect, it } from 'vitest';
import { createMemoryAdapter } from './memory';
import { openRecords, type OwnedRecordCache, type RecordChange } from './records';

const tick = (): Promise<void> => new Promise((r) => setTimeout(r, 0));

/** A first listener that writes `to` over any record told `from`, and a second that mirrors what it is told. */
function normalizeThenMirror(cache: OwnedRecordCache, from: unknown, to: unknown): Map<string, unknown> {
  cache.subscribe((changes: RecordChange[]) => {
    for (const { name, value } of changes) if (Object.is(value, from)) cache.set(name, to);
  });
  const mirror = new Map<string, unknown>();
  cache.subscribe((changes: RecordChange[]) => {
    for (const { name, value } of changes) {
      if (value === undefined) mirror.delete(name);
      else mirror.set(name, value);
    }
  });
  return mirror;
}

describe('a listener that writes the record it is told of', () => {
  it('leaves the listeners after it on its value for a local set', async () => {
    const cache = await openRecords({ storage: createMemoryAdapter(), prefix: 'p:' });
    const mirror = normalizeThenMirror(cache, 1, 2);
    cache.set('a', 1);
    expect(cache.get('a')).toBe(2);
    expect(mirror.get('a')).toBe(2);
    await cache.close();
  });

  it('leaves the listeners after it on its value for a delete', async () => {
    const cache = await openRecords({ storage: createMemoryAdapter(new Map([['p:a', 5]])), prefix: 'p:' });
    const mirror = normalizeThenMirror(cache, undefined, 0);
    cache.delete('a');
    expect(cache.get('a')).toBe(0);
    expect(mirror.get('a')).toBe(0);
    await cache.close();
  });

  it('leaves the listeners after it on its value for a remote change', async () => {
    const backing = new Map<string, unknown>();
    const cache = await openRecords({ storage: createMemoryAdapter(backing), prefix: 'p:' });
    const mirror = normalizeThenMirror(cache, 1, 2);
    await createMemoryAdapter(backing).set('p:a', 1);
    await tick();
    expect(cache.get('a')).toBe(2);
    expect(mirror.get('a')).toBe(2);
    await cache.close();
  });

  it('leaves the listeners after it on its value for a read-back', async () => {
    const backing = new Map<string, unknown>();
    const cache = await openRecords({ storage: createMemoryAdapter(backing), prefix: 'p:' });
    cache.set('a', 0);
    expect(await cache.flush()).toBe(true);
    const mirror = normalizeThenMirror(cache, 1, 2);
    // Heard for a record this cache wrote moments ago, so it is read back rather than taken.
    await createMemoryAdapter(backing).set('p:a', 1);
    await tick();
    await tick();
    expect(cache.get('a')).toBe(2);
    expect(mirror.get('a')).toBe(2);
    await cache.close();
  });
});
