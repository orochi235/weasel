/**
 * Property test of `claimAttribute`: random claims, sets, raises and releases of one attribute, against a list of the
 * owners standing. The element shows the last owner's value after every step, and once all have left, in whatever
 * order, it has what it had before the first.
 */
import * as fc from 'fast-check';
import type { Claim } from '@weasel-js/registry';
import { describe, expect, it } from 'vitest';
import { claimAttribute } from './claimAttribute';
import { runs, timeoutFor } from './pbt.fixture';

const RUNS = 200;
const NAME = 'data-mode';
const value = fc.constantFrom('', 'a', 'b', 'c');
const op = fc.record({ kind: fc.constantFrom('claim', 'claim', 'set', 'raise', 'release'), at: fc.nat(20), value });

describe('claimAttribute, against a model', () => {
  it('shows the last owner, and ends as it began for any order of claims and releases', async () => {
    await fc.assert(fc.property(
      fc.option(value, { nil: null }), fc.array(op, { maxLength: 30, size: 'max' }), fc.iterator(fc.nat(20), { minLength: Infinity }),
      (before, ops, order) => {
        const el = document.createElement('div');
        if (before !== null) el.setAttribute(NAME, before);
        const made: { claim: Claim<string>; value: string }[] = [];
        let live: typeof made = [];
        const leave = (owner: (typeof made)[number]): void => {
          owner.claim.release();
          live = live.filter((x) => x !== owner);
          expect(el.getAttribute(NAME)).toBe(live.length > 0 ? live.at(-1)!.value : before);
        };
        for (const o of ops) {
          if (o.kind === 'claim') {
            const owner = { claim: claimAttribute(el, NAME, o.value), value: o.value };
            made.push(owner);
            live = [...live, owner];
          } else if (made.length > 0) {
            const owner = made[o.at % made.length]!;
            if (o.kind === 'release') leave(owner);
            else if (o.kind === 'raise') {
              owner.claim.raise();
              if (live.includes(owner)) live = [...live.filter((x) => x !== owner), owner];
            } else {
              owner.claim.set(o.value);
              if (live.includes(owner)) owner.value = o.value;
            }
          }
          expect(el.getAttribute(NAME)).toBe(live.length > 0 ? live.at(-1)!.value : before);
        }
        for (const n of order) {
          if (live.length === 0) break;
          leave(live[n % live.length]!);
        }
      },
    ), runs(RUNS));
  }, timeoutFor(RUNS, 10));
});
