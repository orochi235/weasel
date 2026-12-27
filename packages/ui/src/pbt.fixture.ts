/**
 * fast-check helpers shared by ui's property tests: run counts and tally guards. Test-only: nothing in the
 * package imports it.
 */
import * as fc from 'fast-check';
import type { PrefGroup, PrefLeaf } from '@weasel-js/prefs';

/** `{ numRuns: n }`, or the count in `WEASEL_PBT_RUNS` when it is a whole number above `n`: a deep run on the fleet
 *  raises every property's at once, from a fresh seed. A lower count is ignored, since each property's coverage floors were set for its own. */
export function runs(n: number): { numRuns: number; seed?: number } {
  const deep = Number(globalThis.process?.env?.WEASEL_PBT_RUNS);
  return Number.isSafeInteger(deep) && deep > n ? { numRuns: deep, seed: (Math.random() * 2 ** 32) | 0 } : { numRuns: n };
}

/** A test timeout for a property costing about `msPerRun` a run, at the count {@link runs} settles on. */
export function timeoutFor(n: number, msPerRun: number): number {
  return Math.max(5_000, runs(n).numRuns * msPerRun);
}

/** How often each path ran, so a property that exercised nothing fails rather than passes. */
export function tally(): { count(what: string): void; atLeast(what: string, n: number): void } {
  const seen = new Map<string, number>();
  return {
    count(what) { seen.set(what, (seen.get(what) ?? 0) + 1); },
    atLeast(what, n) {
      if ((seen.get(what) ?? 0) < n) throw new Error(`${what} ran ${seen.get(what) ?? 0} times, wanted ${n}: ${JSON.stringify([...seen])}`);
    },
  };
}

/** A finite double, with the ends and small integers drawn often. */
export const finite = fc.oneof(
  fc.double({ noNaN: true, noDefaultInfinity: true }),
  fc.double({ min: -1000, max: 1000, noNaN: true }),
  fc.integer({ min: -20, max: 20 }),
);

/** An 8-bit channel. */
export const byte = fc.integer({ min: 0, max: 255 });

/** A lowercase `#rrggbb`. */
export const hex6 = fc.tuple(byte, byte, byte).map(([r, g, b]) =>
  `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`);

/** Keys that include `Object.prototype`'s names. */
export const key = fc.oneof(
  fc.constantFrom('a', 'b', 'c', 'd', 'e', '__proto__', 'constructor', 'toString'),
  fc.string({ maxLength: 3 }),
);

/** A double spread evenly over `min..max`, ends included; `fc.double` crowds toward zero. */
export const uniform = (min: number, max: number): fc.Arbitrary<number> =>
  fc.integer({ min: 0, max: 1 << 20 }).map((k) => (k === 1 << 20 ? max : min + ((max - min) * k) / (1 << 20)));

/** A key a dotted path can name: no `.` and not empty. */
export const segment = key.filter((k) => k !== '' && !k.includes('.'));

/** A prefs group of boolean leaves and nested groups, up to a few levels, keyed by {@link segment}s and named from
 *  `names`, each key set as an own key. */
export function prefGroup(names: fc.Arbitrary<string> = fc.constantFrom('Grid', 'Snap', 'Size', 'Color')): fc.Arbitrary<PrefGroup> {
  const leaf = names.map((name): PrefLeaf => ({ kind: 'boolean', name, default: false }) as PrefLeaf);
  return fc.letrec<{ g: PrefGroup }>((tie) => ({
    g: fc.tuple(names, fc.uniqueArray(fc.tuple(segment, fc.oneof({ depthSize: 'small' }, leaf, tie('g') as fc.Arbitrary<PrefGroup | PrefLeaf>)), { selector: (e) => e[0], maxLength: 4 }))
      .map(([name, entries]) => {
        const children: Record<string, PrefGroup | PrefLeaf> = {};
        for (const [k, v] of entries) Object.defineProperty(children, k, { value: v, enumerable: true, writable: true, configurable: true });
        return { name, children } as PrefGroup;
      }),
  })).g;
}
