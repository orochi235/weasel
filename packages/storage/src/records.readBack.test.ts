import { describe, expect, it } from 'vitest';
import { createMemoryAdapter } from './memory';
import { openRecords } from './records';
import type { SyncStorageAdapter } from './types';

describe('a read-back on its way when the cache writes the record', () => {
  it('does not take what it read over the newer write', async () => {
    const backing = new Map<string, unknown>();
    const inner = createMemoryAdapter(backing);
    const gets: (() => void)[] = [];
    const storage: SyncStorageAdapter = {
      ...inner,
      get: async (key) => {
        const held = backing.get(key);
        await new Promise<void>((r) => gets.push(r));
        return held;
      },
    };
    const cache = await openRecords({ storage, prefix: 'p:' });
    cache.set('x', 1);
    await cache.flush();
    await createMemoryAdapter(backing).set('p:x', 2);
    await new Promise((r) => setTimeout(r, 0));
    expect(gets).toHaveLength(1);
    cache.set('x', 3);
    expect(await cache.flush()).toBe(true);
    gets[0]!();
    await new Promise((r) => setTimeout(r, 0));
    expect(backing.get('p:x')).toBe(3);
    expect(cache.get('x')).toBe(3);
    await cache.close();
  });
});
