import { describe, expect, it } from 'vitest';
import type { StorageAdapter, StorageChange } from './types';

/** How the contract suite drives one adapter. */
export interface AdapterHarness {
  adapter: StorageAdapter;
  /** Whether a `Uint8Array` survives the round trip unchanged. */
  binary: boolean;
  /** Make a change the way another writer would, or omit when the adapter
   *  has no `subscribe`. */
  foreign?: {
    set(key: string, value: unknown): Promise<void> | void;
    delete(key: string): Promise<void> | void;
  };
  /** How long a change of theirs may take to be told of. Default 1000 ms. */
  waitMs?: number;
}

async function until(check: () => boolean, ms = 1000): Promise<void> {
  const end = Date.now() + ms;
  while (!check()) {
    if (Date.now() > end) throw new Error('timed out waiting for a change');
    await new Promise((r) => setTimeout(r, 5));
  }
}

const settle = (): Promise<void> => new Promise((r) => setTimeout(r, 50));

/** Every shipped adapter answers to these. `setup` runs once per test. */
export function describeAdapterContract(name: string, setup: () => AdapterHarness): void {
  describe(`${name} — the adapter contract`, () => {
    it('lists synchronously the same records it lists asynchronously, where it can', async () => {
      const { adapter } = setup();
      if (!adapter.listSync) return;
      await adapter.set('sync:a', 1);
      await adapter.set('sync:b', { x: 2 });
      await adapter.set('other', 3);
      const sorted = (rows: [string, unknown][]) => [...rows].sort(([a], [b]) => a.localeCompare(b));
      expect(sorted(adapter.listSync('sync:'))).toEqual(sorted(await adapter.list('sync:')));
      expect(sorted(adapter.listSync('sync:'))).toEqual([['sync:a', 1], ['sync:b', { x: 2 }]]);
    });

    it('lists synchronously as copies, where it can', async () => {
      const { adapter } = setup();
      if (!adapter.listSync) return;
      await adapter.set('copy:a', { n: 1 });
      const [[, first]] = adapter.listSync('copy:');
      (first as { n: number }).n = 99;
      expect(adapter.listSync('copy:')).toEqual([['copy:a', { n: 1 }]]);
    });

    it('reads back what it stored, as a copy', async () => {
      const { adapter } = setup();
      const value = { trial: 'a', nested: { n: 1, list: [1, 'two', null] } };
      await adapter.set('lk:x:one', value);
      value.nested.n = 99;
      expect(await adapter.get('lk:x:one')).toEqual({
        trial: 'a',
        nested: { n: 1, list: [1, 'two', null] },
      });
    });

    it('answers undefined for a key it never held', async () => {
      const { adapter } = setup();
      expect(await adapter.get('lk:x:absent')).toBeUndefined();
    });

    it('holds a record named for something an object inherits', async () => {
      const { adapter } = setup();
      expect(await adapter.get('constructor')).toBeUndefined();
      await adapter.set('__proto__', 1);
      await adapter.set('toString', 2);
      expect(await adapter.get('__proto__')).toBe(1);
      expect(await adapter.get('toString')).toBe(2);
      await adapter.delete('__proto__');
      expect(await adapter.get('__proto__')).toBeUndefined();
      expect(await adapter.list('toS')).toEqual([['toString', 2]]);
    });

    it('lists only the keys under a prefix', async () => {
      const { adapter } = setup();
      await adapter.set('lk:x:a', 1);
      await adapter.set('lk:x:b', 2);
      await adapter.set('lk:y:a', 3);
      const listed = await adapter.list('lk:x:');
      expect(new Map(listed)).toEqual(
        new Map<string, unknown>([
          ['lk:x:a', 1],
          ['lk:x:b', 2],
        ]),
      );
    });

    it('lists every key under a prefix, whatever follows it', async () => {
      const { adapter } = setup();
      for (const key of ['lk:x:\uffff', 'lk:x:\uffffz', 'lk:x:\uffff\uffff', 'lk:x;', 'lk:\uffffz', 'lk:\ufffe']) {
        await adapter.set(key, 1);
      }
      const keys = async (prefix: string) => (await adapter.list(prefix)).map(([key]) => key).sort();
      expect(await keys('lk:x:')).toEqual(['lk:x:\uffff', 'lk:x:\uffffz', 'lk:x:\uffff\uffff']);
      expect(await keys('lk:\uffff')).toEqual(['lk:\uffffz']);
    });

    it('deletes a key', async () => {
      const { adapter } = setup();
      await adapter.set('lk:x:gone', { a: 1 });
      await adapter.delete('lk:x:gone');
      expect(await adapter.get('lk:x:gone')).toBeUndefined();
      expect(await adapter.list('lk:x:')).toEqual([]);
    });

    it('deletes a key set to undefined', async () => {
      const { adapter } = setup();
      await adapter.set('lk:x:unset', { a: 1 });
      await adapter.set('lk:x:unset', undefined);
      expect(await adapter.get('lk:x:unset')).toBeUndefined();
      expect(await adapter.list('lk:x:')).toEqual([]);
    });

    it('lands writes in the order they were made, though none waits for the one before', async () => {
      const { adapter } = setup();
      const key = 'lk:x:order';
      await Promise.all([adapter.set(key, 1), adapter.set(key, 2), adapter.delete(key), adapter.set(key, 3)]);
      expect(await adapter.get(key)).toBe(3);
      await Promise.all([adapter.set(key, 4), adapter.delete(key)]);
      expect(await adapter.get(key)).toBeUndefined();
    });

    it('keeps binary values exactly when it says it can', async () => {
      const { adapter, binary } = setup();
      if (!binary) return;
      await adapter.set('lk:x:bytes', new Uint8Array([1, 2, 255]));
      const back = await adapter.get('lk:x:bytes');
      // Not `toBeInstanceOf`: under jsdom, structuredClone hands back Node's
      // Uint8Array, which is not the test realm's.
      expect(Object.prototype.toString.call(back)).toBe('[object Uint8Array]');
      expect([...(back as Uint8Array)]).toEqual([1, 2, 255]);
    });

    subscriptionCases(name, setup);
  });
}

/** The contract's cases for `subscribe`: reporting another writer's changes, and only theirs. */
function subscriptionCases(name: string, setup: () => AdapterHarness): void {
  it("reports another writer's changes under its prefix, and nothing else", async () => {
    const { adapter, foreign, waitMs } = setup();
    if (!foreign) {
      expect(adapter.subscribe).toBeUndefined();
      return;
    }
    if (!adapter.subscribe) throw new Error(`${name} has a foreign writer but no subscribe`);
    const heard: StorageChange[] = [];
    const off = adapter.subscribe('lk:x:', (changes) => heard.push(...changes));
    try {
      await adapter.set('lk:x:own', 'mine');
      await foreign.set('lk:y:elsewhere', 'not this prefix');
      await settle();
      expect(heard).toEqual([]);

      await foreign.set('lk:x:theirs', { from: 'peer' });
      await until(() => heard.length > 0, waitMs);
      expect(heard).toEqual([['lk:x:theirs', { from: 'peer' }]]);

      await foreign.delete('lk:x:theirs');
      await until(() => heard.length > 1, waitMs);
      expect(heard[1]).toEqual(['lk:x:theirs', undefined]);
    } finally {
      off();
    }
  });

  it('stops reporting once unsubscribed', async () => {
    const { adapter, foreign } = setup();
    if (!foreign || !adapter.subscribe) return;
    const heard: StorageChange[] = [];
    adapter.subscribe('lk:x:', (changes) => heard.push(...changes))();
    await foreign.set('lk:x:late', 1);
    await settle();
    expect(heard).toEqual([]);
  });

  it('drops a change still on its way when unsubscribed', async () => {
    const { adapter, foreign } = setup();
    if (!foreign || !adapter.subscribe) return;
    const heard: StorageChange[] = [];
    const off = adapter.subscribe('lk:x:', (changes) => heard.push(...changes));
    await settle();
    const writing = foreign.set('lk:x:racing', 1);
    const already = heard.length;
    off();
    await writing;
    await settle();
    expect(heard.length).toBe(already);
  });
}
