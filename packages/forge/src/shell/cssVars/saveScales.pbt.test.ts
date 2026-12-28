/**
 * Saving the CSS variable panel's scale edits into a theme definition, on random themes whose scale params are
 * literals, per-axis branches, and `{seeds.name}` references: a saved edit derives at its selection as the scale
 * written out plainly would, saving it again changes nothing, the definition handed in is left alone, and a scale
 * that shares no seed with an edited one derives as before everywhere.
 */
import type { AxisDefs, AxisChoice, ThemeDefinition } from '@weasel-js/theme';
import { derive } from '@weasel-js/theme/engine';
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { runs, tally, timeoutFor } from '../../pbt.fixture';
import { applyScaleEdits, type ScaleEdit } from './saveScales';

const RUNS = 200;
const STEPS = ['1', '2', '3'];
const SEEDS = ['u', 'v', 'constructor'] as const;
const SCALES = ['space', 'size', 'toString'] as const;

const axisDefs: fc.Arbitrary<AxisDefs> = fc
  .uniqueArray(fc.constantFrom('mode', 'density'), { maxLength: 2 })
  .chain((names) =>
    fc.tuple(...names.map(() => fc.uniqueArray(fc.constantFrom('dark', 'light', 'valueOf'), { minLength: 1, maxLength: 3 }))).map((lists) =>
      Object.fromEntries(names.map((name, i) => [name, { default: lists[i]![0]!, values: Object.fromEntries(lists[i]!.map((v) => [v, {}])) }])),
    ),
  );

const num = fc.integer({ min: 1, max: 9 });

/** A value as itself, or branched over every value of one axis. */
function branched<T>(axes: AxisDefs, leaf: fc.Arbitrary<T>): fc.Arbitrary<unknown> {
  const names = Object.keys(axes);
  if (names.length === 0) return leaf;
  return fc.oneof(
    leaf,
    fc.constantFrom(...names).chain((axis) => {
      const values = Object.keys(axes[axis]!.values);
      return fc.tuple(...values.map(() => leaf)).map((leaves) => ({ by: axis, ...Object.fromEntries(values.map((v, i) => [v, leaves[i]])) }));
    }),
  );
}

interface Generated {
  readonly def: ThemeDefinition;
  /** Per scale, the seeds its params name. */
  readonly seedsOf: ReadonlyMap<string, ReadonlySet<string>>;
}

const theme: fc.Arbitrary<Generated> = axisDefs.chain((axes) => {
  const param = fc.oneof(num, fc.constantFrom(...SEEDS).map((s) => `{seeds.${s}}`));
  const scaleDef = fc.record({
    base: branched(axes, param),
    rule: fc.oneof(
      branched(axes, param).map((step) => ({ step })),
      branched(axes, fc.constantFrom(1, 2)).map((ratio) => ({ ratio })),
      branched(axes, fc.tuple(param, param, param)).map((factors) => ({ factors })),
    ),
  });
  return fc.record({
    seeds: fc.tuple(...SEEDS.map(() => branched(axes, num))),
    scales: fc.uniqueArray(fc.constantFrom(...SCALES), { minLength: 1, maxLength: 3 }).chain((names) => fc.tuple(...names.map(() => scaleDef)).map((defs) => ({ names, defs }))),
  }).map(({ seeds, scales }) => {
    const seedsOf = new Map<string, Set<string>>();
    const scaleRecord: Record<string, unknown> = {};
    scales.names.forEach((name, i) => {
      const { base, rule } = scales.defs[i]!;
      seedsOf.set(name, new Set([...JSON.stringify([base, rule]).matchAll(/\{seeds\.([^}]+)\}/g)].map((m) => m[1]!)));
      Object.defineProperty(scaleRecord, name, { value: { steps: STEPS, base, ...rule }, enumerable: true, writable: true, configurable: true });
    });
    const seedRecord: Record<string, unknown> = {};
    SEEDS.forEach((s, i) => Object.defineProperty(seedRecord, s, { value: seeds[i], enumerable: true, writable: true, configurable: true }));
    return { def: { name: 't', axes, seeds: seedRecord, scales: scaleRecord } as ThemeDefinition, seedsOf };
  });
});

const edit: fc.Arbitrary<ScaleEdit> = fc.record({
  base: num,
  rule: fc.oneof(
    num.map((step) => ({ kind: 'step' as const, step })),
    fc.constantFrom(1, 2).map((ratio) => ({ kind: 'ratio' as const, ratio })),
    fc.tuple(num, num, num).map((factors) => ({ kind: 'factors' as const, factors })),
  ),
});

function selections(axes: AxisDefs): AxisChoice[] {
  return Object.entries(axes).reduce<AxisChoice[]>(
    (acc, [axis, def]) => acc.flatMap((s) => Object.keys(def.values).map((v) => ({ ...s, [axis]: v }))),
    [{}],
  );
}

const stepsOf = (def: ThemeDefinition, name: string, s: AxisChoice): unknown[] =>
  STEPS.map((step) => {
    const tokens = derive(def, s).tokens;
    return Object.hasOwn(tokens, `${name}-${step}`) ? tokens[`${name}-${step}`]!.value : undefined;
  });

const plain = (e: ScaleEdit) => ({
  steps: STEPS,
  base: e.base,
  ...(e.rule.kind === 'step' ? { step: e.rule.step } : e.rule.kind === 'ratio' ? { ratio: e.rule.ratio } : { factors: [...e.rule.factors] }),
});

describe('applyScaleEdits', () => {
  it('derives a saved scale as written out plainly, saves idempotently, and leaves scales on other seeds alone', async () => {
    const seen = tally();
    await fc.assert(
      fc.property(
        theme.chain((g) =>
          fc.tuple(fc.constant(g), fc.dictionary(fc.oneof({ weight: 6, arbitrary: fc.constantFrom(...g.seedsOf.keys()) }, { weight: 1, arbitrary: fc.constantFrom(...SCALES, 'nowhere') }), edit, { minKeys: 1, maxKeys: 2 }), fc.constantFrom(...selections(g.def.axes ?? {}))),
        ),
        ([{ def, seedsOf }, edits, at]) => {
          const before = JSON.stringify(def);
          const result = applyScaleEdits(def, edits, at);
          expect(JSON.stringify(def)).toBe(before);
          if (Object.keys(edits).some((name) => !seedsOf.has(name))) {
            expect(result.ok).toBe(false);
            seen.count('no such scale');
            return;
          }
          if (!result.ok) {
            seen.count('refused');
            return;
          }
          const next = result.definition;
          for (const [name, e] of Object.entries(edits)) {
            const flat = { ...def, scales: { [name]: plain(e) } } as ThemeDefinition;
            expect(stepsOf(next, name, at)).toEqual(stepsOf(flat, name, at));
          }
          const again = applyScaleEdits(next, edits, at);
          expect(again.ok && JSON.stringify(again.definition)).toBe(JSON.stringify(next));
          const touched = new Set(Object.keys(edits).flatMap((name) => [...seedsOf.get(name)!]));
          for (const [name, seeds] of seedsOf) {
            if (Object.hasOwn(edits, name) || [...seeds].some((s) => touched.has(s))) continue;
            for (const s of selections(def.axes ?? {})) expect(stepsOf(next, name, s)).toEqual(stepsOf(def, name, s));
            seen.count('untouched scale kept');
          }
          seen.count('saved');
        },
      ),
      runs(RUNS),
    );
    seen.atLeast('no such scale', 10);
    seen.atLeast('refused', 10);
    seen.atLeast('saved', 40);
    seen.atLeast('untouched scale kept', 10);
  }, timeoutFor(RUNS, 30));

  it('changes no step at an axis value whose steps differ from the edited one\'s by that axis, and the rest only to the edit', async () => {
    const seen = tally();
    /** `value` with every branch on one of `axes` replaced by its branch at `at`. */
    const collapse = (value: unknown, axes: ReadonlySet<string>, at: AxisChoice): unknown => {
      if (Array.isArray(value)) return value.map((v) => collapse(v, axes, at));
      if (value === null || typeof value !== 'object') return value;
      const record = value as Record<string, unknown>;
      if (typeof record.by === 'string' && axes.has(record.by) && Object.hasOwn(record, at[record.by]!)) return collapse(record[at[record.by]!], axes, at);
      const out: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(record)) Object.defineProperty(out, k, { value: collapse(v, axes, at), enumerable: true, writable: true, configurable: true });
      return out;
    };
    await fc.assert(
      fc.property(
        theme.chain((g) => fc.tuple(fc.constant(g), fc.constantFrom(...g.seedsOf.keys()), edit, fc.constantFrom(...selections(g.def.axes ?? {})))),
        ([{ def, seedsOf }, name, e, at]) => {
          const result = applyScaleEdits(def, { [name]: e }, at);
          if (!result.ok) {
            seen.count('refused');
            return;
          }
          const edited = stepsOf({ ...def, scales: { [name]: plain(e) } } as ThemeDefinition, name, at);
          for (const s of selections(def.axes ?? {})) {
            const now = stepsOf(result.definition, name, s);
            const was = stepsOf(def, name, s);
            const apart = new Set(Object.keys(s).filter((axis) => s[axis] !== at[axis]));
            const collapsed = { ...def, seeds: collapse(def.seeds, apart, at), scales: collapse(def.scales, apart, at) } as ThemeDefinition;
            if (JSON.stringify(stepsOf(collapsed, name, s)) !== JSON.stringify(was)) {
              expect(now).toEqual(was);
              seen.count('kept apart');
            } else {
              expect([JSON.stringify(was), JSON.stringify(edited)]).toContain(JSON.stringify(now));
              seen.count('beside');
            }
          }
          expect(seedsOf.has(name)).toBe(true);
          seen.count('saved');
        },
      ),
      runs(RUNS),
    );
    seen.atLeast('saved', 40);
    seen.atLeast('kept apart', 20);
  }, timeoutFor(RUNS, 40));
});

it('keeps other densities when saving scales with different step counts', async () => {
  const steps = fc.uniqueArray(fc.constantFrom('1', '2', '3', '4'), { minLength: 2 });
  await fc.assert(fc.property(steps, num, num, (roomy, base, step) => {
    const density = { default: 'roomy', values: { roomy: {}, compact: {} } };
    const compact = roomy.slice(1);
    const definition: ThemeDefinition = {
      name: 'variant-steps',
      axes: { density },
      scales: { space: { steps: { by: 'density', roomy, compact }, base, step } },
    };
    for (const selected of ['roomy', 'compact']) {
      const selection = { density: selected };
      const edit = { base: base + 1, rule: { kind: 'step' as const, step: step + 1 } };
      const result = applyScaleEdits(definition, { space: edit }, selection);
      if (!result.ok) throw new Error(result.message);
      for (const at of selections({ density })) {
        const expected: ThemeDefinition = at.density === selected
          ? { ...definition, scales: { space: { steps: selected === 'roomy' ? roomy : compact, base: edit.base, step: edit.rule.step } } }
          : definition;
        expect(derive(result.definition, at).tokens).toEqual(derive(expected, at).tokens);
      }
    }
  }), runs(RUNS));
}, timeoutFor(RUNS, 20));
