import * as fc from 'fast-check';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { RecordEdit } from './localWrites';
import { createMemoryAdapter } from './memory';
import { runs, tally, timeoutFor } from './pbt.fixture';
import { openRecords, type OwnedRecordCache } from './records';

type Fields = Record<string, unknown>;
type Records = ReadonlyMap<string, unknown>;

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
});

/** A cache over `stored`, its first read failed when `unread`. */
async function open(stored: Fields, unread = true) {
  const backing = new Map(Object.entries(stored).map(([name, value]) => [`p:${name}`, value]));
  const storage = createMemoryAdapter(backing);
  const list = vi.spyOn(storage, 'list');
  if (unread) list.mockRejectedValueOnce(new Error('blocked'));
  const cache = await openRecords({ storage, prefix: 'p:', retryMs: false });
  expect(cache.writable).toBe(!unread);
  return { backing, cache, storage, list };
}

/** The errors thrown on their own, caught before the test runner takes them for its own. */
function reported(): unknown[] {
  const thrown: unknown[] = [];
  const queue = globalThis.queueMicrotask;
  vi.spyOn(globalThis, 'queueMicrotask').mockImplementation((task) =>
    queue(() => {
      try {
        task();
      } catch (error) {
        thrown.push(error);
      }
    }),
  );
  return thrown;
}

/** Edit `name` as a store does: make the record from what the cache holds, and again from what a late read finds. */
function edit(cache: OwnedRecordCache, name: string, key: string, onto: RecordEdit['onto']): void {
  cache.edit(name, onto(new Map(cache.entries())), { key, onto });
}

const field = (records: Records, name: string, key: string): unknown => (records.get(name) as Fields | undefined)?.[key];
const put = (name: string, key: string, value: (records: Records) => unknown): RecordEdit['onto'] =>
  (records) => ({ ...(records.get(name) as Fields | undefined), [key]: value(records) });

describe('writes made before the first read lands, made again on what it finds', () => {
  it('keeps the order of edits across records', async () => {
    const { backing, cache } = await open({ a: { title: 'old' }, b: { n: 1 } });
    edit(cache, 'a', 'title', put('a', 'title', () => 'first'));
    edit(cache, 'b', 'title', put('b', 'title', (records) => field(records, 'a', 'title')));
    edit(cache, 'a', 'title', put('a', 'title', () => 'second'));
    await cache.read();
    await cache.close();
    expect(backing.get('p:a')).toEqual({ title: 'second' });
    expect(backing.get('p:b')).toEqual({ n: 1, title: 'first' });
  });

  it('shows an edit the whole-record writes made before it', async () => {
    const { backing, cache } = await open({ style: { color: 'red' }, doc: { n: 1 } });
    cache.set('style', { color: 'blue' });
    edit(cache, 'doc', 'color', put('doc', 'color', (records) => field(records, 'style', 'color')));
    await cache.read();
    await cache.close();
    expect(backing.get('p:doc')).toEqual({ n: 1, color: 'blue' });
    expect(backing.get('p:style')).toEqual({ color: 'blue' });
  });

  it('shows an edit no record deleted before it, here or by another writer during the read', async () => {
    const { backing, cache, storage, list } = await open({ a: { v: 1 }, b: { v: 1 }, c: { v: 1 } });
    list.mockImplementationOnce(async (prefix) => {
      const listed = storage.listSync(prefix);
      await createMemoryAdapter(backing).delete('p:b');
      await Promise.resolve();
      return listed;
    });
    cache.delete('a');
    edit(cache, 'c', 'names', put('c', 'names', (records) => [...records.keys()].sort()));
    await cache.read();
    expect(cache.get('c')).toEqual({ v: 1, names: ['c'] });
    await cache.close();
  });

  it('skips an edit that throws, reporting it, and keeps the rest of the record', async () => {
    const thrown = reported();
    const { backing, cache } = await open({ a: { v: 1 }, b: { v: 1 } });
    const boom = new Error('not a shape this edit knows');
    cache.edit('a', { x: 5 }, { key: 'x', onto: () => { throw boom; } });
    edit(cache, 'a', 'y', put('a', 'y', () => 6));
    cache.edit('b', { x: 5 }, { key: 'x', onto: () => { throw boom; } });
    expect(await cache.read()).toBe(true);
    await cache.whenRead();
    expect(cache.get('a')).toEqual({ v: 1, y: 6 });
    expect(cache.get('b')).toEqual({ v: 1 });
    await createMemoryAdapter(backing).set('p:c', 3);
    await Promise.resolve();
    expect(cache.get('c')).toBe(3);
    expect(await cache.close()).toBe(true);
    expect(Object.fromEntries(backing)).toEqual({ 'p:a': { v: 1, y: 6 }, 'p:b': { v: 1 }, 'p:c': 3 });
    expect(thrown).toEqual([boom, boom]);
  });

  it('ends as the same writes made after the read would', async () => {
    const name = fc.constantFrom('a', 'b', 'c');
    const key = fc.constantFrom('x', 'y');
    const step = fc.oneof(
      fc.record({ kind: fc.constant('set' as const), name, value: fc.nat(9) }),
      fc.record({ kind: fc.constant('delete' as const), name }),
      fc.record({ kind: fc.constant('count' as const), name, key }),
      fc.record({ kind: fc.constant('put' as const), name, key, value: fc.nat(9) }),
      // An edit of its own field would read what an edit with the same key made, which the last one replaces.
      fc.record({ kind: fc.constant('copy' as const), name, key, from: name }).filter((s) => s.from !== s.name),
    );
    const stored = fc.dictionary(name, fc.dictionary(key, fc.nat(9)), { noNullPrototype: true });
    const t = tally();
    await fc.assert(fc.asyncProperty(stored, fc.array(step, { maxLength: 12 }), async (before, steps) => {
      const ends = [];
      for (const unread of [true, false]) {
        const { backing, cache } = await open(before, unread);
        for (const s of steps) {
          t.count(s.kind);
          if (s.kind === 'set') cache.set(s.name, { x: s.value });
          else if (s.kind === 'delete') cache.delete(s.name);
          else if (s.kind === 'put') edit(cache, s.name, s.key, put(s.name, s.key, () => s.value));
          else if (s.kind === 'count') edit(cache, s.name, s.key, put(s.name, s.key, (records) => records.size - Number(records.has(s.name))));
          else edit(cache, s.name, s.key, put(s.name, s.key, (records) => field(records, s.from, s.key) ?? 'none'));
        }
        await cache.read();
        const held = new Map(cache.entries());
        expect(await cache.close()).toBe(true);
        expect(new Map([...held].map(([k, v]) => [`p:${k}`, v]))).toEqual(backing);
        ends.push(held);
      }
      expect(ends[0]).toEqual(ends[1]);
    }), runs(200));
    for (const kind of ['set', 'delete', 'put', 'copy', 'count']) t.atLeast(kind, 100);
  }, timeoutFor(200, 5));
});
