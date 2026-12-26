/**
 * Every rule kind the drawer enables starts on a rule that derives: over definitions with pins, seeds, inheritance and
 * two axes, each kind's start rule, written where the drawer writes it, derives at every selection it applies at with
 * no fault of its own, and a kind is enabled exactly when it has one.
 */
import { isByAxis, type ThemeDefinition } from '@weasel-js/theme';
import { derive, mergeChain, type Lookup, type SemanticRule } from '@weasel-js/theme/engine';
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { setSemantic } from './model';
import { ruleKindOptions, ruleSearch, selectionsWhere, writeLeaf, type Where } from './ruleSearch';
import { RULE_KINDS, ruleOutput } from './semantics';

const NAMES = ['a', 'b', 'c', 'd'] as const;
const STEPS = ['s1', 's2', 's3'] as const;
const AXES = {
  mode: { default: 'light', values: { light: {}, dark: {} } },
  density: { default: 'comfortable', values: { comfortable: {}, compact: {} } },
};
const ramp = (steps: unknown) => ({ kind: 'lightness', steps, hue: 200, lightness: [0.95, 0.15] });

const name = fc.constantFrom<string>(...NAMES);
const stepToken = fc.tuple(fc.constantFrom('g', 'h'), fc.constantFrom<string>(...STEPS)).map(([r, s]) => `${r}-${s}`);
const color = fc.constantFrom('#ffffff', '#000000', '#336699', '#ff000080');
const leaf: fc.Arbitrary<object> = fc.oneof(
  color.map((value) => ({ value, type: 'color' })),
  fc.oneof(name, stepToken).map((ref) => ({ ref })),
  fc.tuple(fc.constantFrom('g', 'h'), fc.constantFrom<string>(...STEPS)).map(([r, step]) => ({ ramp: r, step })),
  fc.tuple(name, fc.constantFrom(0, 1)).map(([from, offset]) => ({ from, offset, dir: 'away' })),
  fc.tuple(fc.constantFrom('g', 'h'), name).map(([r, against]) => ({ ramp: r, contrast: { min: 3, against: [against] } })),
);
const rule = fc.oneof(
  { weight: 3, arbitrary: leaf },
  { weight: 1, arbitrary: fc.tuple(fc.constantFrom('mode', 'density'), leaf, leaf).map(([by, x, y]) => (by === 'mode' ? { by, light: x, dark: y } : { by, comfortable: x, compact: y })) },
);
const pin = fc.oneof(color.map((value) => ({ value, type: 'color' })), name.map((n) => ({ value: `{${n}}`, type: 'color' })), fc.constant({ value: '{seeds.tint}', type: 'color' }));

/** A parent with the ramps and some semantics, and a child adding semantics, pins and a seed that may alias a semantic. */
const themes = fc
  .record({
    parentRules: fc.dictionary(name, rule, { maxKeys: 2 }),
    childRules: fc.dictionary(name, rule, { minKeys: 1, maxKeys: 4 }),
    pins: fc.dictionary(fc.oneof(name, stepToken), pin, { maxKeys: 3 }),
    tint: fc.oneof(color, name.map((n) => `{${n}}`)),
    hSteps: fc.constantFrom<unknown>(['s1', 's2'], { by: 'mode', light: ['s1', 's2', 's3'], dark: ['s2', 's3'] }),
  })
  .map(({ parentRules, childRules, pins, tint, hSteps }) => {
    const parent = { name: 'parent', axes: AXES, ramps: { g: ramp(['s1', 's2', 's3']), h: ramp(hSteps) }, semantics: parentRules } as unknown as ThemeDefinition;
    const child = { name: 'child', extends: 'parent', seeds: { tint }, semantics: childRules, pins } as unknown as ThemeDefinition;
    const lookup: Lookup = (n) => (n === 'parent' ? parent : undefined);
    return { child, lookup };
  });

/** Whether `leaf` written at `where` derives at every selection it applies at, with its rule landing there. */
function lands(def: ThemeDefinition, lookup: Lookup, name: string, whole: Parameters<typeof writeLeaf>[0], where: Where, leaf: SemanticRule): boolean {
  const next = setSemantic(def, name, writeLeaf(whole, where, leaf));
  return selectionsWhere(AXES, where).every((sel) => {
    try {
      const r = derive(next, sel, lookup);
      const own = r.issues.filter((i) => 'path' in i && (i.path === `semantics.${name}` || (i.path.startsWith(`semantics.${name}.`) && i.path !== `semantics.${name}.check`)));
      return ruleOutput(r, name) !== undefined && own.length === 0;
    } catch {
      return false;
    }
  });
}

describe('ruleSearch', () => {
  it("every enabled kind's start rule derives at all its selections", async () => {
    const seen = new Map<string, number>();
    const count = (k: string) => seen.set(k, (seen.get(k) ?? 0) + 1);
    await fc.assert(
      fc.property(themes, ({ child, lookup }) => {
        const chain = mergeChain(child, lookup);
        for (const [n, whole] of Object.entries(chain.semantics ?? {})) {
          const by = isByAxis(whole) ? whole.by : undefined;
          const wheres: Where[] = by === undefined ? [{}] : Object.keys(AXES[by as keyof typeof AXES].values).map((v) => ({ [by]: v }));
          for (const where of wheres) {
            const search = ruleSearch({ draft: child, lookup, chain, name: n, rule: whole, where });
            const options = ruleKindOptions(search);
            for (const { value: kind } of RULE_KINDS) {
              const start = search.start(kind);
              expect('disabled' in options.find((o) => o.value === kind)!).toBe(start === undefined);
              if (start === undefined || kind === 'literal') {
                count(start === undefined ? `${kind}: none` : 'literal');
                continue;
              }
              count(kind);
              expect(lands(child, lookup, n, whole, where, start), `${n} ${JSON.stringify(where)} ${kind} ${JSON.stringify(start)}`).toBe(true);
            }
          }
        }
      }),
      { numRuns: 150 },
    );
    for (const k of ['step', 'offset', 'contrast', 'ref', 'offset: none', 'contrast: none']) expect(seen.get(k) ?? 0, JSON.stringify([...seen])).toBeGreaterThan(5);
  }, 60_000);
});
