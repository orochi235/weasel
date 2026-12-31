/**
 * Property test of `createHolds`: random holds and releases (repeated ones included) over a few keys, against a list
 * of the holds standing. `begin` and its return alternate strictly per key, a key is held exactly between them, `keys()`
 * lists in order of first hold, and a repeated release changes nothing.
 */
import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { createHolds } from './holds';
import { runs, tally, timeoutFor } from '../pbt.fixture';

const RUNS = 300;
const KEYS = ['a', 'b', '__proto__'] as const;
const t = tally();

type Op = { kind: 'hold'; key: string } | { kind: 'release'; at: number };
const op: fc.Arbitrary<Op> = fc.oneof(
  fc.record({ kind: fc.constant('hold' as const), key: fc.constantFrom(...KEYS) }),
  fc.record({ kind: fc.constant('release' as const), at: fc.nat(30) }),
);

describe('createHolds, against a model', () => {
  it('begins and ends each key strictly in turn, held exactly between', async () => {
    await fc.assert(fc.property(fc.array(op, { maxLength: 40 }), (ops) => {
      const open = new Set<string>();
      const holds = createHolds<string>((key) => {
        expect(open.has(key)).toBe(false);
        open.add(key);
        return () => { expect(open.delete(key)).toBe(true); };
      });
      const taken: { key: string; live: boolean; release: () => void }[] = [];
      let order: string[] = [];
      for (const o of ops) {
        if (o.kind === 'hold') {
          if (!order.includes(o.key)) order.push(o.key);
          taken.push({ key: o.key, live: true, release: holds.hold(o.key) });
        } else if (taken.length > 0) {
          const hold = taken[o.at % taken.length]!;
          t.count(hold.live ? 'live release' : 'repeated release');
          hold.live = false;
          hold.release();
          order = order.filter((key) => taken.some((h) => h.live && h.key === key));
          if (!order.includes(hold.key)) t.count('last release');
        }
        expect([...holds.keys()]).toEqual(order);
        expect(holds.size).toBe(order.length);
        for (const key of KEYS) {
          expect(holds.has(key)).toBe(order.includes(key));
          expect(open.has(key)).toBe(order.includes(key));
        }
      }
    }), runs(RUNS));
    for (const what of ['live release', 'repeated release', 'last release']) t.atLeast(what, RUNS / 4);
  }, timeoutFor(RUNS, 2));
});
