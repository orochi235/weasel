/** Property test of the writes a failed first read holds: made again on what a later read finds, they end as the same
 *  writes made after that read would. */
import * as fc from 'fast-check';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { runs, tally, timeoutFor } from './pbt.fixture';
import { edit, field, open, put } from './replay.fixture';

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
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
