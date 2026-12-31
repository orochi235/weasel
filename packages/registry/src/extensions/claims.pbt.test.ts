/**
 * Property test of `createClaims`: random claims, sets, raises and releases (through released claims too), against a
 * list of the owners standing. `current()` is the last, `set` never reorders, `raise` moves only its own owner, and each
 * call notifies at most once, exactly when the owners or their values changed.
 */
import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { createClaims, type Claim } from './claims';
import { runs, tally, timeoutFor } from '../pbt.fixture';

const RUNS = 300;
const t = tally();

interface Owner { claim: Claim<number>; value: number }
type Op = { kind: 'claim' | 'set' | 'raise' | 'release'; at: number; value: number };
const op: fc.Arbitrary<Op> = fc.record({
  kind: fc.constantFrom('claim', 'claim', 'set', 'raise', 'release'), at: fc.nat(30), value: fc.nat(3),
});

describe('createClaims, against a model', () => {
  it('shows the last owner, keeps every other in place, and notifies once for each change', async () => {
    await fc.assert(fc.property(fc.array(op, { maxLength: 40, size: 'max' }), (ops) => {
      const claims = createClaims<number>();
      let heard = 0;
      claims.subscribe(() => { heard++; });
      const made: Owner[] = [];
      let live: Owner[] = [];
      for (const o of ops) {
        const before = live.map((x) => x.value);
        const order = [...live];
        heard = 0;
        if (o.kind === 'claim') {
          const owner = { claim: claims.claim(o.value), value: o.value };
          made.push(owner);
          live = [...live, owner];
        } else if (made.length > 0) {
          const owner = made[o.at % made.length]!;
          const standing = live.includes(owner);
          if (!standing) t.count('through a released claim');
          if (o.kind === 'set') {
            owner.claim.set(o.value);
            if (standing) owner.value = o.value;
          } else if (o.kind === 'raise') {
            owner.claim.raise();
            if (standing && live.at(-1) !== owner) {
              t.count('raised from beneath');
              live = [...live.filter((x) => x !== owner), owner];
            }
          } else {
            owner.claim.release();
            live = live.filter((x) => x !== owner);
          }
        }
        const now = live.map((x) => x.value);
        expect(claims.all()).toEqual(now);
        expect(claims.current()).toBe(now.at(-1));
        const changed = live.length !== order.length || live.some((x, i) => x !== order[i]) || now.some((v, i) => v !== before[i]);
        expect(heard).toBe(changed ? 1 : 0);
      }
    }), runs(RUNS));
    for (const what of ['through a released claim', 'raised from beneath']) t.atLeast(what, RUNS / 4);
  }, timeoutFor(RUNS, 2));
});
