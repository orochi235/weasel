import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryAdapter } from './memory';
import { edit, field, open, put } from './replay.fixture';

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
});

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

  it('makes one that changed nothing at first on what the read finds, telling no one till then', async () => {
    const { backing, cache } = await open({ a: { title: 'old', n: 1 } });
    const heard = vi.fn();
    cache.subscribe(heard);
    const untitled = (records: ReadonlyMap<string, unknown>): unknown => {
      const { title, ...rest } = (records.get('a') ?? {}) as Record<string, unknown>;
      return title === undefined ? records.get('a') : rest;
    };
    edit(cache, 'a', 'title', untitled);
    expect([heard.mock.calls.length, cache.has('a')]).toEqual([0, false]);
    await cache.read();
    await cache.close();
    expect([cache.get('a'), backing.get('p:a')]).toEqual([{ n: 1 }, { n: 1 }]);
  });

  it('writes nothing for one given the record held, once read', async () => {
    const { cache, storage } = await open({ a: { n: 1 } }, false);
    const [set, heard] = [vi.spyOn(storage, 'set'), vi.fn()];
    cache.subscribe(heard);
    cache.edit('a', cache.get('a'), { key: 'n', onto: (records) => records.get('a') });
    await cache.close();
    expect([set.mock.calls.length, heard.mock.calls.length]).toEqual([0, 0]);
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
});
