/**
 * fast-check helpers shared by modes' property tests: run counts, tally guards, and mode lists over a small pool
 * of ids and tags, ids named like `Object.prototype` members included. Test-only: nothing in the package imports it.
 */
import * as fc from 'fast-check';

import type { ModeDefinition } from './modeDefinition';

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
      if (globalThis.process?.env?.PBT_TALLY) console.warn(`tally ${what}: ${seen.get(what) ?? 0} (wants ${n})`);
      if ((seen.get(what) ?? 0) < n) throw new Error(`${what} ran ${seen.get(what) ?? 0} times, wanted ${n}: ${JSON.stringify([...seen])}`);
    },
  };
}

export const MODE_IDS = ['normal', 'path-edit', 'crop', '__proto__', 'constructor', ''] as const;
export const TAGS = ['view.navigate', 'path.create', 'path.edit', 'anchors.edit', 'fill.apply', 'app:custom.edit', 'toString.edit'] as const;
/** What a mode's `allows` draws from: the tags, and patterns with a wildcard on either side or both. */
export const PATTERNS = [...TAGS, 'path.*', '*.edit', '*.*', 'toString.*'] as const;
export const NODE_IDS = ['a', 'b', 'c', '__proto__'] as const;

export const tag = fc.constantFrom(...TAGS);
const pattern = fc.constantFrom(...PATTERNS);
export const tags = fc.array(tag, { maxLength: 3 });

/** Whether `mode` allows `tag`, written out from the definition: the oracle the properties check readers against. */
export function allowsTag(mode: ModeDefinition, tag: string): boolean {
  if (tag.endsWith('.navigate')) return true;
  const [noun, verb] = tag.split('.');
  const matches = (p: string) => { const [n, v] = p.split('.'); return (n === '*' || n === noun) && (v === '*' || v === verb); };
  return 'except' in mode.allows ? !mode.allows.except.some(matches) : mode.allows.some(matches);
}

/** One to four modes with distinct ids, each allowing a few tags or all but a few, some scoping. */
export const modes: fc.Arbitrary<ModeDefinition[]> = fc.uniqueArray(fc.constantFrom(...MODE_IDS), { minLength: 1, maxLength: 4 })
  .chain((ids) => fc.tuple(...ids.map((id) => fc.record({
    id: fc.constant(id),
    kind: fc.constantFrom<'soft' | 'strict'>('soft', 'strict'),
    allows: fc.oneof(fc.uniqueArray(pattern, { maxLength: 3 }), fc.record({ except: fc.uniqueArray(pattern, { maxLength: 3 }) })),
    scoping: fc.boolean(),
  }))));
