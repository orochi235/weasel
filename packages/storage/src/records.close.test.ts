import { describe, expect, it } from 'vitest';
import { createMemoryAdapter } from './memory';
import { createRecordCache } from './records';
import type { SyncStorageAdapter } from './types';

/** A memory adapter whose writes wait until `release`, logging each one as it starts. */
function slowWrites(backing: Map<string, unknown>) {
  const inner = createMemoryAdapter(backing);
  const started: string[] = [];
  const waiting: (() => void)[] = [];
  const storage: SyncStorageAdapter = {
    ...inner,
    set: async (key, value) => {
      started.push(key);
      await new Promise<void>((r) => waiting.push(r));
      await inner.set(key, value);
    },
  };
  const release = async (): Promise<void> => {
    while (waiting.length > 0) {
      for (const go of waiting.splice(0)) go();
      await new Promise((r) => setTimeout(r, 0));
    }
  };
  return { storage, started, release };
}

describe('closing a record cache', () => {
  it('sends a write made while it flushes before it resolves', async () => {
    const backing = new Map<string, unknown>();
    const { storage, release } = slowWrites(backing);
    const cache = createRecordCache({ storage, prefix: 'p:' });
    cache.set('a', 1);
    const closing = cache.close();
    cache.set('a', 2);
    await release();
    expect(await closing).toBe(true);
    expect(backing.get('p:a')).toBe(2);
    expect(await cache.close()).toBe(true);
  });

  it('waits for a flush made while it closes, and starts no write after it resolves', async () => {
    const backing = new Map<string, unknown>();
    const { storage, started, release } = slowWrites(backing);
    const cache = createRecordCache({ storage, prefix: 'p:' });
    cache.set('a', 1);
    const closing = cache.close();
    cache.set('b', 2);
    const flushing = cache.flush();
    let atClose: { started: number; b: unknown } | null = null;
    void closing.then(() => (atClose = { started: started.length, b: backing.get('p:b') }));
    await release();
    expect(await closing).toBe(true);
    expect(await flushing).toBe(true);
    await release();
    expect(atClose).toEqual({ started: started.length, b: 2 });
  });
});

describe('a closed record cache', () => {
  it('holds no write made after it closed, and its flush resolves false', async () => {
    const backing = new Map<string, unknown>();
    const cache = createRecordCache({ storage: createMemoryAdapter(backing), prefix: 'p:' });
    expect(await cache.close()).toBe(true);
    cache.set('a', 1);
    cache.delete('a');
    expect(cache.pending('a')).toBe(false);
    expect(cache.get('a')).toBeUndefined();
    expect(await cache.flush()).toBe(false);
    expect(await cache.close()).toBe(false);
    expect(backing.size).toBe(0);
  });
});
