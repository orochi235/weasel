import type { PrefAlias, PrefCondition, PrefGroup, PrefLeaf } from '@weasel-js/prefs';
import { describe, expect, it } from 'vitest';
import { f } from './builder';
import { resolveConfigSchema } from './resolve';
import { aliasTargetsOf, isRowActive, isRowEnabled, isRowVisible } from './visible';

const leaf = (kind: string, extra: object = {}): PrefLeaf =>
  ({ kind, name: kind, description: '', default: undefined, ...extra }) as unknown as PrefLeaf;
const alias = (of: string, showIf?: PrefCondition): PrefLeaf =>
  leaf('alias', { name: '', of, ...(showIf ? { showIf } : {}) });

/** One chain of aliases, `outer` → `a1` → … → `snap`, local or in the schema drawn over. */
interface Chain {
  external: boolean;
  /** Aliases between `outer` and `snap`. */
  between: number;
  /** The one of them, by index, that `{ path: 'flag' }` hides, if any. */
  hiddenAt: number | undefined;
  /** `snap`'s own `enableIf`. */
  gated: boolean;
}

function build({ external, between, hiddenAt, gated }: Chain) {
  const steps = Array.from({ length: between }, (_, i) => `a${i + 1}`);
  const chain: Record<string, PrefLeaf> = {};
  steps.forEach((key, i) => {
    chain[key] = alias(steps[i + 1] ?? 'snap', i === hiddenAt ? { path: 'flag' } : undefined);
  });
  const outer = alias(steps[0] ?? 'snap');
  const target: Record<string, PrefLeaf> = {
    flag: leaf('boolean', { default: false }),
    armed: leaf('boolean', { default: false }),
    snap: leaf('action', {
      run: () => {},
      activeIf: { path: 'armed' },
      ...(gated ? { enableIf: { path: 'armed' } } : {}),
    }),
    ...chain,
  };
  if (!external) {
    return resolveConfigSchema(f.prefs({ name: '', members: { ...target, outer } }), []);
  }
  const over: PrefGroup = { name: 'App', children: target };
  return resolveConfigSchema(f.prefs({ name: '', members: { outer } }, { over }), []);
}

const chains: Chain[] = [];
for (const external of [false, true])
  for (const between of [0, 1, 2])
    for (const hiddenAt of [undefined, ...Array.from({ length: between }, (_, i) => i)])
      for (const gated of [false, true]) chains.push({ external, between, hiddenAt, gated });

describe('an alias chain, local or external, read by status, activity and its row alike', () => {
  for (const chain of chains) {
    for (const flag of [false, true]) {
      for (const armed of [false, true]) {
        const name = `${chain.external ? 'external' : 'local'}, ${chain.between} between, hidden at ${chain.hiddenAt}, ${chain.gated ? 'gated' : 'open'}, flag ${flag}, armed ${armed}`;
        it(name, () => {
          const resolved = build(chain);
          const config = { flag, armed };
          const reachable = chain.hiddenAt === undefined || flag;
          const row = aliasTargetsOf(resolved, config).shown(
            resolved.group.children.outer as PrefAlias,
          );
          expect(row?.path).toBe(reachable ? 'snap' : undefined);
          expect(isRowVisible(resolved, 'outer', config)).toBe(reachable);
          expect(isRowActive(resolved, 'outer', config)).toBe(reachable && armed);
          if (reachable)
            expect(isRowEnabled(resolved, 'outer', config)).toBe(!chain.gated || armed);
          // The path the alias expands to answers as its own schema has it.
          expect(isRowEnabled(resolved, 'snap', config)).toBe(!chain.gated || armed);
          expect(isRowActive(resolved, 'snap', config)).toBe(armed);
        });
      }
    }
  }
});
