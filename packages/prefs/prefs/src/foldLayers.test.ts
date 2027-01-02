import { describe, expect, it } from 'vitest';
import { isPrefScope, PREF_ELSE, type PrefSelection, prefScopeValue } from '@weasel-js/prefs-schema';
import { FOLD_NOTHING, foldLayers } from './foldLayers';
import { chainOf, DEFAULT, listing, split } from './foldLayers.fixture';

const where = split('where');
const mode = split('mode');
const OPEN = listing({});

/** What the fold of `held` reads at each of `ids`, options of `where`. */
const reads = (held: readonly unknown[], ids: readonly string[], schema: unknown = where({}), lists = OPEN): unknown[] => {
  const folded = foldLayers(held, schema, lists, chainOf);
  return ids.map((id) => prefScopeValue(folded, { where: id }, DEFAULT, lists, chainOf));
};

describe('foldLayers', () => {
  it('a nearer shared value hides a farther option\'s', () => {
    expect(reads([where({}, 1), where({ ui: 2 })], ['ui', 'ui.Slider', PREF_ELSE])).toEqual([1, 1, 1]);
  });

  it('a nearer option leaves the others to the layers behind', () => {
    expect(reads([where({ ui: 1 }), where({ core: 2 }, 3)], ['ui', 'core', 'other'])).toEqual([1, 2, 3]);
  });

  it('a descendant named behind reads the nearer ancestor', () => {
    expect(reads([where({ ui: 1 }), where({ 'ui.Slider': 2 })], ['ui.Slider', 'ui.Slider.Thumb', 'ui', 'core'])).toEqual([1, 1, 1, DEFAULT]);
  });

  it('a plain value answers for proposed options too', () => {
    const schema = where({ core: 8 }, 7);
    const lists = listing({ where: { ui: 9 } });
    expect(reads([5, where({ ui: 1 })], ['ui', 'core', 'other'], schema, lists)).toEqual([5, 5, 5]);
    expect(reads([where({ core: 1 }), 5], ['core', 'other'], schema)).toEqual([1, 5]);
    expect(reads([undefined, 5], ['core'], schema)).toEqual([undefined]);
  });

  it('a proposal stops a nearer layer\'s walk, and answers only when no layer does', () => {
    const closed = listing({ where: { ui: 9 } });
    expect(reads([where({}, 1)], ['ui', 'ui.Slider', 'other'], where({}), closed)).toEqual([9, 9, 1]);
    expect(reads([where({}, 1), where({ ui: 2 })], ['ui', 'ui.Slider', 'other'], where({}), closed)).toEqual([2, 2, 1]);
    const given = where({ ui: 9 }, 0);
    expect(reads([where({}, 1)], ['ui', 'ui.Slider', 'other'], given)).toEqual([9, 9, 1]);
    expect(reads([where({}, 1), where({ ui: 2 })], ['ui', 'ui.Slider', 'other'], given)).toEqual([2, 2, 1]);
    // Reached only past a value of its own.
    expect(reads([where({ 'ui.Slider': 4 }, 1)], ['ui.Slider', 'ui.Knob'], given)).toEqual([4, 9]);
  });

  it('what a closed list leaves out is skipped', () => {
    const closed = listing({ where: ['ui'] });
    expect(reads([where({ core: 5 }, 1), where({ ui: 2 })], ['core', 'ui'], where({}), closed)).toEqual([1, 1]);
    expect(reads([where({ core: 5 }), where({ ui: 2 }, 3)], ['core', 'ui'], where({}), closed)).toEqual([3, 2]);
  });

  const at = (held: readonly unknown[], selection: PrefSelection, schema: unknown = where({}, mode({})), lists = OPEN): unknown =>
    prefScopeValue(foldLayers(held, schema, lists, chainOf), selection, DEFAULT, lists, chainOf);

  it('nested selectors fold at every level', () => {
    const held = [where({ ui: mode({ dark: 1 }) }), where({ ui: mode({ dark: 2, light: 3 }) }, mode({ light: 4 }, 5))];
    expect(at(held, { where: 'ui', mode: 'dark' })).toBe(1);
    expect(at(held, { where: 'ui', mode: 'dim' })).toBe(1);
    expect(at(held, { where: 'ui', mode: 'light' })).toBe(3);
    expect(at(held, { where: 'core', mode: 'light' })).toBe(4);
    expect(at(held, { where: 'core', mode: 'dark' })).toBe(5);
    // A shared value that a nearer layer splits leaves its other options to the layers behind.
    expect(at([where({}, mode({ dark: 1 })), 6], { where: 'ui', mode: 'light' })).toBe(6);
  });

  it('a layer split by the other selector reads the same after the fold', () => {
    const held = [mode({ dark: 1 }), where({ ui: 2 }, 3)];
    expect(at(held, { where: 'ui', mode: 'dark' })).toBe(1);
    expect(at(held, { where: 'ui', mode: 'light' })).toBe(2);
    expect(at(held, { where: 'core', mode: 'light' })).toBe(3);
    expect(at([where({ ui: 2 }), mode({ dark: 1 }, 4)], { where: 'ui', mode: 'dark' })).toBe(2);
    expect(at([where({ ui: 2 }), mode({ dark: 1 }, 4)], { where: 'core', mode: 'dark' })).toBe(1);
  });

  it('one split by the same selector inside another', () => {
    const held = [mode({ dark: where({ ui: 1 }) }, where({ core: 2 })), where({ ui: 3 }, 4)];
    expect(at(held, { where: 'ui', mode: 'dark' })).toBe(1);
    expect(at(held, { where: 'ui', mode: 'light' })).toBe(3);
    expect(at(held, { where: 'core', mode: 'light' })).toBe(2);
    // Its own split at dark ends the walk there, whatever it shares.
    expect(at([mode({ dark: where({ ui: 1 }) }, 9), where({}, 4)], { where: 'core', mode: 'dark' })).toBe(4);
    expect(at([mode({ dark: where({ ui: 1 }) }, 9)], { where: 'core', mode: 'dark' })).toBe(DEFAULT);
    const read = foldLayers(held, where({}, mode({})), OPEN, chainOf);
    const met = (value: unknown, above: readonly string[]): boolean =>
      !isPrefScope(value) || (!above.includes(value.$by) && [...Object.values(value.$in), value[PREF_ELSE]].every((inner) => met(inner, [...above, value.$by])));
    expect(met(read, [])).toBe(true);
  });

  it('names an option for a value read there, and for no hidden one', () => {
    const near = where({ ui: mode({ dark: 1 }, 2) });
    expect(foldLayers([near, where({ 'ui.Slider': 5 })], where({}, 0), OPEN, chainOf)).toEqual(where({ ui: mode({ dark: 1 }, 2) }, 0));
    // The nearer two answer together.
    expect(foldLayers([mode({ dark: where({ ui: 1 }) }, 2), mode({ dark: 3 }), where({ core: 5 })], where({}, 0), OPEN, chainOf))
      .toEqual(where({ ui: mode({ dark: 1 }, 2) }, mode({ dark: 3 }, 2)));
    // Its own, though it equals its parent's.
    expect(foldLayers([where({ ui: 1, 'ui.Slider': 1 }, 1)], where({}, 0), OPEN, chainOf)).toEqual(where({ ui: 1, 'ui.Slider': 1 }, 1));
    expect(foldLayers([where({ ui: mode({ dark: 1 }, 1) }), where({ 'ui.Slider': 1, core: 0 })], where({}, 0), OPEN, chainOf))
      .toEqual(where({ ui: mode({ dark: 1 }, 1), core: 0 }, 0));
  });

  it('takes ids that name something every object has', () => {
    const held = [where(Object.fromEntries([['__proto__', 1]])), where({ constructor: 2 }, 3)];
    expect(reads(held, ['__proto__', 'constructor', 'toString'])).toEqual([1, 2, 3]);
  });

  it('passes over a layer holding nothing, and reads as the schema where every one does', () => {
    const schema = where({ ui: 9 }, 0);
    expect(foldLayers([FOLD_NOTHING, FOLD_NOTHING], schema, OPEN, chainOf)).toBe(schema);
    expect(reads([FOLD_NOTHING, where({ ui: 1 })], ['ui', 'core'], schema)).toEqual([1, 0]);
    expect(foldLayers([FOLD_NOTHING, 4], 7, OPEN, undefined)).toBe(4);
  });
});
