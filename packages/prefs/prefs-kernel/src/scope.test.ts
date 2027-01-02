import { describe, expect, it } from 'vitest';
import {
  PREF_ELSE,
  isPrefScope,
  prefStoredSelectors,
  mapScopeValues,
  prefScopeValue,
  repairScope,
  selectionWeights,
  upgradeScope,
  weighScope,
  writeDeclared,
  type PrefWeights,
} from './scope';

const MODE = 'look.mode';
const DENSITY = 'look.density';
const byMode = (dark: unknown, light: unknown) => ({ $by: MODE, $in: { dark, light } });
const byDensity = (compact: unknown, roomy: unknown) => ({ $by: DENSITY, $in: { compact, roomy } });
const OPTIONS: Record<string, readonly string[]> = { [MODE]: ['dark', 'light'], [DENSITY]: ['compact', 'roomy'] };
const optionsOf = (path: string) => OPTIONS[path];

describe('isPrefScope', () => {
  it('holds for an object of exactly $by and $in', () => {
    expect(isPrefScope(byMode(1, 2))).toBe(true);
    expect(isPrefScope({ $by: MODE, $in: {}, extra: 1 })).toBe(false);
    expect(isPrefScope({ by: MODE, dark: 1 })).toBe(false);
    expect(isPrefScope({ $by: 3, $in: {} })).toBe(false);
    expect(isPrefScope({ $by: MODE, $in: [] })).toBe(false);
    expect(isPrefScope(4)).toBe(false);
  });
});

describe('weighScope', () => {
  it('weighs each declared option once', () => {
    const weights = { [MODE]: { dark: 1, light: 1 } };
    expect(weighScope(byMode(10, 40), weights, 0, undefined, () => ['dark', 'dark', 'light'])).toEqual([
      { value: 10, weight: 1 },
      { value: 40, weight: 1 },
    ]);
  });

  it.each<PrefWeights>([{}, { [DENSITY]: { compact: 0 } }])('keeps the fallback weight in an unresolved branch', (inner) => {
    const weights = { ...inner, [MODE]: { dark: 1, light: 1 } };
    expect(weighScope(byMode(byDensity(4, 8), 30), weights, 10)).toEqual([
      { value: 10, weight: 1 },
      { value: 30, weight: 1 },
    ]);
  });

  it('is the value itself, at full weight, where nothing is split', () => {
    expect(weighScope(4, {}, 0)).toEqual([{ value: 4, weight: 1 }]);
  });

  it('is the one member a plain selection names', () => {
    expect(weighScope(byMode(4, 8), selectionWeights({ [MODE]: 'light' }), 0)).toEqual([{ value: 8, weight: 1 }]);
  });

  it('multiplies weights down a nested scope, gives an unsplit side its whole share, and scales the heaviest to 1', () => {
    const value = byMode(byDensity(4, 8), 6);
    const weights = { [MODE]: { dark: 0.5, light: 0.5 }, [DENSITY]: { compact: 0.5, roomy: 0.5 } };
    expect(weighScope(value, weights, 0)).toEqual([
      { value: 4, weight: 0.5 },
      { value: 8, weight: 0.5 },
      { value: 6, weight: 1 },
    ]);
  });

  it('keeps finite weights apart where their product would overflow', () => {
    const weights = { [MODE]: { dark: 1e200 }, [DENSITY]: { compact: 1e200, roomy: 2e200 } };
    const members = weighScope(byMode(byDensity(0, 100), 6), weights, 0);
    expect(members[0]!.weight).toBeCloseTo(0.5, 12);
    expect(members[1]!.weight).toBe(1);
  });

  it('weighs more alternatives than a call takes arguments', () => {
    const selectors = Array.from({ length: 18 }, (_, i) => `s${i}`);
    const nested = selectors.reduce<unknown>((inner, by) => ({ $by: by, $in: {}, [PREF_ELSE]: inner }), 4);
    const evenly = (share: number) => Object.fromEntries(selectors.map((by) => [by, { a: share, b: share }]));
    for (const share of [1, 1e200]) {
      const members = weighScope(nested, evenly(share), 0);
      expect(members).toHaveLength(2 ** 18);
      expect(members[0]).toEqual({ value: 4, weight: 1 });
    }
  });

  it('reads an option the scope has no member for as the absent value', () => {
    expect(weighScope({ $by: MODE, $in: { dark: 4 } }, selectionWeights({ [MODE]: 'light' }), 99)).toEqual([{ value: 99, weight: 1 }]);
  });

  it('reads an absent value that is itself a scope as it is, without resolving it again', () => {
    const fallback = { $by: MODE, $in: {} };
    expect(weighScope({ $by: MODE, $in: {} }, selectionWeights({ [MODE]: 'light' }), fallback)[0]!.value).toBe(fallback);
    expect(prefScopeValue({ $by: MODE, $in: {} }, {}, fallback)).toBe(fallback);
  });

  it('uses the fallback where the selector has no weight', () => {
    expect(weighScope(byMode(4, 8), {}, 0)).toEqual([{ value: 0, weight: 1 }]);
  });
});

describe('prefScopeValue and writeDeclared', () => {
  const order = [MODE, DENSITY];
  const shared = (by: string, value: unknown, own: Record<string, unknown> = {}) => ({ $by: by, $in: own, [PREF_ELSE]: value });
  const dark = { [MODE]: 'dark', [DENSITY]: 'compact' };

  it('preserves untouched proposals when creating a shared scope', () => {
    const stored = { $by: MODE, $in: {} };
    const selection = { [DENSITY]: 'roomy' };
    const other = { [DENSITY]: 'compact' };
    const list = (by: string) => by === DENSITY ? { compact: 20, roomy: 50 } : undefined;
    expect(writeDeclared(stored, order, selection, selection, undefined, 10, list)).toBe(stored);
    const edited = writeDeclared(stored, order, selection, selection, 30, 10, list);
    expect(prefScopeValue(edited, selection, 10, list)).toBe(30);
    expect(prefScopeValue(edited, other, 10, list)).toBe(prefScopeValue(stored, other, 10, list));
  });

  it('reads the value a selection names, at any depth', () => {
    expect(prefScopeValue(byMode(byDensity(4, 8), 6), { [MODE]: 'dark', [DENSITY]: 'roomy' }, 0)).toBe(8);
  });

  it('writes an option its own value, plain, leaving the others', () => {
    const value = shared(MODE, shared(DENSITY, 1), { light: 2 });
    expect(writeDeclared(value, order, { [MODE]: 'light', [DENSITY]: 'roomy' }, dark, 7, 0)).toEqual(shared(MODE, shared(DENSITY, 1), { light: 7 }));
    expect(value).toEqual(shared(MODE, shared(DENSITY, 1), { light: 2 }));
  });

  it('makes a plain value the shared value of the scope it stands in for, so nothing reads differently', () => {
    expect(writeDeclared(4, order, { [MODE]: 'light', [DENSITY]: 'roomy' }, dark, 9, 0)).toEqual(shared(MODE, 4, { light: 9 }));
  });

  it('flattens a value split by an undeclared selector at that level into the shared value it reads now', () => {
    expect(writeDeclared(byDensity(4, 8), order, { [MODE]: 'light', [DENSITY]: 'roomy' }, { [MODE]: 'dark', [DENSITY]: 'roomy' }, 9, 0))
      .toEqual(shared(MODE, 8, { light: 9 }));
  });

  it('writes on into the nested scope a closed list proposes, leaving the declaration as it is', () => {
    const proposed = byDensity(2, 8);
    const list = (selector: string) => (selector === MODE ? { dark: proposed } : undefined);
    const unset = shared(MODE, { $by: DENSITY, $in: {} });
    const next = writeDeclared(unset, order, dark, dark, 3, 0, list);
    expect(next).toEqual({ ...unset, $in: { dark: byDensity(3, 8) } });
    expect(proposed).toEqual(byDensity(2, 8));
    expect(writeDeclared(unset, order, dark, dark, undefined, 0, list)).toEqual({ ...unset, $in: { dark: undefined } });
  });

  it('creates an inner scope with no shared value where the outer one held none', () => {
    const list = (selector: string) => (selector === MODE ? ['types'] : undefined);
    expect(writeDeclared({ $by: MODE, $in: {} }, order, { [MODE]: 'light', [DENSITY]: 'roomy' }, dark, 5, 0, list))
      .toEqual(shared(MODE, { $by: DENSITY, $in: { roomy: 5 } }));
  });
});

describe('prefStoredSelectors and mapScopeValues', () => {
  it('names every selector a value is split by', () => {
    expect([...prefStoredSelectors(byMode(byDensity(4, 8), 6))]).toEqual([MODE, DENSITY]);
    expect([...prefStoredSelectors(4)]).toEqual([]);
  });

  it('maps each member and keeps the shape, returning the same value when nothing changed', () => {
    const value = byMode(byDensity(4, 8), 6);
    expect(mapScopeValues(value, (v) => (v as number) * 2)).toEqual(byMode(byDensity(8, 16), 12));
    expect(mapScopeValues(value, (v) => v)).toBe(value);
  });
});

describe('repairScope', () => {
  const double = (v: unknown) => (v as number) * 2;

  it('repairs each member and drops a key that is no option', () => {
    const stored = { $by: MODE, $in: { dark: 1, light: 2, sepia: 3 } };
    expect(repairScope(stored, [MODE], optionsOf, double)).toEqual(byMode(2, 4));
  });

  it('refuses a selector the leaf may not be split by, one that is no enum, and one met twice', () => {
    expect(repairScope(byDensity(1, 2), [MODE], optionsOf, double)).toBeUndefined();
    expect(repairScope({ $by: 'nope', $in: { a: 1 } }, ['nope'], optionsOf, double)).toBeUndefined();
    expect(repairScope(byMode(byMode(1, 2), 3), [MODE], optionsOf, double)).toBeUndefined();
  });

  it('reads a nested scope in either order', () => {
    expect(repairScope(byDensity(byMode(1, 2), 3), [MODE, DENSITY], optionsOf, double)).toEqual(byDensity(byMode(2, 4), 6));
  });
});

describe('upgradeScope', () => {
  it('rekeys a scope stored as { $by, $of } at any depth', () => {
    const old = { $by: MODE, $of: { dark: { $by: DENSITY, $of: { compact: 4, roomy: 8 } }, light: 6 } };
    expect(upgradeScope(old)).toEqual(byMode(byDensity(4, 8), 6));
    expect(upgradeScope(byMode({ $by: DENSITY, $of: { compact: 1 } }, 2))).toEqual(byMode({ $by: DENSITY, $in: { compact: 1 } }, 2));
  });

  it('returns the same value where there is nothing to upgrade', () => {
    const current = byMode(byDensity(4, 8), 6);
    expect(upgradeScope(current)).toBe(current);
    for (const value of [4, 'x', null, [1], { $of: { a: 1 } }, { $by: MODE, $of: {}, other: 1 }]) expect(upgradeScope(value)).toBe(value);
  });
});

describe('a selector or option named like an Object.prototype member', () => {
  it('reads as one the weights and the selection leave out', () => {
    const scope = { $by: 'constructor', $in: { a: 1 }, [PREF_ELSE]: 5 };
    expect(weighScope(scope, {}, 0)).toEqual([{ value: 5, weight: 1 }]);
    expect(prefScopeValue(scope, {}, 0)).toBe(5);
  });

  it('writes the shared value where the selection names no option', () => {
    const scope = { $by: 'toString', $in: { a: 1 }, [PREF_ELSE]: 5 };
    expect(writeDeclared(scope, ['toString'], {}, {}, 9, 0)).toEqual({ $by: 'toString', $in: { a: 1 }, [PREF_ELSE]: 9 });
  });
});
