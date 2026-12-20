import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { type PrefGroup, resolveOrder } from '@weasel-js/prefs-schema';
import { orderPrefGroup } from './order';
import { runs, tally, timeoutFor } from '@weasel-js/prefs-schema/testing/pbt.fixture';

const name: fc.Arbitrary<string> = fc.constantFrom('a', 'b', 'c', 'd', 'e', '__proto__', 'constructor');

describe('prefs order, properties', () => {
  it('reorders a group without adding, dropping, or changing a child', async () => {
    const t = tally();
    const leaf = (key: string) => ({ kind: 'string', name: key, description: '', default: '' }) as const;
    const groupOf = (keys: readonly string[], inner: readonly string[]): PrefGroup => ({
      name: 'G',
      children: Object.fromEntries([...keys.map((k) => [k, leaf(k)] as const), ['sub', { name: 'S', children: Object.fromEntries(inner.map((k) => [k, leaf(k)])) }] as const]),
    });
    await fc.assert(
      fc.property(fc.uniqueArray(name, { maxLength: 5 }), fc.uniqueArray(name, { maxLength: 4 }), fc.array(name, { maxLength: 6 }), fc.array(name, { maxLength: 4 }), (keys, inner, top, sub) => {
        const group = groupOf(keys, inner);
        const out = orderPrefGroup(group, { '': [...top, 'sub'], sub });
        t.count(keys.includes('__proto__') || inner.includes('__proto__') ? '__proto__' : 'plain');
        expect(Object.keys(out.children).sort()).toEqual(Object.keys(group.children).sort());
        for (const k of Object.keys(group.children)) {
          if (k !== 'sub') expect(Object.hasOwn(out.children, k) && out.children[k]).toBe(group.children[k]);
        }
        const subOut = out.children.sub as PrefGroup;
        expect(Object.keys(subOut.children).sort()).toEqual([...inner].sort());
        expect(Object.keys(subOut.children)).toEqual(resolveOrder(inner, sub, 'schema'));
      }),
      runs(400),
    );
    t.atLeast('__proto__', 30);
  }, timeoutFor(400, 1));
});
