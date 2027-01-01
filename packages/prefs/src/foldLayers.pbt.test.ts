import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { isPrefScope, PREF_ELSE, type PrefOverrides, type PrefOverridesLookup, type PrefSelection, prefScopeValue } from '@weasel-js/prefs-schema';
import { prefStoredSelectors } from '@weasel-js/prefs-schema/internal';
import { runs, tally, timeoutFor } from '@weasel-js/prefs-schema/testing/pbt.fixture';
import { chainOf, DEFAULT, listing, split } from './foldLayers.fixture';
import { FOLD_NOTHING, foldLayers } from './foldLayers';

/**
 * What asking each layer in turn answers, read straight off the rule: the schema's own way down names the options it
 * supplies a value from, and a layer whose walk comes to one of those, or to one a list proposes, holding nothing there
 * has nothing to say.
 */
function askEach(held: readonly unknown[], schema: unknown, at: PrefSelection, lists: PrefOverridesLookup): { value: unknown; from: number } {
  const NONE = Symbol('none');
  const walk = (from: unknown, onProposal: (by: string, id: string) => unknown, onStep: (by: string, id: string) => void): unknown => {
    let value = from;
    while (isPrefScope(value)) {
      const { $by, $in } = value;
      const list = lists($by);
      const listed = (id: string): boolean => !list || (Array.isArray(list) ? list.includes(id) : Object.hasOwn(list, id));
      let next: unknown = Object.hasOwn(value, PREF_ELSE) ? value[PREF_ELSE] : NONE;
      for (const id of chainOf($by, at[$by]!).filter(listed)) {
        const proposal = Object.hasOwn($in, id) ? undefined : onProposal($by, id);
        if (!Object.hasOwn($in, id) && proposal === undefined) continue;
        onStep($by, id);
        next = proposal === undefined ? $in[id] : proposal;
        break;
      }
      value = next;
    }
    return value;
  };
  const listProposal = (by: string, id: string): unknown => {
    const list = lists(by);
    return list && !Array.isArray(list) ? (list as Record<string, unknown>)[id] : undefined;
  };
  const taken: Record<string, string> = {};
  const given = walk(schema, listProposal, (by, id) => { taken[by] = id; });
  for (const [from, layer] of held.entries()) {
    if (layer === FOLD_NOTHING) continue;
    const answer = walk(layer, (by, id) => (listProposal(by, id) !== undefined || taken[by] === id ? NONE : undefined), () => {});
    if (answer !== NONE) return { value: answer, from };
  }
  return { value: given === NONE ? DEFAULT : given, from: -1 };
}

describe('foldLayers, against asking each layer in turn', () => {
  const OPTIONS: Record<string, string[]> = {
    where: ['constructor', 'ui', 'ui.Slider', 'ui.Slider.Thumb', '__proto__', '__proto__.a'], mode: ['dark', 'dim', 'light'], size: ['s', 'l'],
  };
  const SELECTORS = Object.keys(OPTIONS);
  const value = fc.nat(99);
  /** A value split by some of `left`, in any order, that may hold nothing for some options. */
  const heldOf = (left: readonly string[]): fc.Arbitrary<unknown> => (left.length === 0 ? value : fc.oneof(
    { weight: 1, arbitrary: value },
    { weight: 3, arbitrary: fc.constantFrom(...left).chain((by) => {
      const inner = heldOf(left.filter((other) => other !== by));
      return fc.tuple(fc.subarray(OPTIONS[by]!).chain((ids) => fc.tuple(...ids.map((id) => fc.tuple(fc.constant(id), inner)))), fc.option(inner, { nil: undefined }))
        .map(([members, rest]) => split(by)(Object.fromEntries(members), ...(rest === undefined ? [] : [rest] as [unknown])));
    }) },
  ));
  const listOf = (by: string): fc.Arbitrary<PrefOverrides | undefined> => fc.oneof(
    { weight: 3, arbitrary: fc.constant(undefined) },
    { weight: 1, arbitrary: fc.subarray(OPTIONS[by]!) },
    { weight: 2, arbitrary: fc.subarray(OPTIONS[by]!).chain((ids) => fc.tuple(...ids.map((id) => fc.tuple(fc.constant(id), value)))).map((pairs) => Object.fromEntries(pairs)) },
  );
  const grid = SELECTORS.reduce<PrefSelection[]>((all, by) => all.flatMap((sel) => [...OPTIONS[by]!, PREF_ELSE].map((id) => ({ ...sel, [by]: id }))), [{}]);
  const t = tally();

  it('reads the same at every option, and as it would without a layer that answers at none', async () => {
    await fc.assert(fc.property(
      fc.array(fc.oneof({ weight: 1, arbitrary: fc.constant(FOLD_NOTHING) }, { weight: 6, arbitrary: heldOf(SELECTORS) }), { minLength: 1, maxLength: 4 }),
      heldOf(SELECTORS), fc.tuple(...SELECTORS.map(listOf)),
      (held, schema, [w, m, s]) => {
        const lists = listing(Object.fromEntries(Object.entries({ where: w, mode: m, size: s }).filter((entry): entry is [string, PrefOverrides] => entry[1] !== undefined)));
        const folded = foldLayers(held, schema, lists, chainOf);
        for (const sel of grid) {
          expect(prefScopeValue(folded, sel, DEFAULT, lists, chainOf), JSON.stringify(sel)).toBe(askEach(held, schema, sel, lists).value);
        }
        // A layer that answers nowhere leaves no trace, whether one nearer answers in full or several do between them.
        const answering = new Set(grid.map((sel) => askEach(held, schema, sel, lists).from));
        const heard = held.filter((_, i) => answering.has(i));
        const hidden = held.filter((layer, i) => layer !== FOLD_NOTHING && !answering.has(i));
        if (heard.length > 0 && hidden.length > 0) {
          expect(foldLayers(heard, schema, lists, chainOf)).toEqual(folded);
          t.count(isPrefScope(folded) && hidden.some(isPrefScope) ? 'a split layer hidden behind a split answer' : 'a layer hidden otherwise');
        }
        const orders = held.map((layer) => [...prefStoredSelectors(layer)][0]).filter((by) => by !== undefined);
        t.count(new Set(orders).size > 1 ? 'layers split by different selectors' : 'layers split alike');
      },
    ), runs(300));
    t.atLeast('layers split by different selectors', 50);
    t.atLeast('layers split alike', 50);
    t.atLeast('a split layer hidden behind a split answer', 10);
  }, timeoutFor(300, 60));
});

it.each([{ cycle: ['a', 'b'] }, { cycle: ['a', 'b', 'c'] }])('keeps a value held through the parent cycle $cycle', ({ cycle }) => {
  const parents = (_by: string, option: string) => {
    const start = cycle.indexOf(option);
    return start < 0 ? [option] : [...cycle.slice(start), ...cycle.slice(0, start)];
  };
  const folded = foldLayers([split('mode')({ a: 1 }), split('mode')({ b: 2 })], split('mode')({}, 0), () => undefined, parents, 0);
  for (const option of cycle) expect(prefScopeValue(folded, { mode: option }, 0, () => undefined, parents)).toBe(1);
});
