/**
 * Property test of how `f.prefs` lands a section's conditions on its leaves: the imported schema answers each row
 * and each field enabled or not as prefs judges the original `PrefSection` (`prefStatusAt`), over random nestings of
 * sections, each gated or not by a switch that sits anywhere in the schema, a leaf at the root, inside an object, or
 * inside a union's variant.
 */
import {
  type PrefCondition,
  type PrefLeaf,
  type PrefSection,
  prefJudge,
  prefReader,
  prefStatusAt,
} from '@weasel-js/prefs';
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { runs, tally, timeoutFor } from '../pbt.fixture';
import { f } from './builder';
import { resolveConfigSchema } from './resolve';
import { conditionedLeaf, isRowEnabled } from './visible';

const RUNS = 300;
const flag = (name: string): PrefLeaf =>
  ({ kind: 'boolean', name, description: '', default: false }) as PrefLeaf;
const LEAVES: Record<string, PrefLeaf> = {
  b0: flag('B0'),
  b1: flag('B1'),
  b2: flag('B2'),
  o0: {
    kind: 'object',
    name: 'O0',
    description: '',
    default: { on: false, x: false },
    children: { on: flag('On'), x: flag('X') },
  } as unknown as PrefLeaf,
  u0: {
    kind: 'union',
    name: 'U0',
    description: '',
    tag: 'kind',
    default: { kind: 'a', on: false, x: false },
    variants: {
      a: {
        kind: 'object',
        name: 'A',
        description: '',
        default: {},
        children: { on: flag('On'), x: flag('X') },
      },
      b: { kind: 'object', name: 'B', description: '', default: {}, children: { y: flag('Y') } },
    },
  } as unknown as PrefLeaf,
};
const SWITCHES = ['b0', 'b1', 'b2', 'o0.on', 'u0.on'];
/** Every section a leaf may sit in: the root `''`, and `'0'`, `'01'`, … nested two ways to three deep. */
const SLOTS = [
  '',
  '0',
  '1',
  '00',
  '01',
  '10',
  '11',
  '000',
  '001',
  '010',
  '011',
  '100',
  '101',
  '110',
  '111',
];

const gate = fc.option(
  fc.constantFrom(...SWITCHES).map((path): PrefCondition => ({ path, is: true })),
  { nil: undefined },
);
const scene = fc.record({
  gates: fc.array(gate, { minLength: SLOTS.length, maxLength: SLOTS.length }),
  placed: fc.array(fc.constantFrom(...SLOTS), { minLength: 5, maxLength: 5 }),
  values: fc.record({
    b0: fc.boolean(),
    b1: fc.boolean(),
    b2: fc.boolean(),
    o0: fc.record({ on: fc.boolean(), x: fc.boolean() }),
    u0: fc.oneof(
      fc.record({ kind: fc.constant('a'), on: fc.boolean(), x: fc.boolean() }),
      fc.record({ kind: fc.constant('b'), y: fc.boolean() }),
    ),
  }),
});

/** The section the leaves are placed in, each section gated by its slot's gate. */
function sectionOf(
  gates: readonly (PrefCondition | undefined)[],
  placed: readonly string[],
): PrefSection {
  const make = (slot: string): PrefSection => {
    const when = gates[SLOTS.indexOf(slot)];
    return {
      name: slot === '' ? '' : `S${slot}`,
      ...(when ? { enableIf: when } : {}),
      members: {},
    };
  };
  const root = make('');
  const keys = Object.keys(LEAVES);
  placed.forEach((slot, i) => {
    let at = root;
    for (let depth = 1; depth <= slot.length; depth += 1) {
      const id = slot.slice(0, depth);
      const members = at.members as Record<string, PrefLeaf | PrefSection>;
      members[`s${id}`] ??= make(id);
      at = members[`s${id}`] as PrefSection;
    }
    const key = keys[i] as string;
    (at.members as Record<string, PrefLeaf | PrefSection>)[key] = LEAVES[key] as PrefLeaf;
  });
  return root;
}

describe('f.prefs lands a section’s enableIf as prefs judges it', () => {
  it(
    'agrees with prefStatusAt on the original section for every row and field',
    async () => {
      const t = tally();
      await fc.assert(
        fc.property(scene, ({ gates, placed, values }) => {
          const section = sectionOf(gates, placed);
          const judge = prefJudge(section, prefReader(section, values));
          const want = (path: string): boolean => prefStatusAt(section, path, judge).enabled;
          const resolved = resolveConfigSchema(f.prefs(section), []);
          const config = values as Record<string, unknown>;
          for (const path of Object.keys(LEAVES)) {
            const row = isRowEnabled(resolved, path, config);
            expect(row, `row ${path}`).toBe(want(path));
            if (!want(path)) t.count('a disabled row');
          }
          const fieldsOf = (path: string, keys: readonly string[]) => {
            const leaf = resolved.group.children[path] as PrefLeaf;
            const { disabledAt } = conditionedLeaf(resolved, path, leaf, config);
            const row = isRowEnabled(resolved, path, config);
            for (const key of keys) {
              const at = `${path}.${key}`;
              expect(row && !disabledAt(at), `field ${at}`).toBe(want(at));
              if (row && !want(at)) t.count('a field disabled inside an enabled row');
            }
          };
          fieldsOf('o0', ['on', 'x']);
          fieldsOf('u0', values.u0.kind === 'a' ? ['on', 'x'] : ['y']);
        }),
        runs(RUNS),
      );
      t.atLeast('a disabled row', 20);
      t.atLeast('a field disabled inside an enabled row', 5);
    },
    timeoutFor(RUNS, 20),
  );
});
