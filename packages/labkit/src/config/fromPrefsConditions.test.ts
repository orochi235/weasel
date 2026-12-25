/**
 * Cases `fromPrefsConditions.pbt.test.ts` found, pinned so they run without `WEASEL_PBT`: a chain of switches, each
 * sitting in the next one's section, lands on its rows as prefs judges the original section.
 */
import {
  type PrefCondition,
  type PrefLeaf,
  type PrefSection,
  prefJudge,
  prefReader,
  prefStatusAt,
} from '@weasel-js/prefs';
import { describe, expect, it } from 'vitest';
import { f } from './builder';
import { resolveConfigSchema } from './resolve';
import { isRowEnabled } from './visible';

const flag = (name: string): PrefLeaf =>
  ({ kind: 'boolean', name, description: '', default: false }) as PrefLeaf;
const U0 = {
  kind: 'union',
  name: 'U0',
  description: '',
  tag: 'kind',
  default: { kind: 'a', on: false },
  variants: {
    a: { kind: 'object', name: 'A', description: '', default: {}, children: { on: flag('On') } },
    b: { kind: 'object', name: 'B', description: '', default: {}, children: { y: flag('Y') } },
  },
} as unknown as PrefLeaf;
const gated = (enableIf: PrefCondition | undefined) => (enableIf ? { enableIf } : {});

/** The root gated by `u0.on`, `u0` in a section gated by `b0`, `b0` in one gated by `b1`, both flags in the
 *  innermost section, gated by `inmost` or not. Seed 24301 of the property drew it with `inmost` unset. */
const chain = (inmost?: PrefCondition): PrefSection => ({
  name: '',
  enableIf: { path: 'u0.on', is: true },
  members: {
    s0: {
      name: 'S0',
      enableIf: { path: 'b0', is: true },
      members: {
        s00: {
          name: 'S00',
          enableIf: { path: 'b1', is: true },
          members: {
            s000: { name: 'S000', ...gated(inmost), members: { b0: flag('B0'), b1: flag('B1') } },
          },
        },
        u0: U0,
      },
    },
    b2: flag('B2'),
  },
});
const VALUES = { b0: false, b1: false, b2: false, u0: { kind: 'b', y: false } };

/** Each row's enabled state, as `f.prefs`'s schema answers it, beside prefs' own answer on the section. */
function rows(section: PrefSection, values: Record<string, unknown>) {
  const judge = prefJudge(section, prefReader(section, values));
  const resolved = resolveConfigSchema(f.prefs(section), []);
  const out: Record<string, { ours: boolean; prefs: boolean }> = {};
  for (const path of ['b0', 'b1', 'b2', 'u0'])
    out[path] = {
      ours: isRowEnabled(resolved, path, values),
      prefs: prefStatusAt(section, path, judge).enabled,
    };
  return out;
}

describe('f.prefs lands a chain of section switches as prefs judges it', () => {
  it("keeps the innermost switch live while every gate on the way to the root's switch fails", () => {
    const got = rows(chain(), VALUES);
    for (const [path, { ours, prefs }] of Object.entries(got)) expect(ours, path).toBe(prefs);
    expect(got.b1?.ours).toBe(true);
    expect(got.b0?.ours).toBe(false);
    expect(got.u0?.ours).toBe(false);
    expect(got.b2?.ours).toBe(false);
  });

  it('hands the innermost section its own switch where it is gated too', () => {
    const got = rows(chain({ path: 'b0', is: true }), VALUES);
    for (const [path, { ours, prefs }] of Object.entries(got)) expect(ours, path).toBe(prefs);
    expect(got.b0?.ours).toBe(true);
    expect(got.b1?.ours).toBe(false);
  });

  it('agrees with prefs at each step of turning the chain on', () => {
    const steps = [
      { ...VALUES, b1: true },
      { ...VALUES, b1: true, b0: true },
      { ...VALUES, b1: true, b0: true, u0: { kind: 'a', on: true } },
    ];
    for (const values of steps)
      for (const [path, { ours, prefs }] of Object.entries(rows(chain(), values)))
        expect(ours, `${path} at ${JSON.stringify(values)}`).toBe(prefs);
  });
});
