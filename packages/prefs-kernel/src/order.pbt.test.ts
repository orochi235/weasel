import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { resolveOrder } from './order';
import { runs, tally, timeoutFor } from './testing/pbt.fixture';

const name: fc.Arbitrary<string> = fc.constantFrom('a', 'b', 'c', 'd', 'e', '__proto__', 'constructor');

describe('resolveOrder, properties', () => {
  it('resolves to every item once, the stored keys in their stored order and the rest in their own', async () => {
    const t = tally();
    await fc.assert(
      fc.property(fc.array(name, { maxLength: 6 }), fc.option(fc.array(name, { maxLength: 8 }), { nil: undefined }), fc.constantFrom<'schema' | 'end'>('schema', 'end'), (keys, stored, missing) => {
        const items = keys.map((key, i) => ({ key, i }));
        const out = resolveOrder(items, stored, missing, (it) => it.key);
        t.count(stored?.some((k) => keys.includes(k)) ? 'stored' : 'none');
        if (new Set(keys).size < keys.length) t.count('shared');
        const kept = [...new Set(stored)].flatMap((k) => items.filter((it) => it.key === k));
        const rest = items.filter((it) => !kept.includes(it));
        expect(out).toHaveLength(items.length);
        expect(out.filter((it) => kept.includes(it))).toEqual(kept);
        expect(out.filter((it) => rest.includes(it))).toEqual(rest);
        for (const key of new Set(kept.map((it) => it.key))) {
          const start = out.findIndex((it) => it.key === key);
          const count = kept.filter((it) => it.key === key).length;
          expect(out.slice(start, start + count).every((it) => it.key === key)).toBe(true);
        }
        if (missing === 'end') expect(out).toEqual([...kept, ...rest]);
        expect(new Set(out)).toEqual(new Set(items));
        if (!stored?.length) expect(out).toEqual(items);
        expect(resolveOrder(keys, stored, missing)).toEqual(out.map((it) => it.key));
      }),
      runs(500),
    );
    t.atLeast('stored', 50);
    t.atLeast('shared', 50);
  }, timeoutFor(500, 1));
});
